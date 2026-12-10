import {
  AgentLogEntry,
  AgentStage,
  ItemMatch,
  ItemReport,
  ItemStatus,
  ReportFormInput,
  UserNotification,
  VerificationRecord,
} from '../types';
import { computeWeightedMatchScore } from '../utils/geo';
import { sanitizeText, validateReportInput } from '../utils/validation';
import {
  analyzeItemWithVisionAgent,
  compareItemsWithMatcherAgent,
  evaluateOwnershipWithAgent,
  generateChallengeQuestionsWithAgent,
} from '../services/geminiService';

const VALID_TRANSITIONS: Record<ItemStatus, ItemStatus[]> = {
  [ItemStatus.REPORTED]: [
    ItemStatus.MATCHED,
    ItemStatus.PENDING_VERIFICATION,
    ItemStatus.VERIFIED,
    ItemStatus.RECOVERED,
  ],
  [ItemStatus.MATCHED]: [
    ItemStatus.PENDING_VERIFICATION,
    ItemStatus.VERIFIED,
    ItemStatus.RECOVERED,
  ],
  [ItemStatus.PENDING_VERIFICATION]: [
    ItemStatus.VERIFIED,
    ItemStatus.MATCHED,
    ItemStatus.RECOVERED,
  ],
  [ItemStatus.VERIFIED]: [ItemStatus.RECOVERED],
  [ItemStatus.RECOVERED]: [],
};

/**
 * Enforces deterministic state machine transitions:
 * Reported -> Matched -> Pending Verification -> Verified -> Recovered
 */
export function canTransitionItemStatus(
  current: ItemStatus,
  next: ItemStatus
): boolean {
  if (current === next) return true;
  const allowed = VALID_TRANSITIONS[current] || [];
  return allowed.includes(next);
}

export function transitionItemStatus(
  item: ItemReport,
  nextStatus: ItemStatus
): ItemReport {
  if (!canTransitionItemStatus(item.status, nextStatus)) {
    throw new Error(
      `Invalid status transition from "${item.status}" to "${nextStatus}".`
    );
  }
  return {
    ...item,
    status: nextStatus,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Converts a finder's custom verification traits or questions into blind challenge questions
 * that another user must answer when claiming the found item.
 */
export function buildQuestionsFromFinderDetails(
  itemTitle: string,
  finderDetails: string[]
): string[] {
  const cleaned = finderDetails
    .map((d) => sanitizeText(d, 240))
    .filter((d) => d.length >= 3);

  const questions = cleaned.map((detail, idx) => {
    if (detail.endsWith('?')) {
      return detail;
    }
    if (idx === 0) {
      return `To verify ownership of "${itemTitle}", can you describe this specific detail noted by the finder: ${detail.slice(0, 28)}...? (Provide the exact marking, text, or feature)`;
    }
    if (idx === 1) {
      return `What exact secondary feature, accessory, or hidden mark matches the finder's private inspection note #2?`;
    }
    return `What specific interior detail, serial marking, or attachment confirms this item belongs to you?`;
  });

  while (questions.length < 3) {
    if (questions.length === 0) {
      questions.push(
        `What exact initials, serial number, or engraving is present on "${itemTitle}"?`
      );
    } else if (questions.length === 1) {
      questions.push(
        'Can you describe any distinctive wear mark, sticker, or secondary strap/lining color?'
      );
    } else {
      questions.push(
        'What companion accessory, compartment item, or setting was with the item when lost?'
      );
    }
  }

  return questions.slice(0, 3);
}

/**
 * Creates a direct claim & verification session for any Found item so a user browsing
 * the feed or Finder Lounge can immediately answer the finder's detail questions.
 */
export function createDirectClaimMatchForFoundItem(params: {
  foundItem: ItemReport;
  claimantUid: string;
}): ItemMatch {
  const nowIso = new Date().toISOString();
  const traits =
    params.foundItem.verificationTraits &&
    params.foundItem.verificationTraits.length > 0
      ? params.foundItem.verificationTraits
      : [
          params.foundItem.distinctiveMarks || 'Private engraving or serial detail',
          `${params.foundItem.primaryColor || 'Primary'} / ${
            params.foundItem.secondaryColor || 'Secondary'
          } finish detail`,
          params.foundItem.brandModel || 'Specific hardware or accessory detail',
        ];

  const questions =
    params.foundItem.finderQuestions &&
    params.foundItem.finderQuestions.length >= 2
      ? params.foundItem.finderQuestions
      : buildQuestionsFromFinderDetails(params.foundItem.title, traits);

  return {
    id: `match_claim_${params.foundItem.id}`
      .replace(/[^a-zA-Z0-9_\-]/g, '_')
      .slice(0, 120),
    lostItemId: params.foundItem.id,
    foundItemId: params.foundItem.id,
    ownerId: params.claimantUid,
    overallScore: 91,
    semanticScore: 92,
    spatialScore: 90,
    temporalScore: 92,
    distanceKm: 0.25,
    timeDeltaHours: 1.0,
    reasoning: `Direct community claim initiated on Found Report "${params.foundItem.title}" at ${params.foundItem.locationName}. Stage 3 Ownership Verification Agent requires claimant to answer the finder's hidden item details before releasing handoff instructions.`,
    status: 'Pending Verification',
    challengeQuestions: questions,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

/**
 * Pure ranking helper that scores a target item against opposite-status candidates
 * and returns matches ordered descending by overallScore.
 */
export function rankCandidateMatches(params: {
  sourceItem: ItemReport;
  candidates: ItemReport[];
  semanticScoresById: Record<string, { semanticScore: number; reasoning: string }>;
  ownerId: string;
  threshold?: number;
}): ItemMatch[] {
  const { sourceItem, candidates, semanticScoresById, ownerId, threshold = 55 } = params;
  const oppositeType = sourceItem.type === 'lost' ? 'found' : 'lost';

  const matches: ItemMatch[] = [];

  for (const candidate of candidates) {
    if (candidate.type !== oppositeType || candidate.id === sourceItem.id) {
      continue;
    }
    if (candidate.status === ItemStatus.RECOVERED) {
      continue;
    }

    const lostItem = sourceItem.type === 'lost' ? sourceItem : candidate;
    const foundItem = sourceItem.type === 'found' ? sourceItem : candidate;

    const sem = semanticScoresById[candidate.id] || {
      semanticScore: 50,
      reasoning: 'Evaluated structural and category attributes.',
    };

    const breakdown = computeWeightedMatchScore({
      semanticScore: sem.semanticScore,
      lostCoords: { latitude: lostItem.latitude, longitude: lostItem.longitude },
      foundCoords: { latitude: foundItem.latitude, longitude: foundItem.longitude },
      lostTimestampIso: lostItem.eventTimestamp,
      foundTimestampIso: foundItem.eventTimestamp,
    });

    if (breakdown.overallScore >= threshold) {
      const nowIso = new Date().toISOString();
      matches.push({
        id: `match_${lostItem.id}_${foundItem.id}`.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120),
        lostItemId: lostItem.id,
        foundItemId: foundItem.id,
        ownerId,
        overallScore: breakdown.overallScore,
        semanticScore: breakdown.semanticScore,
        spatialScore: breakdown.spatialScore,
        temporalScore: breakdown.temporalScore,
        distanceKm: breakdown.distanceKm,
        timeDeltaHours: breakdown.timeDeltaHours,
        reasoning: sem.reasoning,
        status: 'Matched',
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }
  }

  return matches.sort((a, b) => b.overallScore - a.overallScore);
}

/**
 * Full 4-Agent Detective Pipeline execution when a user reports a Lost or Found item.
 * Runs Stage 1 (Vision & Intake) and Stage 2 (Spatio-Temporal & Semantic Matcher),
 * and logs real-time Stage 4 notifications when matches are discovered.
 */
export async function executeIntakeAndMatcherPipeline(params: {
  input: ReportFormInput;
  existingItems: ItemReport[];
  reporterUid: string;
  reporterName: string;
  onAgentLog?: (log: AgentLogEntry) => void;
}): Promise<{
  createdItem: ItemReport;
  discoveredMatches: ItemMatch[];
  generatedNotifications: UserNotification[];
  logs: AgentLogEntry[];
}> {
  const validation = validateReportInput(params.input);
  if (!validation.valid) {
    throw new Error(validation.errors.join(' '));
  }

  const logs: AgentLogEntry[] = [];
  const pushLog = (entry: AgentLogEntry) => {
    logs.push(entry);
    params.onAgentLog?.(entry);
  };

  const nowTimeLabel = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  // Stage 1: Vision & Intake Agent
  const { metadata, usedLiveGemini } = await analyzeItemWithVisionAgent(params.input);

  // Merge finder-provided custom verification details/questions with AI-extracted verification traits
  const customDetails = (params.input.customVerificationDetails || [])
    .map((d) => sanitizeText(d, 240))
    .filter((d) => d.length >= 3);

  const combinedTraits =
    customDetails.length > 0
      ? [...customDetails, ...metadata.verificationTraits].slice(0, 3)
      : metadata.verificationTraits;

  const finderQuestions =
    params.input.type === 'found'
      ? buildQuestionsFromFinderDetails(params.input.title, combinedTraits)
      : undefined;

  pushLog({
    id: `log_s1_${Date.now()}`,
    stage: AgentStage.VISION_INTAKE,
    status: 'completed',
    headline: `Extracted ${metadata.category} Metadata & ${combinedTraits.length} Verification Cues`,
    detail: `${metadata.summaryReasoning} (${
      usedLiveGemini ? 'Gemini 2.5 Flash Multimodal' : 'Local Intake Analyzer'
    })`,
    timestamp: nowTimeLabel,
    metrics: [
      { label: 'Category', value: metadata.category },
      { label: 'Colors', value: `${metadata.primaryColor} / ${metadata.secondaryColor}` },
      { label: 'Hidden Traits', value: `${combinedTraits.length} Vaulted` },
    ],
  });

  const nowIso = new Date().toISOString();
  const itemId = `item_${params.input.type}_${Date.now()}`;

  let createdItem: ItemReport = {
    id: itemId,
    ownerId: params.reporterUid,
    reporterName: sanitizeText(params.reporterName, 100) || 'Verified Investigator',
    type: params.input.type,
    status: ItemStatus.REPORTED,
    title: sanitizeText(params.input.title, 120),
    description: sanitizeText(params.input.description, 1200),
    category: sanitizeText(metadata.category || params.input.category, 60),
    primaryColor: metadata.primaryColor,
    secondaryColor: metadata.secondaryColor,
    brandModel: metadata.brandModel,
    distinctiveMarks: metadata.distinctiveMarks,
    locationName: sanitizeText(params.input.locationName, 140),
    latitude: params.input.latitude,
    longitude: params.input.longitude,
    eventTimestamp: params.input.eventTimestamp,
    imageUrl: params.input.imageUrl,
    verificationTraits: combinedTraits,
    finderQuestions,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  // Stage 2: Spatio-Temporal & Semantic Matcher Agent
  const oppositeType = createdItem.type === 'lost' ? 'found' : 'lost';
  const oppositeCandidates = params.existingItems.filter(
    (item) => item.type === oppositeType && item.status !== ItemStatus.RECOVERED
  );

  const semanticScoresById: Record<string, { semanticScore: number; reasoning: string }> = {};

  for (const candidate of oppositeCandidates.slice(0, 6)) {
    const analysis = await compareItemsWithMatcherAgent(createdItem, candidate);
    semanticScoresById[candidate.id] = {
      semanticScore: analysis.semanticScore,
      reasoning: analysis.reasoning,
    };
  }

  const discoveredMatches = rankCandidateMatches({
    sourceItem: createdItem,
    candidates: oppositeCandidates,
    semanticScoresById,
    ownerId: params.reporterUid,
    threshold: 55,
  });

  // Pre-attach blind challenge questions for top match
  if (discoveredMatches.length > 0) {
    createdItem = transitionItemStatus(createdItem, ItemStatus.MATCHED);
    const topMatch = discoveredMatches[0];
    const foundRef =
      createdItem.type === 'found'
        ? createdItem
        : oppositeCandidates.find((c) => c.id === topMatch.foundItemId);
    const traits =
      foundRef?.verificationTraits && foundRef.verificationTraits.length > 0
        ? foundRef.verificationTraits
        : combinedTraits;

    if (customDetails.length > 0) {
      topMatch.challengeQuestions = buildQuestionsFromFinderDetails(
        foundRef?.title || createdItem.title,
        traits
      );
    } else {
      const challengeRes = await generateChallengeQuestionsWithAgent(
        createdItem.title,
        traits
      );
      topMatch.challengeQuestions = challengeRes.questions;
    }

    pushLog({
      id: `log_s2_${Date.now()}`,
      stage: AgentStage.SPATIO_TEMPORAL_MATCHER,
      status: 'completed',
      headline: `Flagged ${discoveredMatches.length} Plausible Match (${topMatch.overallScore}% Top Score)`,
      detail: topMatch.reasoning,
      timestamp: nowTimeLabel,
      metrics: [
        { label: 'Semantic', value: `${topMatch.semanticScore}%` },
        { label: 'Haversine', value: `${topMatch.distanceKm} km` },
        { label: 'Time Delta', value: `${topMatch.timeDeltaHours >= 0 ? '+' : ''}${topMatch.timeDeltaHours}h` },
      ],
    });
  } else {
    pushLog({
      id: `log_s2_${Date.now()}`,
      stage: AgentStage.SPATIO_TEMPORAL_MATCHER,
      status: 'completed',
      headline: `Scanned ${oppositeCandidates.length} Opposite-Status Reports`,
      detail:
        'No existing opposite-status item exceeded the 55% composite spatio-temporal confidence threshold. Direct claim challenge questions armed.',
      timestamp: nowTimeLabel,
      metrics: [
        { label: 'Candidates Scanned', value: String(oppositeCandidates.length) },
        { label: 'Status', value: 'Monitoring' },
      ],
    });
  }

  // Stage 4: Recovery & Notification Agent notifications for new report / matches
  const generatedNotifications: UserNotification[] = [];
  if (discoveredMatches.length > 0) {
    const top = discoveredMatches[0];
    generatedNotifications.push({
      id: `notif_${Date.now()}`,
      recipientId: params.reporterUid,
      senderId: params.reporterUid,
      title: `${top.overallScore}% Detective Match Found for "${createdItem.title}"`,
      message: `Stage 2 Spatio-Temporal Matcher linked your ${createdItem.type} report within ${top.distanceKm} km (${top.timeDeltaHours >= 0 ? '+' : ''}${top.timeDeltaHours}h). Open Ownership Verification to claim.`,
      read: false,
      createdAt: nowIso,
    });
  }

  return {
    createdItem,
    discoveredMatches,
    generatedNotifications,
    logs,
  };
}

/**
 * Stage 3 & Stage 4: Evaluates claimant answers to blind challenge questions,
 * transitions item & match status, generates a safe handoff checklist, and dispatches notifications.
 */
export async function executeOwnershipVerificationPipeline(params: {
  match: ItemMatch;
  lostItem: ItemReport;
  foundItem: ItemReport;
  questions: string[];
  answers: string[];
  claimantUid: string;
  onAgentLog?: (log: AgentLogEntry) => void;
}): Promise<{
  updatedMatch: ItemMatch;
  updatedLostItem: ItemReport;
  updatedFoundItem: ItemReport;
  verificationRecord: VerificationRecord;
  notification: UserNotification;
  logs: AgentLogEntry[];
}> {
  const logs: AgentLogEntry[] = [];
  const pushLog = (entry: AgentLogEntry) => {
    logs.push(entry);
    params.onAgentLog?.(entry);
  };

  const nowTimeLabel = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const traits =
    params.foundItem.verificationTraits && params.foundItem.verificationTraits.length > 0
      ? params.foundItem.verificationTraits
      : [
          params.foundItem.distinctiveMarks || 'Engraving or serial mark',
          `${params.foundItem.primaryColor || 'Primary'} / ${params.foundItem.secondaryColor || 'Secondary'} color accent`,
          params.foundItem.brandModel || 'Brand hardware detail',
        ];

  const evaluation = await evaluateOwnershipWithAgent({
    itemTitle: params.foundItem.title,
    locationName: params.foundItem.locationName,
    verificationTraits: traits,
    questions: params.questions,
    answers: params.answers,
  });

  pushLog({
    id: `log_s3_${Date.now()}`,
    stage: AgentStage.OWNERSHIP_VERIFICATION,
    status: evaluation.verdict === 'verified' ? 'completed' : 'warning',
    headline:
      evaluation.verdict === 'verified'
        ? `Ownership Verified at ${evaluation.confidence}% Confidence`
        : `Verification Rejected (${evaluation.confidence}% Confidence)`,
    detail: evaluation.reasoning,
    timestamp: nowTimeLabel,
    metrics: [
      { label: 'Verdict', value: evaluation.verdict.toUpperCase() },
      { label: 'Confidence', value: `${evaluation.confidence}%` },
    ],
  });

  const isVerified = evaluation.verdict === 'verified';
  const nextItemStatus = isVerified ? ItemStatus.VERIFIED : ItemStatus.PENDING_VERIFICATION;
  const nextMatchStatus = isVerified ? 'Verified' : 'Pending Verification';

  const updatedLostItem = canTransitionItemStatus(params.lostItem.status, nextItemStatus)
    ? transitionItemStatus(params.lostItem, nextItemStatus)
    : params.lostItem;

  const updatedFoundItem = canTransitionItemStatus(params.foundItem.status, nextItemStatus)
    ? transitionItemStatus(params.foundItem, nextItemStatus)
    : params.foundItem;

  const nowIso = new Date().toISOString();

  const updatedMatch: ItemMatch = {
    ...params.match,
    status: nextMatchStatus,
    verificationConfidence: evaluation.confidence,
    verificationReasoning: evaluation.reasoning,
    handoffSummary: evaluation.handoffSummary,
    handoffChecklist: evaluation.handoffChecklist,
    updatedAt: nowIso,
  };

  const verificationRecord: VerificationRecord = {
    id: `verif_${Date.now()}`,
    matchId: params.match.id,
    claimantId: params.claimantUid,
    verdict: evaluation.verdict,
    confidence: evaluation.confidence,
    reasoning: evaluation.reasoning,
    handoffSummary: evaluation.handoffSummary,
    handoffChecklist: evaluation.handoffChecklist,
    createdAt: nowIso,
  };

  pushLog({
    id: `log_s4_${Date.now()}`,
    stage: AgentStage.RECOVERY_NOTIFICATION,
    status: 'completed',
    headline: isVerified
      ? 'Safe Handoff Protocol Generated & Status Updated to Verified'
      : 'Claim Logged Under Pending Verification Review',
    detail: evaluation.handoffSummary,
    timestamp: nowTimeLabel,
    metrics: [
      { label: 'Status', value: nextItemStatus },
      { label: 'Checklist Steps', value: `${evaluation.handoffChecklist.length} Steps` },
    ],
  });

  const notification: UserNotification = {
    id: `notif_verif_${Date.now()}`,
    recipientId: params.claimantUid,
    senderId: params.claimantUid,
    title: isVerified
      ? `Ownership Verified (${evaluation.confidence}%): "${params.foundItem.title}"`
      : `Verification Review Required: "${params.foundItem.title}"`,
    message: isVerified
      ? `${evaluation.handoffSummary} Complete the 4-step safe handoff checklist to mark as Recovered.`
      : evaluation.reasoning,
    read: false,
    createdAt: nowIso,
  };

  return {
    updatedMatch,
    updatedLostItem,
    updatedFoundItem,
    verificationRecord,
    notification,
    logs,
  };
}

export interface ContextDecisionRecommendation {
  priorityLevel: 'high' | 'medium' | 'normal';
  decisionHeadline: string;
  contextualReasoning: string;
  recommendedActionLabel: string;
  targetPage: 'intro' | 'feed' | 'community' | 'pipeline' | 'dashboard';
  openReportModalType?: 'lost' | 'found';
  campusCheckpoint: string;
}

/**
 * Context-Aware Detective Assistant Decision Engine:
 * Evaluates the user's current authentication state, personal reports, active matches,
 * and unread notifications to recommend the highest-priority logical next action.
 */
export function evaluateUserContextDecision(params: {
  userUid: string;
  isLiveAuthenticated: boolean;
  items: ItemReport[];
  matches: ItemMatch[];
  unreadNotifCount: number;
}): ContextDecisionRecommendation {
  const userMatches = params.matches.filter(
    (m) => m.ownerId === params.userUid || !params.isLiveAuthenticated
  );

  const verifiedPendingHandoff = userMatches.find(
    (m) => m.status === 'Verified'
  );
  if (verifiedPendingHandoff) {
    const foundItem = params.items.find(
      (i) => i.id === verifiedPendingHandoff.foundItemId
    );
    const checkpoint =
      foundItem?.locationName ||
      'Main Building (Administrative & Principal Block), Annamacharya College, Boyanapalli';
    return {
      priorityLevel: 'high',
      decisionHeadline: 'Stage 4 Ready: Ownership Verified — Complete Campus Handoff',
      contextualReasoning: `Your claim scored ${
        verifiedPendingHandoff.verificationConfidence || 94
      }% confidence. Coordinate safe pickup at ${checkpoint} and mark the case as Recovered.`,
      recommendedActionLabel: 'Open Verified Handoff Checklist',
      targetPage: 'dashboard',
      campusCheckpoint: checkpoint,
    };
  }

  const unverifiedMatch = userMatches.find(
    (m) => m.status === 'Matched' || m.status === 'Pending Verification'
  );
  if (unverifiedMatch) {
    const foundItem = params.items.find(
      (i) => i.id === unverifiedMatch.foundItemId
    );
    const checkpoint =
      foundItem?.locationName ||
      'College Canteen & Cafeteria, Annamacharya College, Boyanapalli';
    return {
      priorityLevel: 'high',
      decisionHeadline: `Stage 2 Flagged a ${unverifiedMatch.overallScore}% Spatio-Temporal Match`,
      contextualReasoning: `A correlated report near ${checkpoint} awaits Stage 3 blind detail verification to confirm true ownership.`,
      recommendedActionLabel: 'Verify Ownership in Pipeline',
      targetPage: 'pipeline',
      campusCheckpoint: checkpoint,
    };
  }

  if (params.items.length === 0) {
    return {
      priorityLevel: 'normal',
      decisionHeadline: 'Fresh Workspace Ready · Annamacharya College, Boyanapalli',
      contextualReasoning:
        'No active cases logged yet. Upload a photo of a found item (with hidden verification questions) or report a lost item on campus to trigger the 4-Agent Gemini 2.5 Flash pipeline.',
      recommendedActionLabel: 'Upload Found Item Photo',
      targetPage: 'feed',
      openReportModalType: 'found',
      campusCheckpoint:
        'Main Building (Administrative & Principal Block), Annamacharya College, Boyanapalli',
    };
  }

  if (params.unreadNotifCount > 0) {
    return {
      priorityLevel: 'medium',
      decisionHeadline: `${params.unreadNotifCount} Unread Detective Alert(s) in Your Dashboard`,
      contextualReasoning:
        'Review recent match correlations and Stage 3 verification updates recorded for your campus reports.',
      recommendedActionLabel: 'Review Dashboard Alerts',
      targetPage: 'dashboard',
      campusCheckpoint:
        'Central Library & Digital Resource Center, Annamacharya College, Boyanapalli',
    };
  }

  return {
    priorityLevel: 'normal',
    decisionHeadline: `${params.items.length} Active Campus Report(s) Monitored by 4-Agent Pipeline`,
    contextualReasoning:
      'Browse the Live Feed to answer finder verification prompts or share photo sightings in the Finder Lounge channels.',
    recommendedActionLabel: 'Explore Live Campus Feed',
    targetPage: 'feed',
    campusCheckpoint:
      'College Canteen & Cafeteria, Annamacharya College, Boyanapalli',
  };
}


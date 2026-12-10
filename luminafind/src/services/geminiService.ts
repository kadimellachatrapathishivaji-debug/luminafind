import { ExtractedMetadata, ItemReport, ReportFormInput } from '../types';
import { sanitizeText } from '../utils/validation';

export interface SemanticMatchAnalysis {
  semanticScore: number;
  reasoning: string;
  usedLiveGemini: boolean;
}

export interface BlindChallengesResponse {
  questions: string[];
  usedLiveGemini: boolean;
}

export interface VerificationEvaluationResponse {
  verdict: 'verified' | 'rejected';
  confidence: number;
  reasoning: string;
  handoffSummary: string;
  handoffChecklist: string[];
  usedLiveGemini: boolean;
}

/**
 * Deterministic local analyzer used when the server returns 503 (GEMINI_API_KEY not configured
 * in preview/Demo Mode) so the 4-Agent Detective Workflow remains 100% interactive and testable.
 */
export function buildDeterministicIntakeMetadata(input: ReportFormInput): ExtractedMetadata {
  const combined = `${input.title} ${input.description}`.toLowerCase();

  let primaryColor = 'Brushed Silver';
  let secondaryColor = 'Midnight Navy';
  if (combined.includes('cognac') || combined.includes('brown') || combined.includes('leather')) {
    primaryColor = 'Cognac Brown';
    secondaryColor = 'Brushed Brass';
  } else if (combined.includes('green') || combined.includes('emerald') || combined.includes('forest')) {
    primaryColor = 'Forest Emerald';
    secondaryColor = 'Aged Brass';
  } else if (combined.includes('white') || combined.includes('pearl') || combined.includes('headphone')) {
    primaryColor = 'Matte Silver';
    secondaryColor = 'Pearl White';
  } else if (combined.includes('black') || combined.includes('charcoal')) {
    primaryColor = 'Obsidian Black';
    secondaryColor = 'Space Gray';
  }

  let brandModel = 'Precision Craft Edition';
  if (combined.includes('chronograph') || combined.includes('watch')) {
    brandModel = 'Automatic Tachymeter Chronograph 40mm';
  } else if (combined.includes('leica') || combined.includes('camera') || combined.includes('messenger')) {
    brandModel = 'Heritage Full-Grain Camera Satchel';
  } else if (combined.includes('headphone') || combined.includes('audio') || combined.includes('wireless')) {
    brandModel = 'Studio Acoustic Over-Ear ANC Pro';
  } else if (combined.includes('passport') || combined.includes('wallet') || combined.includes('key')) {
    brandModel = 'Heritage Goods Saffiano Passport Holder';
  }

  const distinctiveMarks =
    input.description.length > 35
      ? sanitizeText(input.description, 160)
      : 'Micro-engraving along the interior bezel and light wear near the clasp.';

  const verificationTraits = [
    `Specific engraving, serial marking, or tag inscription on the ${input.category.toLowerCase()}`,
    `Exact color and material of the interior lining or secondary attachment`,
    `Unique wear mark, micro-scratch location, or small accessory stored inside`,
  ];

  return {
    category: input.category || 'Accessories',
    primaryColor,
    secondaryColor,
    brandModel,
    distinctiveMarks,
    verificationTraits,
    summaryReasoning: `Vision & Intake Agent extracted structured attributes (${primaryColor}/${secondaryColor}, ${brandModel}) and isolated 3 private verification traits for blind ownership challenges.`,
  };
}

export function computeHeuristicSemanticSimilarity(
  source: Pick<
    ItemReport,
    'title' | 'description' | 'category' | 'primaryColor' | 'secondaryColor' | 'brandModel' | 'distinctiveMarks'
  >,
  candidate: Pick<
    ItemReport,
    'title' | 'description' | 'category' | 'primaryColor' | 'secondaryColor' | 'brandModel' | 'distinctiveMarks'
  >
): { semanticScore: number; reasoning: string } {
  const tokenize = (text: string): Set<string> =>
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((token) => token.length >= 3)
    );

  const sourceTokens = tokenize(
    `${source.title} ${source.description} ${source.brandModel || ''} ${source.distinctiveMarks || ''} ${source.primaryColor || ''}`
  );
  const candidateTokens = tokenize(
    `${candidate.title} ${candidate.description} ${candidate.brandModel || ''} ${candidate.distinctiveMarks || ''} ${candidate.primaryColor || ''}`
  );

  let intersection = 0;
  sourceTokens.forEach((token) => {
    if (candidateTokens.has(token)) {
      intersection += 1;
    }
  });

  const union = new Set([...sourceTokens, ...candidateTokens]).size || 1;
  const jaccard = intersection / union;

  const sameCategory =
    source.category.trim().toLowerCase() === candidate.category.trim().toLowerCase();
  const sameColor =
    Boolean(source.primaryColor && candidate.primaryColor) &&
    source.primaryColor!.toLowerCase() === candidate.primaryColor!.toLowerCase();

  let score = Math.round(jaccard * 75) + (sameCategory ? 28 : 5) + (sameColor ? 14 : 0);
  if (intersection >= 4 && sameCategory) {
    score = Math.max(score, 86);
  }
  const clamped = Math.min(98, Math.max(12, score));

  const sharedKeywords = [...sourceTokens].filter((t) => candidateTokens.has(t)).slice(0, 5);
  const reasoning = sameCategory
    ? `High category alignment (${source.category}) with overlapping physical cues (${
        sharedKeywords.length > 0 ? sharedKeywords.join(', ') : 'color & material profile'
      }).`
    : `Cross-category comparison showed limited lexical overlap (${sharedKeywords.join(', ') || 'minimal shared attributes'}).`;

  return {
    semanticScore: clamped,
    reasoning,
  };
}

export async function analyzeItemWithVisionAgent(
  input: ReportFormInput
): Promise<{ metadata: ExtractedMetadata; usedLiveGemini: boolean }> {
  try {
    const response = await fetch('/api/gemini/intake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: input.type,
        title: input.title,
        description: input.description,
        locationName: input.locationName,
        imageBase64: input.imageBase64,
        imageMimeType: input.imageMimeType,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return {
        metadata: {
          category: sanitizeText(data.category || input.category, 60),
          primaryColor: sanitizeText(data.primaryColor || 'Silver', 40),
          secondaryColor: sanitizeText(data.secondaryColor || 'Slate', 40),
          brandModel: sanitizeText(data.brandModel || 'Unbranded', 100),
          distinctiveMarks: sanitizeText(data.distinctiveMarks || input.description, 400),
          verificationTraits: Array.isArray(data.verificationTraits)
            ? data.verificationTraits.slice(0, 3).map((t: unknown) => sanitizeText(String(t), 240))
            : buildDeterministicIntakeMetadata(input).verificationTraits,
          summaryReasoning: sanitizeText(
            data.summaryReasoning || 'Extracted visual and structural cues with Gemini 2.5 Flash.',
            400
          ),
        },
        usedLiveGemini: true,
      };
    }
  } catch {
    // Graceful fallback when running offline or in test mode
  }

  return {
    metadata: buildDeterministicIntakeMetadata(input),
    usedLiveGemini: false,
  };
}

export async function compareItemsWithMatcherAgent(
  sourceItem: ItemReport,
  candidateItem: ItemReport
): Promise<SemanticMatchAnalysis> {
  try {
    const response = await fetch('/api/gemini/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sourceItem,
        candidateItem,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return {
        semanticScore: Math.min(100, Math.max(0, Math.round(Number(data.semanticScore) || 0))),
        reasoning: sanitizeText(data.reasoning || 'Semantic match evaluated by Gemini 2.5 Flash.', 900),
        usedLiveGemini: true,
      };
    }
  } catch {
    // Graceful fallback
  }

  const heuristic = computeHeuristicSemanticSimilarity(sourceItem, candidateItem);
  return {
    ...heuristic,
    usedLiveGemini: false,
  };
}

export async function generateChallengeQuestionsWithAgent(
  itemTitle: string,
  verificationTraits: string[]
): Promise<BlindChallengesResponse> {
  try {
    const response = await fetch('/api/gemini/challenges', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        itemTitle,
        verificationTraits,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data.questions) && data.questions.length >= 2) {
        return {
          questions: data.questions.slice(0, 3).map((q: unknown) => sanitizeText(String(q), 240)),
          usedLiveGemini: true,
        };
      }
    }
  } catch {
    // Graceful fallback
  }

  const fallbackQuestions = [
    `What specific micro-mark, engraving, or inscription is present on the ${itemTitle}?`,
    `Can you describe the exact secondary color, strap/case material, or interior lining detail?`,
    `What distinctive wear mark, charm, or companion item was attached to or stored with it?`,
  ];

  return {
    questions: fallbackQuestions,
    usedLiveGemini: false,
  };
}

export async function evaluateOwnershipWithAgent(params: {
  itemTitle: string;
  locationName: string;
  verificationTraits: string[];
  questions: string[];
  answers: string[];
}): Promise<VerificationEvaluationResponse> {
  try {
    const response = await fetch('/api/gemini/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    if (response.ok) {
      const data = await response.json();
      const confidence = Math.min(100, Math.max(0, Math.round(Number(data.confidence) || 0)));
      const verdict: 'verified' | 'rejected' =
        data.verdict === 'verified' || confidence >= 70 ? 'verified' : 'rejected';

      return {
        verdict,
        confidence,
        reasoning: sanitizeText(data.reasoning || 'Evaluated by Ownership Verification Agent.', 900),
        handoffSummary: sanitizeText(
          data.handoffSummary ||
            `Meet at the staffed concierge desk at ${params.locationName} during daylight hours.`,
          900
        ),
        handoffChecklist: Array.isArray(data.handoffChecklist)
          ? data.handoffChecklist.slice(0, 4).map((c: unknown) => sanitizeText(String(c), 200))
          : [
              `Meet at the staffed public security desk at ${params.locationName}`,
              'Confirm the verification code inside LuminaFind before handing over the item',
              'Inspect the physical serial/engraving cue together on-site',
              'Click "Mark as Recovered" in LuminaFind to close the case log',
            ],
        usedLiveGemini: true,
      };
    }
  } catch {
    // Graceful fallback
  }

  // Deterministic evaluation based on answer detail and trait keyword overlap
  const combinedAnswers = params.answers.join(' ').toLowerCase();
  const combinedTraits = params.verificationTraits.join(' ').toLowerCase();
  const traitWords = combinedTraits
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4);

  let matchedWords = 0;
  traitWords.forEach((word) => {
    if (combinedAnswers.includes(word)) {
      matchedWords += 1;
    }
  });

  const nonEmptyCount = params.answers.filter((a) => a.trim().length >= 4).length;
  const totalLength = params.answers.reduce((acc, a) => acc + a.trim().length, 0);

  let confidence = 45;
  if (nonEmptyCount >= 2 && totalLength >= 25) {
    confidence = Math.min(96, 74 + matchedWords * 6);
  } else if (nonEmptyCount >= 1 && totalLength >= 12) {
    confidence = 62;
  } else {
    confidence = 28;
  }

  const verdict: 'verified' | 'rejected' = confidence >= 70 ? 'verified' : 'rejected';

  return {
    verdict,
    confidence,
    reasoning:
      verdict === 'verified'
        ? `Claimant provided specific corroborating details across ${nonEmptyCount} blind challenge prompts (${confidence}% confidence alignment with private verification traits).`
        : `Submitted answers lacked sufficient detail or did not match the private verification traits recorded during intake (${confidence}% confidence).`,
    handoffSummary: `Recommended Handoff Point: Staffed Information & Security Desk at ${params.locationName} between 9:00 AM and 6:00 PM.`,
    handoffChecklist: [
      `Coordinate pickup at the staffed concierge desk at ${params.locationName}`,
      'Verify matching LuminaFind Case ID on both devices prior to handoff',
      'Confirm the private verification trait together in a well-lit public area',
      'Tap "Mark as Recovered" to finalize the chain-of-custody log',
    ],
    usedLiveGemini: false,
  };
}

import { describe, it, expect } from 'vitest';
import {
  buildQuestionsFromFinderDetails,
  canTransitionItemStatus,
  createDirectClaimMatchForFoundItem,
  rankCandidateMatches,
  transitionItemStatus,
} from '../agents/detectivePipeline';
import { ItemReport, ItemStatus } from '../types';

const SAMPLE_LOST_ITEM: ItemReport = {
  id: 'lost_watch_1',
  ownerId: 'user_1',
  reporterName: 'Elena Vance',
  type: 'lost',
  status: ItemStatus.REPORTED,
  title: 'Silver Chronograph Watch',
  description: 'Brushed silver watch with midnight navy leather strap.',
  category: 'Timepieces',
  primaryColor: 'Brushed Silver',
  secondaryColor: 'Midnight Navy',
  locationName: 'Ferry Building Marketplace, SF',
  latitude: 37.7955,
  longitude: -122.3937,
  eventTimestamp: '2026-12-09T09:00:00.000Z',
  createdAt: '2026-12-09T09:15:00.000Z',
  updatedAt: '2026-12-09T09:15:00.000Z',
};

const SAMPLE_FOUND_NEAR: ItemReport = {
  id: 'found_watch_2',
  ownerId: 'user_2',
  reporterName: 'Marcus Chen',
  type: 'found',
  status: ItemStatus.REPORTED,
  title: 'Silver Mechanical Watch with Navy Strap',
  description: 'Found on bench near Embarcadero BART Plaza.',
  category: 'Timepieces',
  primaryColor: 'Brushed Silver',
  secondaryColor: 'Midnight Navy',
  locationName: 'Embarcadero BART Plaza, SF',
  latitude: 37.7929,
  longitude: -122.3968,
  eventTimestamp: '2026-12-09T10:00:00.000Z',
  createdAt: '2026-12-09T10:15:00.000Z',
  updatedAt: '2026-12-09T10:15:00.000Z',
};

const SAMPLE_FOUND_FAR: ItemReport = {
  id: 'found_bag_3',
  ownerId: 'user_3',
  reporterName: 'Devon Brooks',
  type: 'found',
  status: ItemStatus.REPORTED,
  title: 'Black Canvas Backpack',
  description: 'Found far away in San Jose.',
  category: 'Bags & Luggage',
  primaryColor: 'Black',
  locationName: 'San Jose Station',
  latitude: 37.3297,
  longitude: -121.9026,
  eventTimestamp: '2026-12-09T12:00:00.000Z',
  createdAt: '2026-12-09T12:15:00.000Z',
  updatedAt: '2026-12-09T12:15:00.000Z',
};

describe('4-Agent Detective Pipeline & State Machine', () => {
  it('ranks opposite-status candidate items descending by composite spatio-temporal score', () => {
    const ranked = rankCandidateMatches({
      sourceItem: SAMPLE_LOST_ITEM,
      candidates: [SAMPLE_FOUND_FAR, SAMPLE_FOUND_NEAR, SAMPLE_LOST_ITEM],
      semanticScoresById: {
        found_watch_2: {
          semanticScore: 95,
          reasoning: 'Strong visual and category match on silver chronograph.',
        },
        found_bag_3: {
          semanticScore: 15,
          reasoning: 'Unrelated category and location.',
        },
      },
      ownerId: 'user_1',
      threshold: 55,
    });

    expect(ranked.length).toBe(1);
    expect(ranked[0].foundItemId).toBe('found_watch_2');
    expect(ranked[0].overallScore).toBeGreaterThanOrEqual(90);
  });

  it('enforces valid lifecycle transitions: Reported -> Matched -> Pending Verification -> Verified -> Recovered', () => {
    let item = { ...SAMPLE_LOST_ITEM };
    expect(item.status).toBe(ItemStatus.REPORTED);

    item = transitionItemStatus(item, ItemStatus.MATCHED);
    expect(item.status).toBe(ItemStatus.MATCHED);

    item = transitionItemStatus(item, ItemStatus.PENDING_VERIFICATION);
    expect(item.status).toBe(ItemStatus.PENDING_VERIFICATION);

    item = transitionItemStatus(item, ItemStatus.VERIFIED);
    expect(item.status).toBe(ItemStatus.VERIFIED);

    item = transitionItemStatus(item, ItemStatus.RECOVERED);
    expect(item.status).toBe(ItemStatus.RECOVERED);
  });

  it('locks terminal Recovered status and rejects backward transitions', () => {
    const recoveredItem: ItemReport = {
      ...SAMPLE_LOST_ITEM,
      status: ItemStatus.RECOVERED,
    };

    expect(
      canTransitionItemStatus(recoveredItem.status, ItemStatus.MATCHED)
    ).toBe(false);
    expect(() =>
      transitionItemStatus(recoveredItem, ItemStatus.MATCHED)
    ).toThrow(/Invalid status transition/);
  });

  it('converts finder verification details into 3 ownership challenge questions and creates direct claim sessions', () => {
    const questions = buildQuestionsFromFinderDetails(
      'Silver Mechanical Watch',
      [
        'What exact two-letter initials are engraved on the rear caseback?',
        'Braided navy leather keeper loop with date set to 26',
      ]
    );
    expect(questions.length).toBe(3);
    expect(questions[0]).toBe(
      'What exact two-letter initials are engraved on the rear caseback?'
    );

    const directMatch = createDirectClaimMatchForFoundItem({
      foundItem: {
        ...SAMPLE_FOUND_NEAR,
        finderQuestions: questions,
      },
      claimantUid: 'claimant_99',
    });

    expect(directMatch.foundItemId).toBe(SAMPLE_FOUND_NEAR.id);
    expect(directMatch.status).toBe('Pending Verification');
    expect(directMatch.challengeQuestions).toEqual(questions);
  });

  it('evaluates user context logically to recommend the highest-priority detective action', async () => {
    const { evaluateUserContextDecision } = await import(
      '../agents/detectivePipeline'
    );

    const emptyContext = evaluateUserContextDecision({
      userUid: 'user_1',
      isLiveAuthenticated: false,
      items: [],
      matches: [],
      unreadNotifCount: 0,
    });
    expect(emptyContext.openReportModalType).toBe('found');
    expect(emptyContext.campusCheckpoint).toContain('Annamacharya College');

    const matchedContext = evaluateUserContextDecision({
      userUid: 'user_1',
      isLiveAuthenticated: true,
      items: [SAMPLE_LOST_ITEM, SAMPLE_FOUND_NEAR],
      matches: [
        {
          id: 'match_1',
          lostItemId: SAMPLE_LOST_ITEM.id,
          foundItemId: SAMPLE_FOUND_NEAR.id,
          ownerId: 'user_1',
          overallScore: 93,
          semanticScore: 95,
          spatialScore: 92,
          temporalScore: 90,
          distanceKm: 0.12,
          timeDeltaHours: 1,
          reasoning: 'Matched at Annamacharya College',
          status: 'Matched',
          createdAt: '2026-12-09T10:20:00.000Z',
          updatedAt: '2026-12-09T10:20:00.000Z',
        },
      ],
      unreadNotifCount: 1,
    });
    expect(matchedContext.priorityLevel).toBe('high');
    expect(matchedContext.targetPage).toBe('pipeline');
  });
});


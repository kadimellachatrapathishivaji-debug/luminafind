import { describe, it, expect } from 'vitest';
import {
  calculateHaversineDistanceKm,
  calculateSpatialScore,
  calculateTemporalScore,
  computeWeightedMatchScore,
} from '../utils/geo';

describe('Geo & Spatio-Temporal Scoring Utilities', () => {
  it('computes accurate Haversine distance between San Francisco Ferry Building and Embarcadero Plaza', () => {
    const ferryBuilding = { latitude: 37.7955, longitude: -122.3937 };
    const embarcaderoPlaza = { latitude: 37.7929, longitude: -122.3968 };

    const distanceKm = calculateHaversineDistanceKm(ferryBuilding, embarcaderoPlaza);
    expect(distanceKm).toBeGreaterThan(0.3);
    expect(distanceKm).toBeLessThan(0.5);
  });

  it('returns 0 km for identical coordinates and 100 spatial score', () => {
    const point = { latitude: 37.7857, longitude: -122.4011 };
    const dist = calculateHaversineDistanceKm(point, point);
    expect(dist).toBe(0);
    expect(calculateSpatialScore(dist)).toBe(100);
  });

  it('decays spatial score monotonically as distance increases', () => {
    const nearScore = calculateSpatialScore(0.4);
    const mediumScore = calculateSpatialScore(3.5);
    const farScore = calculateSpatialScore(18);

    expect(nearScore).toBeGreaterThan(mediumScore);
    expect(mediumScore).toBeGreaterThan(farScore);
    expect(farScore).toBeGreaterThanOrEqual(5);
  });

  it('scores temporal plausibility high when found within 24 hours after loss', () => {
    const lostIso = '2026-12-09T09:15:00.000Z';
    const foundIso = '2026-12-09T10:05:00.000Z';

    const result = calculateTemporalScore(lostIso, foundIso);
    expect(result.isTemporallyPlausible).toBe(true);
    expect(result.temporalScore).toBeGreaterThanOrEqual(95);
    expect(result.timeDeltaHours).toBeCloseTo(0.8, 1);
  });

  it('penalizes temporal plausibility when found long before reported loss time', () => {
    const lostIso = '2026-12-09T18:00:00.000Z';
    const foundIso = '2026-12-08T08:00:00.000Z';

    const result = calculateTemporalScore(lostIso, foundIso);
    expect(result.isTemporallyPlausible).toBe(false);
    expect(result.temporalScore).toBeLessThanOrEqual(15);
  });

  it('computes weighted composite match score combining semantic (55%), spatial (25%), and temporal (20%)', () => {
    const breakdown = computeWeightedMatchScore({
      semanticScore: 94,
      lostCoords: { latitude: 37.7955, longitude: -122.3937 },
      foundCoords: { latitude: 37.7929, longitude: -122.3968 },
      lostTimestampIso: '2026-12-09T09:15:00.000Z',
      foundTimestampIso: '2026-12-09T10:05:00.000Z',
    });

    expect(breakdown.overallScore).toBeGreaterThanOrEqual(90);
    expect(breakdown.overallScore).toBeLessThanOrEqual(100);
    expect(breakdown.semanticScore).toBe(94);
  });
});

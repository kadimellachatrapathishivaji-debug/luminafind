export interface GeoCoordinates {
  latitude: number;
  longitude: number;
}

export interface SpatioTemporalResult {
  distanceKm: number;
  spatialScore: number;
  timeDeltaHours: number;
  temporalScore: number;
  isTemporallyPlausible: boolean;
}

export interface WeightedMatchBreakdown {
  overallScore: number;
  semanticScore: number;
  spatialScore: number;
  temporalScore: number;
  distanceKm: number;
  timeDeltaHours: number;
}

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two geographic coordinates
 * using the Haversine formula.
 */
export function calculateHaversineDistanceKm(
  pointA: GeoCoordinates,
  pointB: GeoCoordinates
): number {
  const dLat = toRadians(pointB.latitude - pointA.latitude);
  const dLon = toRadians(pointB.longitude - pointA.longitude);

  const lat1 = toRadians(pointA.latitude);
  const lat2 = toRadians(pointB.latitude);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
  const rawDistance = EARTH_RADIUS_KM * c;

  return Math.round(rawDistance * 100) / 100;
}

/**
 * Converts Haversine distance in kilometers to a 0-100 spatial proximity score.
 * Within 0.25 km -> 100; decays smoothly using an exponential decay curve up to maxRadiusKm.
 */
export function calculateSpatialScore(distanceKm: number, maxRadiusKm = 25): number {
  if (!Number.isFinite(distanceKm) || distanceKm < 0) {
    return 0;
  }
  if (distanceKm <= 0.15) {
    return 100;
  }
  if (distanceKm >= maxRadiusKm) {
    return Math.max(5, Math.round(100 * Math.exp(-distanceKm / 10)));
  }
  const normalized = Math.exp(-distanceKm / 4.5);
  return Math.min(100, Math.max(5, Math.round(normalized * 100)));
}

/**
 * Evaluates temporal plausibility between a lost item timestamp and a found item timestamp.
 * Ideal window: found timestamp >= lost timestamp (with up to 2h clock skew tolerance)
 * and within 14 days (336 hours).
 */
export function calculateTemporalScore(
  lostTimestampIso: string,
  foundTimestampIso: string
): { timeDeltaHours: number; temporalScore: number; isTemporallyPlausible: boolean } {
  const lostTime = Date.parse(lostTimestampIso);
  const foundTime = Date.parse(foundTimestampIso);

  if (Number.isNaN(lostTime) || Number.isNaN(foundTime)) {
    return {
      timeDeltaHours: 0,
      temporalScore: 50,
      isTemporallyPlausible: true,
    };
  }

  const deltaHours = Math.round(((foundTime - lostTime) / (1000 * 60 * 60)) * 10) / 10;

  // Found more than 3 hours before it was reported lost is implausible
  if (deltaHours < -3) {
    return {
      timeDeltaHours: deltaHours,
      temporalScore: 10,
      isTemporallyPlausible: false,
    };
  }

  // Minor negative delta (-3h to 0h) due to user estimate uncertainty
  if (deltaHours < 0) {
    return {
      timeDeltaHours: deltaHours,
      temporalScore: 82,
      isTemporallyPlausible: true,
    };
  }

  // Found within 24 hours after being lost
  if (deltaHours <= 24) {
    return {
      timeDeltaHours: deltaHours,
      temporalScore: 98,
      isTemporallyPlausible: true,
    };
  }

  // Found within 72 hours (3 days)
  if (deltaHours <= 72) {
    return {
      timeDeltaHours: deltaHours,
      temporalScore: 88,
      isTemporallyPlausible: true,
    };
  }

  // Found within 14 days (336 hours)
  if (deltaHours <= 336) {
    const decayed = Math.round(88 - ((deltaHours - 72) / 264) * 38);
    return {
      timeDeltaHours: deltaHours,
      temporalScore: Math.max(45, decayed),
      isTemporallyPlausible: true,
    };
  }

  // Found more than 14 days later
  return {
    timeDeltaHours: deltaHours,
    temporalScore: 30,
    isTemporallyPlausible: true,
  };
}

/**
 * Combines Gemini semantic/visual similarity (55% weight), spatial proximity (25% weight),
 * and temporal plausibility (20% weight) into a calibrated 0-100 match confidence score.
 */
export function computeWeightedMatchScore(params: {
  semanticScore: number;
  lostCoords: GeoCoordinates;
  foundCoords: GeoCoordinates;
  lostTimestampIso: string;
  foundTimestampIso: string;
}): WeightedMatchBreakdown {
  const clampedSemantic = Math.min(100, Math.max(0, Math.round(params.semanticScore)));
  const distanceKm = calculateHaversineDistanceKm(params.lostCoords, params.foundCoords);
  const spatialScore = calculateSpatialScore(distanceKm);
  const { timeDeltaHours, temporalScore, isTemporallyPlausible } = calculateTemporalScore(
    params.lostTimestampIso,
    params.foundTimestampIso
  );

  let weighted =
    clampedSemantic * 0.55 +
    spatialScore * 0.25 +
    temporalScore * 0.2;

  if (!isTemporallyPlausible) {
    weighted *= 0.65;
  }

  const overallScore = Math.min(100, Math.max(0, Math.round(weighted)));

  return {
    overallScore,
    semanticScore: clampedSemantic,
    spatialScore,
    temporalScore,
    distanceKm,
    timeDeltaHours,
  };
}

export const PRESET_LOCATIONS: {
  name: string;
  latitude: number;
  longitude: number;
}[] = [
  { name: 'Ferry Building Marketplace, San Francisco', latitude: 37.7955, longitude: -122.3937 },
  { name: 'Embarcadero BART Plaza, San Francisco', latitude: 37.7929, longitude: -122.3968 },
  { name: 'Salesforce Transit Center Grand Hall, SF', latitude: 37.7897, longitude: -122.3961 },
  { name: 'Mission Dolores Park North Lawn, SF', latitude: 37.7604, longitude: -122.4271 },
  { name: 'SFMOMA 3rd Street Atrium, San Francisco', latitude: 37.7857, longitude: -122.4011 },
  { name: 'Caltrain 4th & King Station Concourse, SF', latitude: 37.7764, longitude: -122.3943 },
];

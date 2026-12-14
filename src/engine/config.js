/**
 * Engine configuration, Snake category schedules, and safe config merging.
 * Pure JS with zero DOM or network dependencies.
 */

export const SNAKE_SCHEDULES = Object.freeze({
  5: Object.freeze(["A", "B", "B", "A", "auto"]),
  7: Object.freeze(["A", "B", "B", "A", "B", "A", "auto"]),
});

export const DEFAULT_CONFIG = Object.freeze({
  chemTierBoosts: Object.freeze({
    0: 0,
    1: 0.05,
    2: 0.1,
    3: 0.15,
  }),
  chemThresholds: Object.freeze({
    sameSeasonTier1Matches: 1,
    sameSeasonTier2Matches: 4,
    sameSeasonTier3Matches: 8,
    tier1Matches: 1,
    tier2Matches: 5,
    tier2Seasons: 2,
    tier3Matches: 12,
    tier3Seasons: 3,
    tier3ComboMatches: 10,
    tier3ComboSeasons: 2,
    gkPerfectMatches: 5,
  }),
  gkDefenceMinTier: 1,
  captainAuraBonusTiers: 1,
  minClubSquadCollection: 20,
  clubSquadCompDeckSize: 10,
  blindDraftOfferSize: 3,
  percentCappedStats: Object.freeze(["winRate", "awayWinRate"]),
  signedStats: Object.freeze(["goalDiffPerGame"]),
});

/**
 * Merge partial overrides with DEFAULT_CONFIG without mutating defaults.
 */
export function mergeConfig(overrides = {}) {
  if (!overrides || typeof overrides !== "object") {
    return {
      ...DEFAULT_CONFIG,
      chemTierBoosts: { ...DEFAULT_CONFIG.chemTierBoosts },
      chemThresholds: { ...DEFAULT_CONFIG.chemThresholds },
      percentCappedStats: [...DEFAULT_CONFIG.percentCappedStats],
      signedStats: [...DEFAULT_CONFIG.signedStats],
    };
  }

  return {
    ...DEFAULT_CONFIG,
    ...overrides,
    chemTierBoosts: {
      ...DEFAULT_CONFIG.chemTierBoosts,
      ...(overrides.chemTierBoosts || {}),
    },
    chemThresholds: {
      ...DEFAULT_CONFIG.chemThresholds,
      ...(overrides.chemThresholds || {}),
    },
    percentCappedStats: Array.isArray(overrides.percentCappedStats)
      ? [...overrides.percentCappedStats]
      : [...DEFAULT_CONFIG.percentCappedStats],
    signedStats: Array.isArray(overrides.signedStats)
      ? [...overrides.signedStats]
      : [...DEFAULT_CONFIG.signedStats],
  };
}

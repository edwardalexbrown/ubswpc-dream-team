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
  blindDraftOfferSize: 2,
  percentCappedStats: Object.freeze(["winRate", "awayWinRate", "pctGamesScored"]),
  signedStats: Object.freeze(["goalDiffPerGame"]),
  runLinks: Object.freeze({}),
  runPlayerChemBonus: Object.freeze({}),
  powerUps: Object.freeze({
    enabled: true,
    offerSize: 2,
    loadoutSize: 1,
    maxPerPlayerPerRound: 1,
    vkMultiplier: 2,
    vkDivisor: 2,
    oneFiveOfferSize: 2,
  }),
  campaign: Object.freeze({
    bucsPointsPerWin: 3,
    socialSkipCost: 2,
    chemistryDrillTier: 2,
    shopCosts: Object.freeze({
      respinPlayer: 2,
      balloonBar: 2,
      tieAcquisition: 2,
      buyRarityPrime: 4,
      buyRarityEusa: 4,
      buyRarityTalisman: 5,
      buyRarityImmortal: 5,
      chemistryDrill: 3,
      benchUpgrade: 2,
    }),
    campaignADeckSize: 7,
    campaignABenchSize: 1,
    campaignAMatches: 6,
    campaignADraftOfferSize: 2,
    campaignAGuaranteeGk: false,
    campaignAFirstTeamWeight: null,
    campaignADraftTierFilter: "all",
    campaignAStartingBucsPoints: 0,
    campaignAMaxTacticalSubs: 1,
    campaignAMaxLives: 1,
    campaignAAiDifficultyOverride: "escalating",
    campaignBDeckSize: 5,
    campaignBMatches: 6,
    campaignBMatchesPerDraft: 2,
    campaignBMinOwnedPlayers: 20,
    campaignBRewardKeys: 2,
    campaignCDeckSize: 7,
  }),
});

/**
 * Merge partial overrides with DEFAULT_CONFIG without mutating defaults.
 */
export function mergeConfig(overrides = {}) {
  const defaultCampaign = DEFAULT_CONFIG.campaign;
  if (!overrides || typeof overrides !== "object") {
    return {
      ...DEFAULT_CONFIG,
      chemTierBoosts: { ...DEFAULT_CONFIG.chemTierBoosts },
      chemThresholds: { ...DEFAULT_CONFIG.chemThresholds },
      percentCappedStats: [...DEFAULT_CONFIG.percentCappedStats],
      signedStats: [...DEFAULT_CONFIG.signedStats],
      runLinks: {},
      runPlayerChemBonus: {},
      powerUps: { ...DEFAULT_CONFIG.powerUps },
      campaign: {
        ...defaultCampaign,
        shopCosts: { ...defaultCampaign.shopCosts },
      },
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
    runLinks:
      overrides.runLinks && typeof overrides.runLinks === "object"
        ? { ...overrides.runLinks }
        : {},
    runPlayerChemBonus:
      overrides.runPlayerChemBonus && typeof overrides.runPlayerChemBonus === "object"
        ? { ...overrides.runPlayerChemBonus }
        : {},
    powerUps: {
      ...DEFAULT_CONFIG.powerUps,
      ...(overrides.powerUps && typeof overrides.powerUps === "object"
        ? overrides.powerUps
        : {}),
    },
    campaign: {
      ...defaultCampaign,
      ...(overrides.campaign || {}),
      shopCosts: {
        ...defaultCampaign.shopCosts,
        ...(overrides.campaign?.shopCosts || {}),
      },
    },
  };
}

/**
 * Return a side-scoped config view so Player A's run-only chemistry bonuses never leak to Player B.
 */
export function configForSide(config, side) {
  if (!config) return config;
  if (side === "A") return config;
  return {
    ...config,
    runLinks: {},
    runPlayerChemBonus: {},
  };
}

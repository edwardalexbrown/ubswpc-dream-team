/**
 * Economy constants, pack catalog, Daily Spin tiles, and Key Roulette config.
 * Pure JS with zero DOM or network dependencies.
 */

export const ECONOMY_POOLS = Object.freeze(["Open", "Mixed", "Female"]);

export const ECONOMY_POOL_LABELS = Object.freeze({
  Open: "Men",
  Mixed: "Mixed",
  Female: "Women",
});

export const EARLY_ERA_SEASONS = Object.freeze(["21-22", "22-23", "23-24"]);
export const MODERN_ERA_SEASONS = Object.freeze(["24-25", "25-26", "26-27"]);

export const DECK_SPIN_COST_KEYS = 5;
export const PACK_TEASE_STEP_MS = 4000;

/**
 * Special tiers eligible in packs & rotating store.
 * Strictly excludes "Career" and "Prime" (Prime is SBC-only).
 */
export const SPECIAL_PACK_TIERS = Object.freeze([
  "EUSA",
  "Talisman",
  "Debut",
  "Hattrick Hero",
  "Iron Man",
  "Fresher",
  "Anchor",
  "Wall",
  "Immortal",
]);

export const PACK_CATALOG = Object.freeze({
  regular_single: Object.freeze({
    id: "regular_single",
    name: "Regular Single Pack",
    shortName: "Regular Pack",
    costKeys: null,
    storePurchasable: false,
    sbcExclusive: false,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: null,
    filterKind: "regular",
    specialRate: 0.15,
    sourceNote: "Match / Standard Bin SBC / Daily Spin reward",
  }),
  regular_pick_3: Object.freeze({
    id: "regular_pick_3",
    name: "Regular Player Pick (1 of 3)",
    shortName: "Pick 1/3",
    costKeys: 1,
    storePurchasable: true,
    sbcExclusive: false,
    cardsCount: 1,
    offerCount: 3,
    isPlayerPick: true,
    lockedPool: null,
    filterKind: "regular",
    specialRate: 0.18,
    sourceNote: "Store (1 Key) or Daily Spin",
  }),
  regular_pick_5: Object.freeze({
    id: "regular_pick_5",
    name: "Regular Player Pick (1 of 5)",
    shortName: "Pick 1/5",
    costKeys: 2,
    storePurchasable: true,
    sbcExclusive: false,
    cardsCount: 1,
    offerCount: 5,
    isPlayerPick: true,
    lockedPool: null,
    filterKind: "regular",
    specialRate: 0.22,
    sourceNote: "Store (2 Keys)",
  }),
  gk_pack: Object.freeze({
    id: "gk_pack",
    name: "Goalkeeper Pack",
    shortName: "GK Pack",
    costKeys: 2,
    storePurchasable: true,
    sbcExclusive: false,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: "Mixed",
    filterKind: "gk",
    specialRate: 0.20,
    sourceNote: "Always Mixed-only (2 Keys or Mixed GK SBC)",
  }),
  captains_pack: Object.freeze({
    id: "captains_pack",
    name: "Captains Pack",
    shortName: "Captains Pack",
    costKeys: 2,
    storePurchasable: true,
    sbcExclusive: false,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: "Mixed",
    filterKind: "captain",
    specialRate: 1.0,
    sourceNote: "Always Mixed-only (2 Keys or Mixed Captain SBC)",
  }),
  special_pack: Object.freeze({
    id: "special_pack",
    name: "Special Pack",
    shortName: "Special Pack",
    costKeys: 3,
    storePurchasable: true,
    sbcExclusive: false,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: null,
    filterKind: "special",
    specialRate: 1.0,
    sourceNote: "Non-Prime special card (3 Keys or Daily Spin)",
  }),
  era_early_pack: Object.freeze({
    id: "era_early_pack",
    name: "Early Era Pack (21/22–23/24)",
    shortName: "Early Era Pack",
    costKeys: null,
    storePurchasable: false,
    sbcExclusive: true,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: null,
    filterKind: "era_early",
    specialRate: 0.35,
    sourceNote: "SBC-Exclusive (Early Era Challenge)",
  }),
  era_modern_pack: Object.freeze({
    id: "era_modern_pack",
    name: "Modern Era Pack (24/25–26/27)",
    shortName: "Modern Era Pack",
    costKeys: null,
    storePurchasable: false,
    sbcExclusive: true,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: null,
    filterKind: "era_modern",
    specialRate: 0.35,
    sourceNote: "SBC-Exclusive (Modern Era Challenge)",
  }),
  eusa_pack: Object.freeze({
    id: "eusa_pack",
    name: "EUSA 2023 Pack",
    shortName: "EUSA Pack",
    costKeys: null,
    storePurchasable: false,
    sbcExclusive: true,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: "Mixed",
    filterKind: "eusa",
    specialRate: 1.0,
    sourceNote: "SBC-Exclusive (EUSA 2023 Elite SBC)",
  }),
  daily_targeted_pack: Object.freeze({
    id: "daily_targeted_pack",
    name: "Daily Bonus Pack",
    shortName: "Daily Bonus Pack",
    costKeys: null,
    storePurchasable: false,
    sbcExclusive: true,
    cardsCount: 1,
    offerCount: 1,
    isPlayerPick: false,
    lockedPool: null,
    filterKind: "regular",
    specialRate: 0.30,
    sourceNote: "Daily SBC / Daily Challenge reward",
  }),
});

export const PACK_ORDER = Object.freeze([
  "regular_single",
  "regular_pick_3",
  "regular_pick_5",
  "gk_pack",
  "captains_pack",
  "special_pack",
  "era_early_pack",
  "era_modern_pack",
  "eusa_pack",
  "daily_targeted_pack",
]);

export const STORE_PACK_IDS = Object.freeze(
  PACK_ORDER.filter((id) => PACK_CATALOG[id].storePurchasable)
);

export const DAILY_SPIN_TILES = Object.freeze([
  Object.freeze({
    id: "reg_single_1",
    label: "Regular Pack",
    kind: "pack",
    packId: "regular_single",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "pick_3_1",
    label: "Pick 1/3",
    kind: "pack",
    packId: "regular_pick_3",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "reg_single_2",
    label: "Regular Pack",
    kind: "pack",
    packId: "regular_single",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "special_1",
    label: "Special Pack",
    kind: "pack",
    packId: "special_pack",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "reg_single_3",
    label: "Regular Pack",
    kind: "pack",
    packId: "regular_single",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "pick_3_2",
    label: "Pick 1/3",
    kind: "pack",
    packId: "regular_pick_3",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "reg_single_4",
    label: "Regular Pack",
    kind: "pack",
    packId: "regular_single",
    count: 1,
    isJackpot: false,
  }),
  Object.freeze({
    id: "key_jackpot",
    label: "+1 Key!",
    kind: "keys",
    keys: 1,
    isJackpot: true,
  }),
]);

/**
 * 20-slot Key Roulette: 9 Red / 9 Black / 2 Green.
 * Payout multipliers include original stake:
 * - Red:   (9/20) * 2 = 0.90 EV
 * - Black: (9/20) * 2 = 0.90 EV
 * - Green: (2/20) * 9 = 0.90 EV
 */
export const KEY_ROULETTE_SLOTS = Object.freeze(
  Array.from({ length: 20 }, (_, i) => {
    if (i === 0 || i === 10) return "green";
    if (i < 10) return i % 2 === 1 ? "red" : "black";
    return i % 2 === 1 ? "black" : "red";
  })
);

export const KEY_ROULETTE_PAYOUTS = Object.freeze({
  red: 2,
  black: 2,
  green: 9,
});

export const KEY_ROULETTE_CONFIG = Object.freeze({
  totalSlots: 20,
  slots: KEY_ROULETTE_SLOTS,
  counts: Object.freeze({
    red: 9,
    black: 9,
    green: 2,
  }),
  payoutMultipliers: KEY_ROULETTE_PAYOUTS,
});

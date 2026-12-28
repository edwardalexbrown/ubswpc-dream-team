/**
 * Pure-JS Economy Engine: Keys (no coins), Direct Packs, 4s Stat-Tease Clues,
 * Deck Spin wrapper, Rotating Store, Daily Spin, and Key Roulette (EV < 1.0).
 * Zero DOM or network dependencies.
 */

import { normalizeSeed, nextInt, nextRandom, shuffleArray } from "./rng.js";
import { indexCards, spinDeckReward } from "./match.js";
import { formatDayKey } from "./campaignData.js";
import {
  ECONOMY_POOLS,
  EARLY_ERA_SEASONS,
  MODERN_ERA_SEASONS,
  DECK_SPIN_COST_KEYS,
  PACK_TEASE_STEP_MS,
  SPECIAL_PACK_TIERS,
  PACK_CATALOG,
  DAILY_SPIN_TILES,
  KEY_ROULETTE_CONFIG,
} from "./economyConfig.js";

const SPECIAL_TIER_SET = new Set(SPECIAL_PACK_TIERS);
const EARLY_ERA_SET = new Set(EARLY_ERA_SEASONS);
const MODERN_ERA_SET = new Set(MODERN_ERA_SEASONS);

let packInstanceSeq = 1;

function makePackInstanceId(prefix = "pack") {
  packInstanceSeq += 1;
  return `${prefix}|${packInstanceSeq}`;
}

function getCardSeasons(card) {
  if (Array.isArray(card?.seasons) && card.seasons.length > 0) {
    return card.seasons;
  }
  return card?.season ? [card.season] : [];
}

function formatTeamCodeLabel(teamCode) {
  switch (String(teamCode || "").trim()) {
    case "1st":
      return "Men's 1s";
    case "2nd":
      return "Men's 2s";
    case "w1st":
      return "Women's 1s";
    case "w2nd":
      return "Women's 2s";
    case "1st/2nd":
      return "Men's 1s & 2s";
    case "w1st/w2nd":
      return "Women's 1s & 2s";
    default:
      return String(teamCode || "").trim();
  }
}

/**
 * Derive readable team labels for a card using card.teams, card.team, or cardsData.binderRosters.
 */
export function getPlayerTeamsFromData(card, cardsData) {
  if (!card) return ["Unknown"];
  const rawSet = new Set();

  if (Array.isArray(card.teams) && card.teams.length > 0) {
    for (const t of card.teams) {
      if (t && t !== "All") rawSet.add(t);
    }
  } else if (card.team && card.team !== "All") {
    for (const part of String(card.team).split("/")) {
      if (part && part !== "All") rawSet.add(part);
    }
  }

  if (rawSet.size === 0 && Array.isArray(cardsData?.binderRosters)) {
    for (const roster of cardsData.binderRosters) {
      if (roster.team === "EUSA" || !roster.team) continue;
      const inRoster = Array.isArray(roster.players)
        ? roster.players.some((p) => (typeof p === "string" ? p : p?.playerId) === card.playerId)
        : Array.isArray(roster.slots)
          ? roster.slots.some((s) => s?.playerId === card.playerId)
          : false;
      if (inRoster) rawSet.add(roster.team);
    }
  }

  if (rawSet.size === 0) {
    return [card.gender === "Female" ? "Women's Squad" : "Men's Squad"];
  }

  const order = ["1st", "2nd", "w1st", "w2nd"];
  const sorted = [...rawSet].sort((a, b) => {
    const ia = order.indexOf(a);
    const ib = order.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  return sorted.map(formatTeamCodeLabel);
}

/**
 * Normalize an owned card ID array or count map into a clean integer count map.
 */
export function normalizeOwnedCounts(ownedCardIdsOrCounts) {
  const counts = {};
  if (!ownedCardIdsOrCounts) return counts;
  if (Array.isArray(ownedCardIdsOrCounts)) {
    for (const id of ownedCardIdsOrCounts) {
      if (!id) continue;
      counts[id] = (counts[id] || 0) + 1;
    }
    return counts;
  }
  if (typeof ownedCardIdsOrCounts === "object") {
    for (const [id, raw] of Object.entries(ownedCardIdsOrCounts)) {
      const n = Math.floor(Number(raw) || 0);
      if (id && n > 0) counts[id] = n;
    }
  }
  return counts;
}

/**
 * Create a clean immutable economy state object.
 */
export function createEconomyState(initial = {}) {
  const keys = Math.max(0, Math.floor(Number(initial.keys) || 0));
  const ownedCounts = normalizeOwnedCounts(initial.ownedCounts ?? initial.ownedCardIds ?? {});
  return {
    keys,
    ownedCounts,
    unopenedPacks: Array.isArray(initial.unopenedPacks)
      ? initial.unopenedPacks.map((p) => ({ ...p }))
      : [],
    completedSbcs:
      initial.completedSbcs && typeof initial.completedSbcs === "object"
        ? { ...initial.completedSbcs }
        : {},
    dailySpinClaims:
      initial.dailySpinClaims && typeof initial.dailySpinClaims === "object"
        ? { ...initial.dailySpinClaims }
        : {},
    storePurchases:
      initial.storePurchases && typeof initial.storePurchases === "object"
        ? Object.fromEntries(
            Object.entries(initial.storePurchases).map(([k, v]) => [k, Array.isArray(v) ? [...v] : []])
          )
        : {},
    sectionPools: {
      packs: ECONOMY_POOLS.includes(initial.sectionPools?.packs) ? initial.sectionPools.packs : "Mixed",
      store: ECONOMY_POOLS.includes(initial.sectionPools?.store) ? initial.sectionPools.store : "Mixed",
      sbcs: ECONOMY_POOLS.includes(initial.sectionPools?.sbcs) ? initial.sectionPools.sbcs : "Mixed",
      devTester: ECONOMY_POOLS.includes(initial.sectionPools?.devTester) ? initial.sectionPools.devTester : "Mixed",
    },
    tradeLog: Array.isArray(initial.tradeLog) ? [...initial.tradeLog] : [],
    pendingPick: initial.pendingPick ? { ...initial.pendingPick } : null,
    rngState: normalizeSeed(initial.rngState ?? 2026),
  };
}

/**
 * Return unique card IDs with count > 0 from economy state.
 */
export function getOwnedCardIds(state) {
  return Object.entries(state?.ownedCounts || {})
    .filter(([, count]) => count > 0)
    .map(([id]) => id);
}

/**
 * Return total card copies (including duplicates) in economy state.
 */
export function getTotalOwnedCopies(state) {
  return Object.values(state?.ownedCounts || {}).reduce(
    (sum, n) => sum + (Number(n) > 0 ? Number(n) : 0),
    0
  );
}

/**
 * Update the remembered gender pool for a section ("packs" | "store" | "sbcs" | "devTester").
 */
export function setSectionPool(state, section, pool) {
  if (!ECONOMY_POOLS.includes(pool)) {
    throw new Error(`Invalid economy pool "${pool}". Expected one of: ${ECONOMY_POOLS.join(", ")}`);
  }
  return {
    ...state,
    sectionPools: {
      ...state.sectionPools,
      [section]: pool,
    },
  };
}

/**
 * Grant whole-number Keys.
 */
export function grantKeys(state, amount) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error(`grantKeys requires a positive integer, got ${amount}`);
  }
  return {
    ...state,
    keys: (state.keys || 0) + amount,
  };
}

/**
 * Spend whole-number Keys (never allows negative balances).
 */
export function spendKeys(state, amount) {
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error(`spendKeys requires a positive integer, got ${amount}`);
  }
  if ((state.keys || 0) < amount) {
    throw new Error(`Not enough Keys: need ${amount}, have ${state.keys || 0}`);
  }
  return {
    ...state,
    keys: state.keys - amount,
  };
}

/**
 * Add card IDs to inventory, tracking duplicates naturally.
 */
export function addCardsToInventory(state, cardIds) {
  const nextCounts = { ...(state.ownedCounts || {}) };
  const added = [];
  for (const cardId of cardIds || []) {
    if (!cardId) continue;
    const prev = nextCounts[cardId] || 0;
    const next = prev + 1;
    nextCounts[cardId] = next;
    added.push({
      cardId,
      isDuplicate: prev > 0,
      newCount: next,
    });
  }
  return {
    state: {
      ...state,
      ownedCounts: nextCounts,
    },
    added,
  };
}

/**
 * Remove card IDs from inventory, validating exact counts for duplicates.
 */
export function removeCardsFromInventory(state, cardIds) {
  const nextCounts = { ...(state.ownedCounts || {}) };
  for (const cardId of cardIds || []) {
    const have = nextCounts[cardId] || 0;
    if (have <= 0) {
      throw new Error(`Cannot remove unowned card "${cardId}" from inventory`);
    }
    if (have === 1) {
      delete nextCounts[cardId];
    } else {
      nextCounts[cardId] = have - 1;
    }
  }
  return {
    ...state,
    ownedCounts: nextCounts,
  };
}

/**
 * Add an unopened pack to inventory.
 */
export function addUnopenedPack(state, packId, pool = "Mixed", source = "Reward") {
  const pack = PACK_CATALOG[packId];
  if (!pack) {
    throw new Error(`Unknown packId "${packId}"`);
  }
  const effectivePool = pack.lockedPool || (ECONOMY_POOLS.includes(pool) ? pool : "Mixed");
  const instance = {
    instanceId: makePackInstanceId(packId),
    packId,
    pool: effectivePool,
    source,
  };
  return {
    ...state,
    unopenedPacks: [...(state.unopenedPacks || []), instance],
  };
}

/**
 * Filter cards by economy gender pool ("Open" | "Mixed" | "Female").
 */
export function filterEconomyPool(cards, pool = "Mixed") {
  if (!Array.isArray(cards)) return [];
  if (pool === "Mixed" || !pool) return [...cards];
  return cards.filter((c) => c.gender === pool);
}

/**
 * Resolve eligible cards for a pack, split into Career vs Special (Prime is ALWAYS excluded).
 */
export function getPackEligibleCards(packId, pool, cardsData) {
  const pack = PACK_CATALOG[packId];
  if (!pack) {
    throw new Error(`Unknown packId "${packId}"`);
  }
  const effectivePool = pack.lockedPool || (ECONOMY_POOLS.includes(pool) ? pool : "Mixed");
  const allNonPrime = (cardsData?.cards || []).filter((c) => c.tier !== "Prime");
  const poolCards = filterEconomyPool(allNonPrime, effectivePool);

  let filtered = poolCards;
  switch (pack.filterKind) {
    case "gk":
      filtered = poolCards.filter((c) => Boolean(c.isGK));
      break;
    case "captain":
      filtered = poolCards.filter((c) => Boolean(c.isCaptainCard));
      break;
    case "special":
      filtered = poolCards.filter((c) => SPECIAL_TIER_SET.has(c.tier));
      break;
    case "eusa":
      filtered = poolCards.filter((c) => c.tier === "EUSA");
      break;
    case "era_early":
      filtered = poolCards.filter((c) =>
        getCardSeasons(c).some((s) => EARLY_ERA_SET.has(s))
      );
      break;
    case "era_modern":
      filtered = poolCards.filter((c) =>
        getCardSeasons(c).some((s) => MODERN_ERA_SET.has(s))
      );
      break;
    case "regular":
    default:
      filtered = poolCards;
      break;
  }

  const careerPool = filtered.filter((c) => c.tier === "Career");
  const specialPool = filtered.filter((c) => SPECIAL_TIER_SET.has(c.tier));

  return {
    pack,
    effectivePool,
    all: filtered,
    careerPool,
    specialPool,
  };
}

/**
 * Build the 3 sequential 4-second pack-reveal stat-tease clues:
 * 1) Appearances (4s)
 * 2) Teams & Seasons (4s)
 * 3) GPG (Outfield) or Avg Goals Conceded (GK) (4s)
 */
export function buildPackTeaseClues(card, cardsData) {
  const appsVal =
    card?.stats?.appearances !== null && card?.stats?.appearances !== undefined
      ? card.stats.appearances
      : card?.apps ?? 0;

  const teams = getPlayerTeamsFromData(card, cardsData);
  const seasons = getCardSeasons(card).filter((s) => s !== "Career");
  const seasonsText =
    seasons.length > 0
      ? seasons.length > 3
        ? `${seasons[0]}–${seasons[seasons.length - 1]} (${seasons.length} seasons)`
        : seasons.join(", ")
      : card?.season === "Career"
        ? "Career"
        : String(card?.season || "—");

  const isGk = Boolean(card?.isGK);
  const thirdValueRaw = isGk ? card?.stats?.concededPerGame : card?.stats?.gpg;
  const thirdValue =
    thirdValueRaw !== null && thirdValueRaw !== undefined && !Number.isNaN(thirdValueRaw)
      ? Number(thirdValueRaw).toFixed(2)
      : "—";

  return [
    {
      step: 1,
      key: "appearances",
      label: "Appearances",
      value: `${appsVal} Apps`,
      durationMs: PACK_TEASE_STEP_MS,
    },
    {
      step: 2,
      key: "teams_seasons",
      label: "Teams & Seasons",
      value: `${teams.join(" / ")} · ${seasonsText}`,
      durationMs: PACK_TEASE_STEP_MS,
    },
    {
      step: 3,
      key: isGk ? "concededPerGame" : "gpg",
      label: isGk ? "Avg Goals Conceded" : "Goals Per Game (GPG)",
      value: isGk ? `${thirdValue} Conceded / Game` : `${thirdValue} GPG`,
      durationMs: PACK_TEASE_STEP_MS,
    },
  ];
}

function drawOneFromPools(careerPool, specialPool, specialRate, rngState, excludeIds = null) {
  const cList = excludeIds ? careerPool.filter((c) => !excludeIds.has(c.id)) : careerPool;
  const sList = excludeIds ? specialPool.filter((c) => !excludeIds.has(c.id)) : specialPool;

  let state = normalizeSeed(rngState);
  let chosenPool;
  if (sList.length === 0 && cList.length === 0) {
    throw new Error("Pack eligible pool is empty (cannot draw card)");
  } else if (sList.length === 0) {
    chosenPool = cList;
  } else if (cList.length === 0) {
    chosenPool = sList;
  } else {
    const roll = nextRandom(state);
    state = roll.rngState;
    chosenPool = roll.value < specialRate ? sList : cList;
  }

  const pick = nextInt(state, chosenPool.length);
  return {
    card: chosenPool[pick.value],
    rngState: pick.rngState,
  };
}

/**
 * Pure pack draw with consistent weights (never skewed by ownedCounts).
 * Prime cards are strictly excluded.
 */
export function openPack({ packId, pool = "Mixed", cardsData, rngState }) {
  const eligible = getPackEligibleCards(packId, pool, cardsData);
  const { pack, effectivePool, careerPool, specialPool } = eligible;
  let state = normalizeSeed(rngState ?? 2026);

  if (pack.isPlayerPick) {
    const offerCount = Math.min(pack.offerCount || 3, eligible.all.length);
    const candidates = [];
    const seen = new Set();
    for (let i = 0; i < offerCount; i += 1) {
      const draw = drawOneFromPools(careerPool, specialPool, pack.specialRate, state, seen);
      state = draw.rngState;
      candidates.push(draw.card);
      seen.add(draw.card.id);
    }
    return {
      pack,
      effectivePool,
      isPlayerPick: true,
      candidates,
      card: null,
      teaseClues: null,
      rngState: state,
    };
  }

  const draw = drawOneFromPools(careerPool, specialPool, pack.specialRate, state);
  return {
    pack,
    effectivePool,
    isPlayerPick: false,
    candidates: [],
    card: draw.card,
    teaseClues: buildPackTeaseClues(draw.card, cardsData),
    rngState: draw.rngState,
  };
}

/**
 * Buy a store-purchasable pack with Keys and immediately open it.
 */
export function buyAndOpenPack({ economyState, packId, pool = "Mixed", cardsData, rngState }) {
  const pack = PACK_CATALOG[packId];
  if (!pack) throw new Error(`Unknown packId "${packId}"`);
  if (!pack.storePurchasable || !Number.isInteger(pack.costKeys)) {
    throw new Error(`Pack "${pack.name}" cannot be purchased directly with Keys`);
  }
  if (economyState.pendingPick) {
    throw new Error("Claim your active Player Pick before opening another pack");
  }

  const afterSpend = spendKeys(economyState, pack.costKeys);
  const result = openPack({
    packId,
    pool,
    cardsData,
    rngState: rngState ?? afterSpend.rngState,
  });

  if (result.isPlayerPick) {
    return {
      economyState: {
        ...afterSpend,
        pendingPick: {
          packId: pack.id,
          packName: pack.name,
          effectivePool: result.effectivePool,
          candidates: result.candidates,
        },
        rngState: result.rngState,
      },
      result,
      isDuplicate: false,
      newCount: 0,
    };
  }

  const addedRes = addCardsToInventory(afterSpend, [result.card.id]);
  return {
    economyState: {
      ...addedRes.state,
      rngState: result.rngState,
    },
    result,
    isDuplicate: addedRes.added[0].isDuplicate,
    newCount: addedRes.added[0].newCount,
  };
}

/**
 * Open an unopened pack instance from economyState.unopenedPacks.
 */
export function openUnopenedPack({ economyState, instanceId, poolOverride = null, cardsData, rngState }) {
  const idx = (economyState.unopenedPacks || []).findIndex((p) => p.instanceId === instanceId);
  if (idx < 0) {
    throw new Error(`Unopened pack "${instanceId}" not found`);
  }
  if (economyState.pendingPick) {
    throw new Error("Claim your active Player Pick before opening another pack");
  }
  const inst = economyState.unopenedPacks[idx];
  const nextPacks = economyState.unopenedPacks.filter((p) => p.instanceId !== instanceId);
  const result = openPack({
    packId: inst.packId,
    pool: poolOverride || inst.pool || "Mixed",
    cardsData,
    rngState: rngState ?? economyState.rngState,
  });

  const baseState = {
    ...economyState,
    unopenedPacks: nextPacks,
    rngState: result.rngState,
  };

  if (result.isPlayerPick) {
    return {
      economyState: {
        ...baseState,
        pendingPick: {
          packId: result.pack.id,
          packName: result.pack.name,
          effectivePool: result.effectivePool,
          candidates: result.candidates,
        },
      },
      result,
      isDuplicate: false,
      newCount: 0,
    };
  }

  const addedRes = addCardsToInventory(baseState, [result.card.id]);
  return {
    economyState: addedRes.state,
    result,
    isDuplicate: addedRes.added[0].isDuplicate,
    newCount: addedRes.added[0].newCount,
  };
}

/**
 * Claim 1 chosen card from an active Player Pick pack.
 */
export function claimPlayerPick({ economyState, chosenCardId }) {
  const pending = economyState.pendingPick;
  if (!pending) {
    throw new Error("No active Player Pick to claim");
  }
  const chosen = pending.candidates.find((c) => c.id === chosenCardId);
  if (!chosen) {
    throw new Error(`Card "${chosenCardId}" is not in the active Player Pick`);
  }
  const addedRes = addCardsToInventory(economyState, [chosen.id]);
  return {
    economyState: {
      ...addedRes.state,
      pendingPick: null,
    },
    card: chosen,
    isDuplicate: addedRes.added[0].isDuplicate,
    newCount: addedRes.added[0].newCount,
  };
}

/**
 * Monte Carlo batch simulator for the Dev Free Pack Tester.
 */
export function simulatePackBatch({
  packId,
  pool = "Mixed",
  count = 100,
  cardsData,
  ownedCounts = {},
  seed = 2026,
}) {
  const safeCount = Math.max(1, Math.min(10000, Math.floor(Number(count) || 100)));
  const eligible = getPackEligibleCards(packId, pool, cardsData);
  const tierCounts = {};
  const genderCounts = { Open: 0, Female: 0 };
  let gkCount = 0;
  let captainCount = 0;
  let primeCount = 0;
  let duplicateCount = 0;
  const sampleCards = [];
  let state = normalizeSeed(seed);
  const seenCounts = normalizeOwnedCounts(ownedCounts);

  for (let i = 0; i < safeCount; i += 1) {
    const res = openPack({ packId, pool, cardsData, rngState: state });
    state = res.rngState;
    const pulled = res.isPlayerPick ? res.candidates[0] : res.card;
    tierCounts[pulled.tier] = (tierCounts[pulled.tier] || 0) + 1;
    if (pulled.gender === "Open") genderCounts.Open += 1;
    else if (pulled.gender === "Female") genderCounts.Female += 1;
    if (pulled.isGK) gkCount += 1;
    if (pulled.isCaptainCard) captainCount += 1;
    if (pulled.tier === "Prime") primeCount += 1;
    if ((seenCounts[pulled.id] || 0) > 0) duplicateCount += 1;
    seenCounts[pulled.id] = (seenCounts[pulled.id] || 0) + 1;
    if (sampleCards.length < 12) sampleCards.push(pulled);
  }

  return {
    pack: eligible.pack,
    effectivePool: eligible.effectivePool,
    count: safeCount,
    tierCounts,
    genderCounts,
    gkCount,
    captainCount,
    primeCount,
    duplicateCount,
    duplicateRate: Number((duplicateCount / safeCount).toFixed(4)),
    sampleCards,
  };
}

/**
 * Post-match Blind Draft Deck Spin economy wrapper (5 Keys, Career card).
 */
export function executeDeckSpin({
  matchState,
  player = "A",
  cardsData,
  economyState,
  rngState,
  freeDevMode = false,
}) {
  const costKeys = freeDevMode ? 0 : DECK_SPIN_COST_KEYS;
  const afterSpend = freeDevMode
    ? economyState
    : spendKeys(economyState, DECK_SPIN_COST_KEYS);

  const spin = spinDeckReward(matchState, player, cardsData, rngState ?? afterSpend.rngState);
  const addedRes = addCardsToInventory(afterSpend, [spin.rewardCard.id]);

  return {
    economyState: {
      ...addedRes.state,
      rngState: spin.rngState,
    },
    rewardCard: spin.rewardCard,
    candidates: spin.candidates,
    winningIndex: spin.winningIndex,
    costKeys,
    isDuplicate: addedRes.added[0].isDuplicate,
    newCount: addedRes.added[0].newCount,
    rngState: spin.rngState,
  };
}

/**
 * Build 4 deterministic daily rotating store offers (zero Prime cards).
 * - Slot 1 (2 Keys): Featured Career player
 * - Slot 2 (3 Keys): Featured Special (Debut/Fresher/Hattrick Hero/Iron Man/Anchor/Wall/Immortal)
 * - Slot 3 (4 Keys): Featured Talisman or EUSA
 * - Slot 4 (5 Keys): High-stat Featured Special
 */
export function getRotatingStoreOffers(dayKey, pool = "Mixed", cardsData) {
  const cleanDay = formatDayKey(dayKey);
  const effectivePool = ECONOMY_POOLS.includes(pool) ? pool : "Mixed";
  const allNonPrime = (cardsData?.cards || []).filter((c) => c.tier !== "Prime");
  const poolCards = filterEconomyPool(allNonPrime, effectivePool);
  const seed = normalizeSeed(`store|${cleanDay}|${effectivePool}`);

  const pickedIds = new Set();
  const pickFrom = (primary, fallback, salt) => {
    const pAvail = primary.filter((c) => !pickedIds.has(c.id));
    const fAvail = fallback.filter((c) => !pickedIds.has(c.id));
    const source = pAvail.length > 0 ? pAvail : fAvail;
    if (source.length === 0) return null;
    const shuffled = shuffleArray(source, seed + salt).items;
    const chosen = shuffled[0];
    pickedIds.add(chosen.id);
    return chosen;
  };

  const basicSpecials = ["Debut", "Fresher", "Hattrick Hero", "Iron Man", "Anchor", "Wall", "Immortal"];
  const eliteSpecials = ["Talisman", "EUSA"];

  const slot1 = pickFrom(
    poolCards.filter((c) => c.tier === "Career"),
    allNonPrime.filter((c) => c.tier === "Career"),
    11
  );
  const slot2 = pickFrom(
    poolCards.filter((c) => basicSpecials.includes(c.tier)),
    allNonPrime.filter((c) => basicSpecials.includes(c.tier)),
    29
  );
  const slot3 = pickFrom(
    poolCards.filter((c) => eliteSpecials.includes(c.tier)),
    allNonPrime.filter((c) => eliteSpecials.includes(c.tier)),
    53
  );
  const highStatPool = poolCards
    .filter((c) => SPECIAL_TIER_SET.has(c.tier))
    .sort((a, b) => (b.stats?.gpg || 0) - (a.stats?.gpg || 0))
    .slice(0, Math.max(8, Math.ceil(poolCards.length * 0.2)));
  const slot4 = pickFrom(
    highStatPool,
    allNonPrime.filter((c) => SPECIAL_TIER_SET.has(c.tier)),
    89
  );

  const specs = [
    { slot: 1, label: "Featured Career", costKeys: 2, card: slot1 },
    { slot: 2, label: "Featured Special", costKeys: 3, card: slot2 },
    { slot: 3, label: "Featured Captain / EUSA", costKeys: 4, card: slot3 },
    { slot: 4, label: "High-Stat Showcase", costKeys: 5, card: slot4 },
  ];

  return specs
    .filter((s) => s.card)
    .map((s) => ({
      offerId: `store|${cleanDay}|${effectivePool}|slot${s.slot}`,
      dayKey: cleanDay,
      pool: effectivePool,
      slot: s.slot,
      label: s.label,
      costKeys: s.costKeys,
      card: s.card,
    }));
}

/**
 * Purchase a Key-unlocked offer from the Rotating Store.
 */
export function purchaseStoreOffer({ economyState, dayKey, offerId, pool = "Mixed", cardsData }) {
  const cleanDay = formatDayKey(dayKey);
  const offers = getRotatingStoreOffers(cleanDay, pool, cardsData);
  const offer = offers.find((o) => o.offerId === offerId);
  if (!offer) {
    throw new Error(`Store offer "${offerId}" not found for ${cleanDay} (${pool})`);
  }
  const boughtToday = economyState.storePurchases?.[cleanDay] || [];
  if (boughtToday.includes(offerId)) {
    throw new Error(`Offer "${offer.card.name}" already purchased today`);
  }

  const afterSpend = spendKeys(economyState, offer.costKeys);
  const addedRes = addCardsToInventory(afterSpend, [offer.card.id]);

  return {
    economyState: {
      ...addedRes.state,
      storePurchases: {
        ...afterSpend.storePurchases,
        [cleanDay]: [...boughtToday, offerId],
      },
    },
    offer,
    isDuplicate: addedRes.added[0].isDuplicate,
    newCount: addedRes.added[0].newCount,
  };
}

/**
 * Check if the free Daily Spin is available on dayKey.
 */
export function canClaimDailySpin(economyState, dayKey) {
  const cleanDay = formatDayKey(dayKey);
  return !economyState?.dailySpinClaims?.[cleanDay];
}

/**
 * Execute the free Daily Spin (1/day lock on dayKey).
 */
export function spinDailyWheel({ economyState, dayKey, pool = "Mixed", rngState }) {
  const cleanDay = formatDayKey(dayKey);
  if (!canClaimDailySpin(economyState, cleanDay)) {
    throw new Error(`Daily Spin already claimed for ${cleanDay}`);
  }
  const step = nextInt(rngState ?? economyState.rngState, DAILY_SPIN_TILES.length);
  const tileIndex = step.value;
  const tile = DAILY_SPIN_TILES[tileIndex];

  let nextState = {
    ...economyState,
    dailySpinClaims: {
      ...economyState.dailySpinClaims,
      [cleanDay]: { tileId: tile.id, label: tile.label, tileIndex },
    },
    rngState: step.rngState,
  };

  if (tile.kind === "keys") {
    nextState = grantKeys(nextState, tile.keys);
  } else if (tile.kind === "pack") {
    nextState = addUnopenedPack(nextState, tile.packId, pool, `Daily Spin (${cleanDay})`);
  }

  return {
    economyState: nextState,
    tile,
    tileIndex,
    tiles: DAILY_SPIN_TILES,
    rngState: step.rngState,
  };
}

/**
 * Compute exact mathematical EV for a Key Roulette bet type.
 */
export function computeKeyRouletteEV(betType) {
  const mult = KEY_ROULETTE_CONFIG.payoutMultipliers[betType];
  const winningSlots = KEY_ROULETTE_CONFIG.counts[betType];
  if (!mult || !winningSlots) {
    throw new Error(`Invalid roulette betType "${betType}"`);
  }
  const totalSlots = KEY_ROULETTE_CONFIG.totalSlots;
  const winProb = winningSlots / totalSlots;
  const expectedReturn = winProb * mult;
  const expectedNet = expectedReturn - 1;
  return {
    betType,
    totalSlots,
    winningSlots,
    winProb,
    payoutMultiplier: mult,
    expectedReturn: Number(expectedReturn.toFixed(4)),
    expectedNet: Number(expectedNet.toFixed(4)),
    isKeySink: expectedReturn < 1.0,
  };
}

/**
 * Spin Key Roulette with a whole-number Key wager (EV = 0.90 < 1.0 Key sink).
 */
export function spinKeyRoulette({ economyState, betType, wager, rngState }) {
  if (!KEY_ROULETTE_CONFIG.payoutMultipliers[betType]) {
    throw new Error(`Invalid roulette betType "${betType}". Use red, black, or green.`);
  }
  if (!Number.isInteger(wager) || wager < 1) {
    throw new Error(`Roulette wager must be a whole number >= 1 Key, got ${wager}`);
  }
  const afterSpend = spendKeys(economyState, wager);
  const step = nextInt(rngState ?? afterSpend.rngState, KEY_ROULETTE_CONFIG.totalSlots);
  const slotIndex = step.value;
  const slot = KEY_ROULETTE_CONFIG.slots[slotIndex];
  const won = slot === betType;
  const ev = computeKeyRouletteEV(betType);
  const payout = won ? wager * ev.payoutMultiplier : 0;
  const nextState = won ? grantKeys(afterSpend, payout) : afterSpend;

  return {
    economyState: {
      ...nextState,
      rngState: step.rngState,
    },
    slot,
    slotIndex,
    betType,
    wager,
    won,
    payout,
    netKeys: payout - wager,
    ev,
    rngState: step.rngState,
  };
}

/**
 * Quick Monte Carlo EV simulator for Key Roulette testing.
 */
export function simulateKeyRoulette({ betType = "red", spins = 1000, seed = 2026 }) {
  const safeSpins = Math.max(1, Math.min(50000, Math.floor(Number(spins) || 1000)));
  const ev = computeKeyRouletteEV(betType);
  let state = normalizeSeed(seed);
  let wins = 0;
  let totalReturned = 0;

  for (let i = 0; i < safeSpins; i += 1) {
    const step = nextInt(state, KEY_ROULETTE_CONFIG.totalSlots);
    state = step.rngState;
    if (KEY_ROULETTE_CONFIG.slots[step.value] === betType) {
      wins += 1;
      totalReturned += ev.payoutMultiplier;
    }
  }

  return {
    betType,
    spins: safeSpins,
    wins,
    winRate: Number((wins / safeSpins).toFixed(4)),
    totalWagered: safeSpins,
    totalReturned,
    netKeys: totalReturned - safeSpins,
    empiricalEV: Number((totalReturned / safeSpins).toFixed(4)),
    theoreticalEV: ev.expectedReturn,
  };
}

/**
 * Convenience helper to look up cards from cardsData quickly (re-export wrapper).
 */
export function getCardById(cardId, cardsData) {
  return indexCards(cardsData).cardsById.get(cardId) || null;
}

/**
 * Pure Head-to-Head match engine (5 or 7 cards, Snake 1-of-2 categories,
 * question-before-card async turn flow, dynamic chemistry, tiebreakers, and Deck Spin).
 */

import { SNAKE_SCHEDULES, mergeConfig, configForSide } from "./config.js";
import { normalizeSeed, nextInt, shuffleArray } from "./rng.js";
import {
  round2,
  getCardPlayerIds,
  evaluateHandChemistry,
  getCardAdjacencyChemistry,
  computeBattleScore,
  compareBattleScores,
} from "./chemistry.js";
import { drawCrossBucketOptions, drawAutoCategory } from "./categories.js";
import { sanitizeCard } from "./draft.js";
import {
  dealPowerUpOffers,
  dealMatchPowerUps,
  canActivatePowerUp,
  isCategoryHiddenFrom,
  getEffectiveDirection,
  applyVkFlip,
  getOneFiveEligiblePool,
} from "./powerups.js";

const SECONDARY_TIEBREAK_STATS = [
  "appearances",
  "goalDiffPerGame",
  "winRate",
  "teammatesCount",
  "concededPerGame",
];

/**
 * Index card dataset (either raw cards.json object or card array) for O(1) lookups.
 */
export function indexCards(cardsData) {
  const list = Array.isArray(cardsData) ? cardsData : cardsData?.cards || [];
  const cardsById = new Map();
  for (const c of list) {
    cardsById.set(c.id, c);
  }
  const statMeta = Array.isArray(cardsData) ? {} : cardsData?.statMeta || {};
  return { cardsById, statMeta, cards: list };
}

function getCardOrThrow(cardsById, cardId) {
  const card = cardsById.get(cardId);
  if (!card) {
    throw new Error(`Unknown card ID: ${cardId}`);
  }
  return card;
}

function assertUniqueDeck(deckIds, sideLabel, cardsById, deckSize) {
  if (!Array.isArray(deckIds) || deckIds.length !== deckSize) {
    throw new Error(`Deck ${sideLabel} must contain exactly ${deckSize} cards`);
  }
  const seenCards = new Set();
  const seenPlayers = new Set();
  for (const id of deckIds) {
    if (seenCards.has(id)) {
      throw new Error(`Deck ${sideLabel} contains duplicate card ${id}`);
    }
    seenCards.add(id);
    const card = getCardOrThrow(cardsById, id);
    for (const pid of getCardPlayerIds(card)) {
      if (seenPlayers.has(pid)) {
        throw new Error(`Deck ${sideLabel} contains duplicate player ${pid}`);
      }
      seenPlayers.add(pid);
    }
  }
}

function sideConfig(state, side) {
  return {
    ...configForSide(state.config, side),
    chairmanCardIds: [...(state.chairmanCardIds?.[side] || [])],
  };
}

function createRoundPowerUpState() {
  return {
    powerUpsUsed: { A: null, B: null },
    reverseSocial: false,
    emptyVessel: null,
    timeoutUsed: false,
    pendingTimeout: null,
    pendingOneFiveTeam: null,
    intel: { A: {}, B: {} },
  };
}

function prepareNextRound({
  resolvedRoundNumber,
  attemptNumber,
  snakeSchedule,
  handACards,
  handBCards,
  statMeta,
  chemistry,
  usedCategories,
  lastCategory,
  rngState,
  config,
}) {
  const picker = snakeSchedule[resolvedRoundNumber - 1] || "auto";

  if (picker === "auto") {
    const autoDraw = drawAutoCategory(
      handACards,
      handBCards,
      statMeta,
      chemistry,
      usedCategories,
      lastCategory,
      false,
      rngState,
      config
    );
    return {
      phase: "select_cards",
      rngState: autoDraw.rngState,
      currentRound: {
        roundNumber: resolvedRoundNumber,
        attemptNumber,
        picker: "auto",
        categoryOptions: [],
        crossBucketFallback: false,
        category: autoDraw.category,
        isAutoDraw: true,
        isTiebreaker: false,
        guaranteedWinnerMode: false,
        strictGuaranteed: autoDraw.strictGuaranteed,
        picks: { A: null, B: null },
        ...createRoundPowerUpState(),
      },
    };
  }

  const opts = drawCrossBucketOptions(
    handACards,
    handBCards,
    statMeta,
    chemistry,
    usedCategories,
    lastCategory,
    rngState,
    config
  );
  return {
    phase: "choose_category",
    rngState: opts.rngState,
    currentRound: {
      roundNumber: resolvedRoundNumber,
      attemptNumber,
      picker,
      categoryOptions: opts.options,
      crossBucketFallback: opts.crossBucketFallback,
      category: null,
      isAutoDraw: false,
      isTiebreaker: false,
      guaranteedWinnerMode: false,
      strictGuaranteed: false,
      picks: { A: null, B: null },
      ...createRoundPowerUpState(),
    },
  };
}

/**
 * Create a new Head-to-Head match state from two drafted/selected decks.
 */
export function createMatch({
  mode = "blind_draft",
  deckSize = 5,
  pool = "Mixed",
  deckA,
  deckB,
  benchA = [],
  maxTacticalSubsA = 0,
  lockedHandCardIdsA = [],
  skipArrange = false,
  skipPowerUpDraft = skipArrange,
  cardsData,
  chemistry,
  seed,
  config: rawConfig,
  powerUps,
}) {
  if (deckSize !== 5 && deckSize !== 7) {
    throw new Error(`deckSize must be 5 or 7, got ${deckSize}`);
  }
  const config = mergeConfig(rawConfig);
  const { cardsById, statMeta } = indexCards(cardsData);
  assertUniqueDeck(deckA, "A", cardsById, deckSize);
  assertUniqueDeck(deckB, "B", cardsById, deckSize);

  const normalizedBenchA = Array.isArray(benchA) ? [...benchA] : [];
  if (normalizedBenchA.length > 0) {
    const deckAPlayers = new Set(
      deckA.flatMap((id) => getCardPlayerIds(getCardOrThrow(cardsById, id)))
    );
    const benchSeenCards = new Set();
    const benchSeenPlayers = new Set();
    for (const bid of normalizedBenchA) {
      if (benchSeenCards.has(bid) || deckA.includes(bid)) {
        throw new Error(`Duplicate card ${bid} across deckA and benchA`);
      }
      benchSeenCards.add(bid);
      const bCard = getCardOrThrow(cardsById, bid);
      for (const pid of getCardPlayerIds(bCard)) {
        if (deckAPlayers.has(pid) || benchSeenPlayers.has(pid)) {
          throw new Error(`Duplicate player ${pid} across deckA and benchA`);
        }
        benchSeenPlayers.add(pid);
      }
    }
  }

  const snakeSchedule = [...SNAKE_SCHEDULES[deckSize]];
  const handACards = deckA.map((id) => getCardOrThrow(cardsById, id));
  const handBCards = deckB.map((id) => getCardOrThrow(cardsById, id));
  const initialRng = normalizeSeed(seed);
  // Derive power-up offer dealing seed so existing seeded round RNG stays backwards-compatible
  let initialPowerUps;
  let powerUpOffers = { A: [], B: [] };
  let powerUpPicks = { A: null, B: null };
  let powerUpDraftPending = false;
  const targetLoadoutSize = Math.max(0, Math.floor(Number(config.powerUps?.loadoutSize ?? 1)));
  const offerSize = Math.max(targetLoadoutSize, Math.floor(Number(config.powerUps?.offerSize ?? 2)));

  if (powerUps && typeof powerUps === "object") {
    initialPowerUps = {
      A: Array.isArray(powerUps.A) ? [...powerUps.A] : [],
      B: Array.isArray(powerUps.B) ? [...powerUps.B] : [],
    };
    powerUpPicks = {
      A: initialPowerUps.A[0] || null,
      B: initialPowerUps.B[0] || null,
    };
    powerUpDraftPending = false;
  } else if (config.powerUps?.enabled && targetLoadoutSize > 0) {
    const dealSeed = (initialRng ^ 0x9e3779b9) >>> 0;
    const dealtOffers = dealPowerUpOffers({
      offerSize,
      rngState: dealSeed,
    });
    powerUpOffers = dealtOffers.offers;
    if (skipPowerUpDraft) {
      initialPowerUps = {
        A: powerUpOffers.A.slice(0, targetLoadoutSize),
        B: powerUpOffers.B.slice(0, targetLoadoutSize),
      };
      powerUpPicks = {
        A: initialPowerUps.A[0] || null,
        B: initialPowerUps.B[0] || null,
      };
      powerUpDraftPending = false;
    } else {
      initialPowerUps = { A: [], B: [] };
      powerUpPicks = { A: null, B: null };
      powerUpDraftPending = true;
    }
  } else {
    initialPowerUps = { A: [], B: [] };
  }

  const roundSetup = powerUpDraftPending
    ? { phase: "choose_powerup", rngState: initialRng, currentRound: null }
    : !skipArrange
      ? { phase: "arrange_deck", rngState: initialRng, currentRound: null }
      : prepareNextRound({
          resolvedRoundNumber: 1,
          attemptNumber: 1,
          snakeSchedule,
          handACards,
          handBCards,
          statMeta,
          chemistry,
          usedCategories: [],
          lastCategory: null,
          rngState: initialRng,
          config,
        });

  return {
    mode,
    deckSize,
    pool,
    targetWins: Math.ceil(deckSize / 2),
    snakeSchedule,
    phase: roundSetup.phase,
    arrangeLocks: { A: Boolean(skipArrange), B: Boolean(skipArrange) },
    winner: null,
    score: { A: 0, B: 0 },
    initialDeckA: [...deckA],
    initialDeckB: [...deckB],
    handA: [...deckA],
    handB: [...deckB],
    benchA: normalizedBenchA,
    maxTacticalSubsA: Number(maxTacticalSubsA) || 0,
    lockedHandCardIdsA: Array.isArray(lockedHandCardIdsA) ? [...lockedHandCardIdsA] : [],
    tacticalSubsUsedA: 0,
    tacticalSubLog: [],
    discardA: [],
    discardB: [],
    resolvedRoundNumber: 1,
    attemptNumber: 1,
    consecutiveDraws: 0,
    totalTies: 0,
    usedCategories: [],
    lastCategory: null,
    history: [],
    powerUps: initialPowerUps,
    powerUpOffers,
    powerUpPicks,
    powerUpDraftPending,
    chairmanCardIds: { A: [], B: [] },
    lostCards: { A: [], B: [] },
    config,
    rngState: roundSetup.rngState,
    currentRound: roundSetup.currentRound,
  };
}

/**
 * Reorder a player's straight-row hand during `"arrange_deck"` before Round 1 is drawn.
 */
export function setDeckOrder(state, player, orderedCardIds) {
  if (state.phase !== "arrange_deck") {
    throw new Error(`Cannot reorder deck in phase "${state.phase}"`);
  }
  if (player !== "A" && player !== "B") {
    throw new Error(`Invalid player "${player}"`);
  }
  if (state.arrangeLocks?.[player]) {
    throw new Error(`Player ${player} has already locked their deck order`);
  }
  const currentHand = player === "A" ? state.handA : state.handB;
  if (!Array.isArray(orderedCardIds) || orderedCardIds.length !== currentHand.length) {
    throw new Error(`Ordered deck must contain all ${currentHand.length} cards`);
  }
  const expectedSet = new Set(currentHand);
  const nextSet = new Set(orderedCardIds);
  if (nextSet.size !== currentHand.length || orderedCardIds.some((id) => !expectedSet.has(id))) {
    throw new Error("Ordered deck must be an exact permutation of the player's hand");
  }

  const nextOrder = [...orderedCardIds];
  if (player === "A") {
    return {
      ...state,
      initialDeckA: nextOrder,
      handA: nextOrder,
    };
  }
  return {
    ...state,
    initialDeckB: nextOrder,
    handB: nextOrder,
  };
}

/**
 * Lock a player's deck order in `"arrange_deck"`. Once both A and B lock,
 * Round 1's category options (or auto-category) are drawn and battle begins.
 */
export function lockDeckOrder(state, player, cardsData, chemistry) {
  if (state.phase !== "arrange_deck") {
    throw new Error(`Cannot lock deck order in phase "${state.phase}"`);
  }
  if (player !== "A" && player !== "B") {
    throw new Error(`Invalid player "${player}"`);
  }
  const nextLocks = {
    ...(state.arrangeLocks || { A: false, B: false }),
    [player]: true,
  };

  if (!nextLocks.A || !nextLocks.B) {
    return {
      ...state,
      arrangeLocks: nextLocks,
    };
  }

  if (state.powerUpDraftPending && (!state.powerUpPicks?.A || !state.powerUpPicks?.B)) {
    return {
      ...state,
      arrangeLocks: nextLocks,
      phase: "choose_powerup",
      currentRound: null,
    };
  }

  const { cardsById, statMeta } = indexCards(cardsData);
  const handACards = state.handA.map((id) => getCardOrThrow(cardsById, id));
  const handBCards = state.handB.map((id) => getCardOrThrow(cardsById, id));
  const roundSetup = prepareNextRound({
    resolvedRoundNumber: state.resolvedRoundNumber,
    attemptNumber: state.attemptNumber,
    snakeSchedule: state.snakeSchedule,
    handACards,
    handBCards,
    statMeta,
    chemistry,
    usedCategories: state.usedCategories,
    lastCategory: state.lastCategory,
    rngState: state.rngState,
    config: state.config,
  });

  return {
    ...state,
    arrangeLocks: nextLocks,
    phase: roundSetup.phase,
    rngState: roundSetup.rngState,
    currentRound: roundSetup.currentRound,
  };
}

/**
 * Choose 1 of the offered pre-game power-ups during `"choose_powerup"`.
 * Once both A and B pick, Round 1's category options (or auto-category) are drawn and battle begins.
 */
export function choosePowerUp(state, player, powerUpId, cardsData, chemistry) {
  if (state.phase !== "choose_powerup") {
    throw new Error(`Cannot choose power-up in phase "${state.phase}"`);
  }
  if (player !== "A" && player !== "B") {
    throw new Error(`Invalid player "${player}"`);
  }
  if (state.powerUpPicks?.[player]) {
    throw new Error(`Player ${player} has already chosen a power-up`);
  }
  const offers = state.powerUpOffers?.[player] || [];
  if (!offers.includes(powerUpId)) {
    throw new Error(`Power-up "${powerUpId}" was not offered to Player ${player}`);
  }

  const nextPicks = {
    ...(state.powerUpPicks || { A: null, B: null }),
    [player]: powerUpId,
  };
  const nextPowerUps = {
    ...(state.powerUps || { A: [], B: [] }),
    [player]: [powerUpId],
  };

  if (!nextPicks.A || !nextPicks.B) {
    return {
      ...state,
      powerUpPicks: nextPicks,
      powerUps: nextPowerUps,
    };
  }

  if (!state.arrangeLocks?.A || !state.arrangeLocks?.B) {
    return {
      ...state,
      powerUpPicks: nextPicks,
      powerUps: nextPowerUps,
      powerUpDraftPending: false,
      phase: "arrange_deck",
      currentRound: null,
    };
  }

  const { cardsById, statMeta } = indexCards(cardsData);
  const handACards = state.handA.map((id) => getCardOrThrow(cardsById, id));
  const handBCards = state.handB.map((id) => getCardOrThrow(cardsById, id));
  const roundSetup = prepareNextRound({
    resolvedRoundNumber: state.resolvedRoundNumber,
    attemptNumber: state.attemptNumber,
    snakeSchedule: state.snakeSchedule,
    handACards,
    handBCards,
    statMeta,
    chemistry,
    usedCategories: state.usedCategories,
    lastCategory: state.lastCategory,
    rngState: state.rngState,
    config: state.config,
  });

  return {
    ...state,
    powerUpPicks: nextPicks,
    powerUps: nextPowerUps,
    powerUpDraftPending: false,
    phase: roundSetup.phase,
    rngState: roundSetup.rngState,
    currentRound: roundSetup.currentRound,
  };
}

/**
 * Lock in one of the 2 offered categories during `"choose_category"`.
 */
export function chooseCategory(state, player, statKey) {
  if (state.phase !== "choose_category" || !state.currentRound) {
    throw new Error(`Cannot choose category in phase "${state.phase}"`);
  }
  if (state.currentRound.pendingTimeout) {
    throw new Error("Resolve pending Timeout category first");
  }
  if (state.currentRound.pendingOneFiveTeam) {
    throw new Error("Resolve pending 1.5s Team pick first");
  }
  if (player !== state.currentRound.picker) {
    throw new Error(
      `It is Player ${state.currentRound.picker}'s turn to pick category, not Player ${player}`
    );
  }
  if (!state.currentRound.categoryOptions.includes(statKey)) {
    throw new Error(`Category "${statKey}" was not offered in this round`);
  }

  return {
    ...state,
    phase: "select_cards",
    currentRound: {
      ...state.currentRound,
      category: statKey,
    },
  };
}

export function getEffectiveBattleStat(card, category, state, config) {
  const raw = card?.stats?.[category];
  if (raw === null || raw === undefined || !Number.isFinite(Number(raw))) {
    return raw;
  }
  let val = Number(raw);
  if (card?.tier === "Hattrick Hero" && category === "gpg") {
    val = 3;
  }
  const roundNum = state?.currentRound?.roundNumber;
  const isDebutActive = card?.tier === "Debut" && roundNum === 1;
  const isIronManActive = card?.tier === "Iron Man" && roundNum === state?.deckSize;
  if (isDebutActive || isIronManActive) {
    if (config?.percentCappedStats?.includes(category)) {
      val = val + (100 - val) / 2;
    } else {
      val = val * 2;
    }
  }
  return val;
}

function computeOneTeamOneDreamRaw(card, handIds, discardIds, category, state, cardsById, cfg) {
  const allDeckIds = [...handIds, ...discardIds];
  const validValues = [];
  for (const id of allDeckIds) {
    if (id === card.id) continue;
    const other = cardsById.get(id);
    if (!other) continue;
    const raw = getEffectiveBattleStat(other, category, state, cfg);
    if (raw === null || raw === undefined || Number.isNaN(Number(raw))) continue;
    validValues.push(Number(raw));
  }
  if (validValues.length === 0) {
    return null;
  }
  const sum = validValues.reduce((acc, v) => acc + v, 0);
  return round2(sum / validValues.length);
}

function resolvePlayedRound(state, picks, cardsById, statMeta, chemistry) {
  const { category } = state.currentRound;
  const meta = statMeta[category];
  if (!meta) {
    throw new Error(`Unknown stat category "${category}"`);
  }

  const handACards = state.handA.map((id) => getCardOrThrow(cardsById, id));
  const handBCards = state.handB.map((id) => getCardOrThrow(cardsById, id));
  const cardA = getCardOrThrow(cardsById, picks.A);
  const cardB = getCardOrThrow(cardsById, picks.B);
  const cfgA = sideConfig(state, "A");
  const cfgB = sideConfig(state, "B");

  const powerUpsUsed = state.currentRound.powerUpsUsed || { A: null, B: null };
  const usedA = powerUpsUsed.A || null;
  const usedB = powerUpsUsed.B || null;
  const isReverseSocial = Boolean(state.currentRound.reverseSocial);
  const effectiveDirection = getEffectiveDirection(state, category, statMeta);

  // Step 1: Pre-mirror raw stats (base stat, then Double Pit / 1 Team 1 Dream)
  let rawA = getEffectiveBattleStat(cardA, category, state, cfgA);
  let rawB = getEffectiveBattleStat(cardB, category, state, cfgB);

  if (usedA?.id === "double_pit" && usedA.donorCardId) {
    const donorA = getCardOrThrow(cardsById, usedA.donorCardId);
    rawA = getEffectiveBattleStat(donorA, category, state, cfgA);
  } else if (usedA?.id === "one_team_one_dream") {
    rawA = computeOneTeamOneDreamRaw(cardA, state.handA, state.discardA, category, state, cardsById, cfgA);
  }

  if (usedB?.id === "double_pit" && usedB.donorCardId) {
    const donorB = getCardOrThrow(cardsById, usedB.donorCardId);
    rawB = getEffectiveBattleStat(donorB, category, state, cfgB);
  } else if (usedB?.id === "one_team_one_dream") {
    rawB = computeOneTeamOneDreamRaw(cardB, state.handB, state.discardB, category, state, cardsById, cfgB);
  }

  // Step 2: Mirror Blocking copies opponent's pre-mirror raw stat
  const preMirrorRawA = rawA;
  const preMirrorRawB = rawB;
  if (usedA?.id === "mirror_blocking") {
    rawA = preMirrorRawB;
  }
  if (usedB?.id === "mirror_blocking") {
    rawB = preMirrorRawA;
  }

  // Step 3: Hand chemistry (includes Chairman aura) + Vuvuzela (sets opponent chem to 0%)
  const handChemA = evaluateHandChemistry(handACards, chemistry, cfgA);
  const handChemB = evaluateHandChemistry(handBCards, chemistry, cfgB);
  const chemA = handChemA.byCardId[cardA.id] || getCardAdjacencyChemistry(cardA, handACards, chemistry, cfgA);
  const chemB = handChemB.byCardId[cardB.id] || getCardAdjacencyChemistry(cardB, handBCards, chemistry, cfgB);

  const effectiveChemPctA = usedB?.id === "vuvuzela" ? 0 : chemA.pct;
  const effectiveChemPctB = usedA?.id === "vuvuzela" ? 0 : chemB.pct;

  // Step 4: Chemistry boost (toward effective winning direction)
  const scoreObjA = computeBattleScore(rawA, category, statMeta, effectiveChemPctA, cfgA, { effectiveDirection });
  const scoreObjB = computeBattleScore(rawB, category, statMeta, effectiveChemPctB, cfgB, { effectiveDirection });

  // Step 5: VK 50/50 coin flip (deterministic A-then-B RNG advance)
  let nextRng = state.rngState;
  let finalScoreA = scoreObjA.battleScore;
  let finalScoreB = scoreObjB.battleScore;
  let vkResultA = null;
  let vkResultB = null;

  if (usedA?.id === "vk") {
    const flipA = applyVkFlip(finalScoreA, category, effectiveDirection, cfgA, nextRng);
    finalScoreA = flipA.battleScore;
    nextRng = flipA.rngState;
    vkResultA = {
      before: flipA.before,
      after: flipA.battleScore,
      multiplier: flipA.multiplier,
      label: flipA.label,
      favorable: flipA.favorable,
    };
  }
  if (usedB?.id === "vk") {
    const flipB = applyVkFlip(finalScoreB, category, effectiveDirection, cfgB, nextRng);
    finalScoreB = flipB.battleScore;
    nextRng = flipB.rngState;
    vkResultB = {
      before: flipB.before,
      after: flipB.battleScore,
      multiplier: flipB.multiplier,
      label: flipB.label,
      favorable: flipB.favorable,
    };
  }

  // Step 6: Compare (Reverse Social makes null win against numeric values)
  let winner = compareBattleScores(finalScoreA, finalScoreB, effectiveDirection, {
    nullWins: isReverseSocial,
  });
  let antiStallTiebreakStat = null;

  // Guarantees the 2-draw anti-stall rule terminates even if a pair ties on primary stat
  if (winner === "tie" && state.currentRound.guaranteedWinnerMode) {
    for (const secStat of SECONDARY_TIEBREAK_STATS) {
      if (!statMeta[secStat]) continue;
      const bA = computeBattleScore(getEffectiveBattleStat(cardA, secStat, state, cfgA), secStat, statMeta, effectiveChemPctA, cfgA);
      const bB = computeBattleScore(getEffectiveBattleStat(cardB, secStat, state, cfgB), secStat, statMeta, effectiveChemPctB, cfgB);
      const res = compareBattleScores(bA.battleScore, bB.battleScore, statMeta[secStat].direction);
      if (res !== "tie") {
        winner = res;
        antiStallTiebreakStat = secStat;
        break;
      }
    }
    if (winner === "tie") {
      winner = cardA.id <= cardB.id ? "A" : "B";
      antiStallTiebreakStat = "cardId";
    }
  }

  const isTie = winner === "tie";
  const nextScore = {
    A: state.score.A + (winner === "A" ? 1 : 0),
    B: state.score.B + (winner === "B" ? 1 : 0),
  };

  const roundRecord = {
    roundNumber: state.currentRound.roundNumber,
    attemptNumber: state.currentRound.attemptNumber,
    picker: state.currentRound.picker,
    categoryOptions: [...state.currentRound.categoryOptions],
    category,
    categoryLabel: meta.label,
    bucket: meta.bucket,
    direction: meta.direction,
    effectiveDirection,
    reverseSocial: isReverseSocial,
    emptyVessel: state.currentRound.emptyVessel ? { ...state.currentRound.emptyVessel } : null,
    powerUpsUsed: {
      A: usedA ? { ...usedA } : null,
      B: usedB ? { ...usedB } : null,
    },
    vkResults: { A: vkResultA, B: vkResultB },
    isAutoDraw: state.currentRound.isAutoDraw,
    isTiebreaker: state.currentRound.isTiebreaker,
    guaranteedWinnerMode: state.currentRound.guaranteedWinnerMode,
    antiStallTiebreakStat,
    cardsReturned: isTie,
    winner,
    scoreAfter: nextScore,
    A: {
      cardId: cardA.id,
      playerId: cardA.playerId,
      name: cardA.name,
      tier: cardA.tier,
      season: cardA.season,
      team: cardA.team,
      isGK: Boolean(cardA.isGK),
      isCaptainCard: Boolean(cardA.isCaptainCard),
      rawStat: scoreObjA.raw,
      chem: chemA,
      effectiveChemPct: effectiveChemPctA,
      vuvuzelaBlocked: usedB?.id === "vuvuzela",
      battleScore: finalScoreA,
      preVkBattleScore: scoreObjA.battleScore,
      powerUp: usedA ? usedA.id : null,
      vk: vkResultA,
    },
    B: {
      cardId: cardB.id,
      playerId: cardB.playerId,
      name: cardB.name,
      tier: cardB.tier,
      season: cardB.season,
      team: cardB.team,
      isGK: Boolean(cardB.isGK),
      isCaptainCard: Boolean(cardB.isCaptainCard),
      rawStat: scoreObjB.raw,
      chem: chemB,
      effectiveChemPct: effectiveChemPctB,
      vuvuzelaBlocked: usedA?.id === "vuvuzela",
      battleScore: finalScoreB,
      preVkBattleScore: scoreObjB.battleScore,
      powerUp: usedB ? usedB.id : null,
      vk: vkResultB,
    },
  };

  const nextHistory = [...state.history, roundRecord];

  if (isTie) {
    const nextConsecutiveDraws = state.consecutiveDraws + 1;
    const requireGuaranteedWinner = nextConsecutiveDraws >= 2;
    const autoDraw = drawAutoCategory(
      handACards,
      handBCards,
      statMeta,
      chemistry,
      state.usedCategories,
      category,
      requireGuaranteedWinner,
      nextRng,
      state.config
    );

    return {
      ...state,
      phase: "select_cards",
      score: nextScore,
      consecutiveDraws: nextConsecutiveDraws,
      totalTies: state.totalTies + 1,
      attemptNumber: state.attemptNumber + 1,
      lastCategory: category,
      history: nextHistory,
      rngState: autoDraw.rngState,
      currentRound: {
        roundNumber: state.resolvedRoundNumber,
        attemptNumber: state.attemptNumber + 1,
        picker: "auto",
        categoryOptions: [],
        crossBucketFallback: false,
        category: autoDraw.category,
        isAutoDraw: true,
        isTiebreaker: true,
        guaranteedWinnerMode: requireGuaranteedWinner,
        strictGuaranteed: autoDraw.strictGuaranteed,
        picks: { A: null, B: null },
        ...createRoundPowerUpState(),
      },
    };
  }

  // Decisive round: remove exactly 1 copy of each played card (protects duplicate cardIds after Exchange Student)
  const removeOne = (list, targetId) => {
    const idx = list.indexOf(targetId);
    if (idx < 0) return [...list];
    const copy = [...list];
    copy.splice(idx, 1);
    return copy;
  };
  const nextHandAIds = removeOne(state.handA, picks.A);
  const nextHandBIds = removeOne(state.handB, picks.B);
  const nextDiscardA = [...state.discardA, picks.A];
  const nextDiscardB = [...state.discardB, picks.B];
  const nextLostCards = {
    A: winner === "B" ? [...(state.lostCards?.A || []), picks.A] : [...(state.lostCards?.A || [])],
    B: winner === "A" ? [...(state.lostCards?.B || []), picks.B] : [...(state.lostCards?.B || [])],
  };
  const nextChairmanCardIds = {
    A: (state.chairmanCardIds?.A || []).filter((id) => id !== picks.A),
    B: (state.chairmanCardIds?.B || []).filter((id) => id !== picks.B),
  };
  const nextUsedCategories = state.usedCategories.includes(category)
    ? [...state.usedCategories]
    : [...state.usedCategories, category];

  const matchEnded =
    nextScore.A >= state.targetWins ||
    nextScore.B >= state.targetWins ||
    nextHandAIds.length === 0 ||
    nextHandBIds.length === 0;

  if (matchEnded) {
    const matchWinner =
      nextScore.A > nextScore.B ? "A" : nextScore.B > nextScore.A ? "B" : "tie";
    return {
      ...state,
      phase: "finished",
      winner: matchWinner,
      score: nextScore,
      handA: nextHandAIds,
      handB: nextHandBIds,
      discardA: nextDiscardA,
      discardB: nextDiscardB,
      lostCards: nextLostCards,
      chairmanCardIds: nextChairmanCardIds,
      consecutiveDraws: 0,
      usedCategories: nextUsedCategories,
      lastCategory: category,
      history: nextHistory,
      rngState: nextRng,
      currentRound: null,
    };
  }

  const nextResolvedRound = state.resolvedRoundNumber + 1;
  const nextAttempt = state.attemptNumber + 1;
  const nextHandACards = nextHandAIds.map((id) => getCardOrThrow(cardsById, id));
  const nextHandBCards = nextHandBIds.map((id) => getCardOrThrow(cardsById, id));

  const nextSetup = prepareNextRound({
    resolvedRoundNumber: nextResolvedRound,
    attemptNumber: nextAttempt,
    snakeSchedule: state.snakeSchedule,
    handACards: nextHandACards,
    handBCards: nextHandBCards,
    statMeta,
    chemistry,
    usedCategories: nextUsedCategories,
    lastCategory: category,
    rngState: nextRng,
    config: state.config,
  });

  return {
    ...state,
    phase: nextSetup.phase,
    score: nextScore,
    handA: nextHandAIds,
    handB: nextHandBIds,
    discardA: nextDiscardA,
    discardB: nextDiscardB,
    lostCards: nextLostCards,
    chairmanCardIds: nextChairmanCardIds,
    resolvedRoundNumber: nextResolvedRound,
    attemptNumber: nextAttempt,
    consecutiveDraws: 0,
    usedCategories: nextUsedCategories,
    lastCategory: category,
    history: nextHistory,
    rngState: nextSetup.rngState,
    currentRound: nextSetup.currentRound,
  };
}

/**
 * Activate one of the 15 finalised Power-Ups for `player`.
 * Immediately consumes the power-up (consumed even if the round ends in a tie).
 */
export function activatePowerUp(state, player, powerUpId, payload = {}, cardsData, chemistry) {
  const check = canActivatePowerUp(state, player, powerUpId, payload, cardsData);
  if (!check.ok) {
    throw new Error(check.reason || `Cannot activate power-up "${powerUpId}"`);
  }

  const { cardsById, statMeta } = indexCards(cardsData);
  const opp = player === "A" ? "B" : "A";
  const opts = payload && typeof payload === "object" ? payload : {};
  const handKey = player === "A" ? "handA" : "handB";
  const oppHandKey = opp === "A" ? "handA" : "handB";

  let nextHand = [...state[handKey]];
  let nextOppHand = [...state[oppHandKey]];
  let nextLostCards = {
    A: [...(state.lostCards?.A || [])],
    B: [...(state.lostCards?.B || [])],
  };
  let nextChairman = {
    A: [...(state.chairmanCardIds?.A || [])],
    B: [...(state.chairmanCardIds?.B || [])],
  };
  let nextRng = state.rngState;
  const nextPowerUps = {
    A: [...(state.powerUps?.A || [])],
    B: [...(state.powerUps?.B || [])],
  };
  const idxInLoadout = nextPowerUps[player].indexOf(powerUpId);
  nextPowerUps[player].splice(idxInLoadout, 1);

  const nextRound = {
    ...state.currentRound,
    powerUpsUsed: {
      ...(state.currentRound.powerUpsUsed || { A: null, B: null }),
    },
    intel: {
      A: { ...(state.currentRound.intel?.A || {}) },
      B: { ...(state.currentRound.intel?.B || {}) },
    },
  };

  const usedMeta = { id: powerUpId };

  switch (powerUpId) {
    case "bucs_play_app": {
      nextRound.intel[player].bucsPlayApp = true;
      break;
    }
    case "score_sheet": {
      const oppCfg = sideConfig(state, opp);
      const oppCards = nextOppHand.map((id) => getCardOrThrow(cardsById, id));
      const oppChem = evaluateHandChemistry(oppCards, chemistry, oppCfg);
      nextRound.intel[player].scoreSheet = oppCards.map((c, idx) => ({
        cardId: c.id,
        name: c.name,
        tier: c.tier,
        chemTier: oppChem.cards[idx]?.tier ?? 0,
      }));
      break;
    }
    case "vuvuzela": {
      break;
    }
    case "timeout": {
      const scrappedCategory = state.currentRound.category;
      const handACards = state.handA.map((id) => getCardOrThrow(cardsById, id));
      const handBCards = state.handB.map((id) => getCardOrThrow(cardsById, id));
      const fresh = drawCrossBucketOptions(
        handACards,
        handBCards,
        statMeta,
        chemistry,
        [...state.usedCategories, scrappedCategory],
        scrappedCategory,
        nextRng,
        state.config,
        [scrappedCategory]
      );
      nextRng = fresh.rngState;
      nextRound.timeoutUsed = true;
      nextRound.pendingTimeout = {
        player,
        scrappedCategory,
        options: fresh.options,
        crossBucketFallback: fresh.crossBucketFallback,
      };
      usedMeta.scrappedCategory = scrappedCategory;
      usedMeta.options = [...fresh.options];
      break;
    }
    case "vk": {
      break;
    }
    case "bomb_squad": {
      const lostId = opts.lostCardId ?? nextLostCards[player][0];
      const targetId = opts.targetCardId ?? nextHand[0];
      const lostIdx = nextLostCards[player].indexOf(lostId);
      const handIdx = nextHand.indexOf(targetId);
      if (lostIdx < 0) {
        throw new Error(`Lost card ${lostId} not found`);
      }
      if (handIdx < 0) {
        throw new Error(`Target hand card ${targetId} not found`);
      }
      nextHand[handIdx] = lostId;
      nextLostCards[player][lostIdx] = targetId;
      nextChairman[player] = nextChairman[player].filter((id) => id !== targetId);
      usedMeta.lostCardId = lostId;
      usedMeta.targetCardId = targetId;
      usedMeta.slotIndex = handIdx;
      break;
    }
    case "reverse_social": {
      nextRound.reverseSocial = true;
      break;
    }
    case "one_five_team": {
      const targetId = opts.targetCardId ?? nextHand[0];
      const slotIdx = nextHand.indexOf(targetId);
      if (slotIdx < 0) {
        throw new Error(`Target hand card ${targetId} not found`);
      }
      const eligiblePool = getOneFiveEligiblePool(state, player, cardsData);
      if (eligiblePool.length < 1) {
        throw new Error("No eligible replacement cards left in the club pool");
      }
      const offerSize = Math.min(state.config.powerUps?.oneFiveOfferSize ?? 2, eligiblePool.length);
      const shuffled = shuffleArray(eligiblePool, nextRng);
      nextRng = shuffled.rngState;
      const offerCardIds = [];
      const seenOfferPids = new Set();
      for (const c of shuffled.items) {
        if (seenOfferPids.has(c.playerId)) continue;
        seenOfferPids.add(c.playerId);
        offerCardIds.push(c.id);
        if (offerCardIds.length >= offerSize) break;
      }
      nextRound.pendingOneFiveTeam = {
        player,
        targetCardId: targetId,
        targetSlotIndex: slotIdx,
        offerCardIds,
      };
      usedMeta.targetCardId = targetId;
      usedMeta.targetSlotIndex = slotIdx;
      usedMeta.offerCardIds = [...offerCardIds];
      break;
    }
    case "one_team_one_dream": {
      break;
    }
    case "exchange_student": {
      let ownIdx;
      if (Number.isInteger(opts.slotIndex)) ownIdx = opts.slotIndex;
      else if (opts.targetCardId !== undefined) ownIdx = nextHand.indexOf(opts.targetCardId);
      else if (opts.edge === "last") ownIdx = nextHand.length - 1;
      else ownIdx = 0;

      if (ownIdx < 0 || ownIdx >= nextHand.length || ownIdx >= nextOppHand.length) {
        throw new Error("Exchange Student slot is invalid or missing in opponent's hand");
      }
      const oppIdx = ownIdx;
      const ownCardId = nextHand[ownIdx];
      const oppCardId = nextOppHand[oppIdx];
      nextHand[ownIdx] = oppCardId;
      nextOppHand[oppIdx] = ownCardId;
      nextChairman[player] = nextChairman[player].filter((id) => id !== ownCardId);
      nextChairman[opp] = nextChairman[opp].filter((id) => id !== oppCardId);
      usedMeta.ownSlotIndex = ownIdx;
      usedMeta.oppSlotIndex = oppIdx;
      usedMeta.gaveCardId = ownCardId;
      usedMeta.receivedCardId = oppCardId;
      break;
    }
    case "double_pit": {
      const playedCardId = opts.playedCardId ?? null;
      let donorCardId = opts.donorCardId ?? null;
      if (nextHand.length < 2) {
        throw new Error("Double Pit requires at least 2 cards in hand");
      }
      if (playedCardId) {
        const pIdx = nextHand.indexOf(playedCardId);
        if (pIdx < 1) {
          throw new Error("Double Pit requires a card to the left of the played card");
        }
        donorCardId = nextHand[pIdx - 1];
      }
      usedMeta.playedCardId = playedCardId;
      usedMeta.donorCardId = donorCardId;
      break;
    }
    case "mirror_blocking": {
      break;
    }
    case "empty_vessel": {
      const cat = state.currentRound.category;
      const bucket = statMeta[cat]?.bucket || "defence";
      nextRound.emptyVessel = { by: player, bucket };
      usedMeta.bucket = bucket;
      break;
    }
    case "chairman": {
      const targetId = opts.targetCardId ?? nextHand[0];
      if (!nextHand.includes(targetId)) {
        throw new Error(`Card ${targetId} is not in hand`);
      }
      if (!nextChairman[player].includes(targetId)) {
        nextChairman[player].push(targetId);
      }
      usedMeta.targetCardId = targetId;
      break;
    }
    case "game_of_questions": {
      const oppCardId = state.currentRound.picks[opp];
      const oppCard = getCardOrThrow(cardsById, oppCardId);
      const oppHandCards = nextOppHand.map((id) => getCardOrThrow(cardsById, id));
      const oppCfg = sideConfig(state, opp);
      const oppChem = getCardAdjacencyChemistry(oppCard, oppHandCards, chemistry, oppCfg);
      const cat = state.currentRound.category;
      const effectiveDirection = getEffectiveDirection(state, cat, statMeta);
      const oppScore = computeBattleScore(
        getEffectiveBattleStat(oppCard, cat, state, oppCfg),
        cat,
        statMeta,
        oppChem.pct,
        oppCfg,
        { effectiveDirection }
      );
      nextRound.intel[player].gameOfQuestions = {
        battleScore: oppScore.battleScore,
        chemTier: oppChem.tier,
        chemPct: oppChem.pct,
        category: cat,
        effectiveDirection,
      };
      break;
    }
    default:
      throw new Error(`Unhandled power-up "${powerUpId}"`);
  }

  nextRound.powerUpsUsed[player] = usedMeta;

  return {
    ...state,
    [handKey]: nextHand,
    [oppHandKey]: nextOppHand,
    powerUps: nextPowerUps,
    chairmanCardIds: nextChairman,
    lostCards: nextLostCards,
    rngState: nextRng,
    currentRound: nextRound,
  };
}

/**
 * Resolve a pending Timeout power-up by picking one of the fresh cross-bucket options.
 */
export function resolveTimeoutCategory(state, player, statKey) {
  const pending = state.currentRound?.pendingTimeout;
  if (!pending) {
    throw new Error("No pending Timeout to resolve");
  }
  if (pending.player !== player) {
    throw new Error(`Only Player ${pending.player} can resolve the pending Timeout`);
  }
  if (!pending.options.includes(statKey)) {
    throw new Error(`Category "${statKey}" is not in the Timeout replacement options`);
  }

  return {
    ...state,
    phase: "select_cards",
    currentRound: {
      ...state.currentRound,
      category: statKey,
      emptyVessel: null,
      pendingTimeout: null,
      powerUpsUsed: {
        ...(state.currentRound.powerUpsUsed || { A: null, B: null }),
        [player]: {
          ...(state.currentRound.powerUpsUsed?.[player] || { id: "timeout" }),
          chosenCategory: statKey,
        },
      },
    },
  };
}

/**
 * Resolve a pending 1.5s Team blind-draft pick, replacing the target slot in place.
 */
export function resolveOneFiveTeamPick(state, player, chosenCardId, cardsData) {
  const pending = state.currentRound?.pendingOneFiveTeam;
  if (!pending) {
    throw new Error("No pending 1.5s Team pick to resolve");
  }
  if (pending.player !== player) {
    throw new Error(`Only Player ${pending.player} can resolve the pending 1.5s Team pick`);
  }
  if (!pending.offerCardIds.includes(chosenCardId)) {
    throw new Error(`Card ${chosenCardId} is not in the 1.5s Team offer`);
  }
  if (cardsData) {
    const { cardsById } = indexCards(cardsData);
    getCardOrThrow(cardsById, chosenCardId);
  }

  const handKey = player === "A" ? "handA" : "handB";
  const nextHand = [...state[handKey]];
  nextHand[pending.targetSlotIndex] = chosenCardId;
  const nextChairman = {
    A: [...(state.chairmanCardIds?.A || [])],
    B: [...(state.chairmanCardIds?.B || [])],
  };
  nextChairman[player] = nextChairman[player].filter((id) => id !== pending.targetCardId);

  return {
    ...state,
    [handKey]: nextHand,
    chairmanCardIds: nextChairman,
    currentRound: {
      ...state.currentRound,
      pendingOneFiveTeam: null,
      powerUpsUsed: {
        ...(state.currentRound.powerUpsUsed || { A: null, B: null }),
        [player]: {
          ...(state.currentRound.powerUpsUsed?.[player] || { id: "one_five_team" }),
          chosenCardId,
        },
      },
    },
  };
}

/**
 * Lock a player's card for the current round. Resolves immediately once both A and B lock.
 */
export function playCard(state, player, cardId, cardsData, chemistry) {
  if (state.phase !== "select_cards" || !state.currentRound) {
    throw new Error(`Cannot play card in phase "${state.phase}"`);
  }
  if (state.currentRound.pendingTimeout) {
    throw new Error("Resolve pending Timeout category before locking a card");
  }
  if (state.currentRound.pendingOneFiveTeam) {
    throw new Error("Resolve pending 1.5s Team pick before locking a card");
  }
  if (player !== "A" && player !== "B") {
    throw new Error(`Invalid player "${player}"`);
  }
  if (state.currentRound.picks[player] !== null) {
    throw new Error(`Player ${player} has already locked a card for this round`);
  }

  const hand = player === "A" ? state.handA : state.handB;
  if (!hand.includes(cardId)) {
    throw new Error(`Card ${cardId} is not in Player ${player}'s remaining hand`);
  }

  let nextRound = state.currentRound;
  const usedPU = state.currentRound.powerUpsUsed?.[player];
  if (usedPU?.id === "double_pit") {
    if (usedPU.playedCardId && cardId !== usedPU.playedCardId) {
      throw new Error(`Double Pit requires playing locked target card ${usedPU.playedCardId}`);
    }
    const pIdx = hand.indexOf(cardId);
    if (pIdx < 1) {
      throw new Error("Double Pit requires a card to the left of the played card");
    }
    const leftCardId = hand[pIdx - 1];
    if (usedPU.donorCardId && usedPU.donorCardId !== leftCardId) {
      throw new Error("Double Pit donor must be the left adjacent card");
    }
    const donorCardId = leftCardId;
    nextRound = {
      ...nextRound,
      powerUpsUsed: {
        ...nextRound.powerUpsUsed,
        [player]: {
          ...usedPU,
          playedCardId: cardId,
          donorCardId,
        },
      },
    };
  }

  const nextPicks = {
    ...nextRound.picks,
    [player]: cardId,
  };

  if (!nextPicks.A || !nextPicks.B) {
    return {
      ...state,
      currentRound: {
        ...nextRound,
        picks: nextPicks,
      },
    };
  }

  const { cardsById, statMeta } = indexCards(cardsData);
  return resolvePlayedRound(
    { ...state, currentRound: nextRound },
    nextPicks,
    cardsById,
    statMeta,
    chemistry
  );
}

/**
 * Atomic 1-visit WhatsApp async action: pick category and lock card in one call.
 */
export function chooseCategoryAndPlayCard(state, player, statKey, cardId, cardsData, chemistry) {
  const afterCat = chooseCategory(state, player, statKey);
  return playCard(afterCat, player, cardId, cardsData, chemistry);
}

/**
 * Swap an outfield hand card with a bench sub during pre-battle `arrange_deck` (free, GK locked).
 */
export function swapArrangeBenchCard(state, outCardId, inCardId, cardsData) {
  if (state.phase !== "arrange_deck") {
    throw new Error(`Cannot swap bench card in phase "${state.phase}"`);
  }
  if (state.arrangeLocks?.A) {
    throw new Error("Cannot swap bench card after locking deck order");
  }
  if ((state.lockedHandCardIdsA || []).includes(outCardId)) {
    throw new Error("Goalkeeper cannot be subbed out");
  }
  const outIdx = (state.handA || []).indexOf(outCardId);
  if (outIdx < 0) {
    throw new Error(`Card ${outCardId} is not in your starting hand`);
  }
  const inIdx = (state.benchA || []).indexOf(inCardId);
  if (inIdx < 0) {
    throw new Error(`Card ${inCardId} is not on your bench`);
  }
  if (cardsData) {
    const { cardsById } = indexCards(cardsData);
    getCardOrThrow(cardsById, outCardId);
    getCardOrThrow(cardsById, inCardId);
  }

  const nextHandA = [...state.handA];
  nextHandA[outIdx] = inCardId;
  const nextInitialDeckA = (state.initialDeckA || state.handA).map((id) =>
    id === outCardId ? inCardId : id
  );
  const nextBenchA = [...state.benchA];
  nextBenchA[inIdx] = outCardId;

  return {
    ...state,
    initialDeckA: nextInitialDeckA,
    handA: nextHandA,
    benchA: nextBenchA,
  };
}

/**
 * Mid-match tactical sub for Player A after seeing the active round's stat question.
 */
export function applyTacticalSub(state, outCardId, inCardId, cardsData) {
  if (state.phase !== "select_cards" || !state.currentRound) {
    throw new Error("Tactical sub can only be used after the round question is revealed");
  }
  if (state.currentRound.picks?.A !== null) {
    throw new Error("Cannot use tactical sub after locking your card for this round");
  }
  if ((state.tacticalSubsUsedA || 0) >= (state.maxTacticalSubsA || 0)) {
    throw new Error("No mid-match tactical subs remaining");
  }
  if ((state.lockedHandCardIdsA || []).includes(outCardId)) {
    throw new Error("Goalkeeper cannot be subbed out");
  }
  const outIdx = (state.handA || []).indexOf(outCardId);
  if (outIdx < 0) {
    throw new Error(`Card ${outCardId} is not in your remaining hand`);
  }
  const inIdx = (state.benchA || []).indexOf(inCardId);
  if (inIdx < 0) {
    throw new Error(`Card ${inCardId} is not on your bench`);
  }
  if (cardsData) {
    const { cardsById } = indexCards(cardsData);
    getCardOrThrow(cardsById, outCardId);
    getCardOrThrow(cardsById, inCardId);
  }

  const nextHandA = [...state.handA];
  nextHandA[outIdx] = inCardId;
  const nextBenchA = [...state.benchA];
  nextBenchA[inIdx] = outCardId;

  return {
    ...state,
    handA: nextHandA,
    benchA: nextBenchA,
    tacticalSubsUsedA: (state.tacticalSubsUsedA || 0) + 1,
    tacticalSubLog: [
      ...(state.tacticalSubLog || []),
      {
        roundNumber: state.currentRound.roundNumber,
        attemptNumber: state.currentRound.attemptNumber,
        category: state.currentRound.category,
        outCardId,
        inCardId,
      },
    ],
  };
}

/**
 * Build a safe UI view for `viewer` ("A" or "B"), keeping stats/opponent hidden unless revealed.
 */
export function getPublicMatchView(
  state,
  viewer,
  cardsData,
  chemistry,
  { revealOwnStats = false, revealOpponent = false } = {}
) {
  const { cardsById, statMeta } = indexCards(cardsData);
  const viewerIsA = viewer === "A";
  const ownIds = viewerIsA ? state.handA : state.handB;
  const oppIds = viewerIsA ? state.handB : state.handA;

  const ownCards = ownIds.map((id) => getCardOrThrow(cardsById, id));
  const oppCards = oppIds.map((id) => getCardOrThrow(cardsById, id));
  const benchCards = viewerIsA ? (state.benchA || []).map((id) => getCardOrThrow(cardsById, id)) : [];
  const activeCat = state.currentRound?.category || null;
  const showAll = revealOpponent || state.phase === "finished";
  const oppSide = viewerIsA ? "B" : "A";
  const ownCfg = sideConfig(state, viewer);
  const oppCfg = sideConfig(state, oppSide);
  const catHiddenFromViewer = !showAll && isCategoryHiddenFrom(state, viewer);
  const effectiveDirection = activeCat ? getEffectiveDirection(state, activeCat, statMeta) : null;
  const viewerIntel = state.currentRound?.intel?.[viewer] || {};
  const hasBucsPlayApp = Boolean(viewerIntel.bucsPlayApp);

  const ownEval = evaluateHandChemistry(ownCards, chemistry, ownCfg);
  const oppEval = showAll ? evaluateHandChemistry(oppCards, chemistry, oppCfg) : null;

  const formatHand = (handCards, revealStatsFlag, sideCfg, handEval = null, revealActiveRaw = false) =>
    handCards.map((card, idx) => {
      const chem =
        handEval?.cards?.[idx] ||
        getCardAdjacencyChemistry(card, handCards, chemistry, sideCfg);
      const canShowActive = !catHiddenFromViewer && activeCat && (revealStatsFlag || revealActiveRaw);
      const activeBattle = canShowActive
        ? computeBattleScore(getEffectiveBattleStat(card, activeCat, state, sideCfg), activeCat, statMeta, chem.pct, sideCfg, { effectiveDirection })
        : null;

      return {
        ...sanitizeCard(card, { revealStats: revealStatsFlag }),
        handIndex: idx,
        chemistry: chem,
        chemistryOverview: chem,
        activeChemistry: activeCat ? chem : null,
        activeBattle,
        revealedActiveRaw: canShowActive ? getEffectiveBattleStat(card, activeCat, state, sideCfg) : null,
      };
    });

  const maxSubs = state.maxTacticalSubsA || 0;
  const subsUsed = state.tacticalSubsUsedA || 0;
  const lockedSetA = new Set(state.lockedHandCardIdsA || []);
  const hasMovableCardA = (state.handA || []).some((id) => !lockedSetA.has(id));
  const canTacticalSub =
    viewerIsA &&
    state.phase === "select_cards" &&
    state.currentRound?.picks?.A === null &&
    subsUsed < maxSubs &&
    benchCards.length > 0 &&
    hasMovableCardA;
  const canArrangeBenchSwap =
    viewerIsA &&
    state.phase === "arrange_deck" &&
    !state.arrangeLocks?.A &&
    benchCards.length > 0 &&
    hasMovableCardA;

  const ownPowerUps = [...(state.powerUps?.[viewer] || [])];
  const oppPowerUpCount = (state.powerUps?.[oppSide] || []).length;
  const pendingTimeoutPublic = state.currentRound?.pendingTimeout
    ? state.currentRound.pendingTimeout.player === viewer || showAll
      ? { ...state.currentRound.pendingTimeout, options: [...state.currentRound.pendingTimeout.options] }
      : { player: state.currentRound.pendingTimeout.player, waiting: true }
    : null;
  const pendingOneFivePublic = state.currentRound?.pendingOneFiveTeam
    ? state.currentRound.pendingOneFiveTeam.player === viewer || showAll
      ? {
          ...state.currentRound.pendingOneFiveTeam,
          offerCardIds: [...state.currentRound.pendingOneFiveTeam.offerCardIds],
        }
      : { player: state.currentRound.pendingOneFiveTeam.player, waiting: true }
    : null;

  return {
    mode: state.mode,
    deckSize: state.deckSize,
    pool: state.pool,
    targetWins: state.targetWins,
    snakeSchedule: state.snakeSchedule,
    phase: state.phase,
    arrangeLocks: state.arrangeLocks ? { ...state.arrangeLocks } : { A: true, B: true },
    winner: state.winner,
    score: { ...state.score },
    resolvedRoundNumber: state.resolvedRoundNumber,
    attemptNumber: state.attemptNumber,
    consecutiveDraws: state.consecutiveDraws,
    totalTies: state.totalTies,
    ownPowerUps,
    ownPowerUpOffers: [...(state.powerUpOffers?.[viewer] || [])],
    ownPowerUpPick: state.powerUpPicks?.[viewer] || null,
    opponentPowerUpPicked: Boolean(state.powerUpPicks?.[oppSide]),
    opponentPowerUpOffers: showAll ? [...(state.powerUpOffers?.[oppSide] || [])] : null,
    opponentPowerUpCount: oppPowerUpCount,
    opponentPowerUps: showAll ? [...(state.powerUps?.[oppSide] || [])] : null,
    chairmanCardIds: {
      A: [...(state.chairmanCardIds?.A || [])],
      B: [...(state.chairmanCardIds?.B || [])],
    },
    lostCards: {
      [viewer]: [...(state.lostCards?.[viewer] || [])],
      ...(showAll ? { [oppSide]: [...(state.lostCards?.[oppSide] || [])] } : {}),
    },
    currentRound: state.currentRound
      ? {
          ...state.currentRound,
          category: catHiddenFromViewer ? null : state.currentRound.category,
          categoryHidden: catHiddenFromViewer,
          categoryBucket: catHiddenFromViewer
            ? state.currentRound.emptyVessel?.bucket || null
            : activeCat
              ? statMeta[activeCat]?.bucket || null
              : null,
          effectiveDirection: catHiddenFromViewer ? null : effectiveDirection,
          reverseSocial: Boolean(state.currentRound.reverseSocial),
          emptyVessel: state.currentRound.emptyVessel ? { ...state.currentRound.emptyVessel } : null,
          timeoutUsed: Boolean(state.currentRound.timeoutUsed),
          pendingTimeout: pendingTimeoutPublic,
          pendingOneFiveTeam: pendingOneFivePublic,
          powerUpsUsed: {
            A: state.currentRound.powerUpsUsed?.A ? { id: state.currentRound.powerUpsUsed.A.id } : null,
            B: state.currentRound.powerUpsUsed?.B ? { id: state.currentRound.powerUpsUsed.B.id } : null,
          },
          intel: {
            bucsPlayApp: hasBucsPlayApp,
            scoreSheet: viewerIntel.scoreSheet ? viewerIntel.scoreSheet.map((item) => ({ ...item })) : null,
            gameOfQuestions: viewerIntel.gameOfQuestions
              ? {
                  battleScore: viewerIntel.gameOfQuestions.battleScore,
                  chemTier: viewerIntel.gameOfQuestions.chemTier,
                  chemPct: viewerIntel.gameOfQuestions.chemPct,
                  category: viewerIntel.gameOfQuestions.category,
                  effectiveDirection: viewerIntel.gameOfQuestions.effectiveDirection,
                }
              : null,
          },
          picks: {
            A: state.currentRound.picks.A ? (viewerIsA || showAll ? state.currentRound.picks.A : "LOCKED") : null,
            B: state.currentRound.picks.B ? (!viewerIsA || showAll ? state.currentRound.picks.B : "LOCKED") : null,
          },
        }
      : null,
    ownHand: formatHand(ownCards, revealOwnStats || state.phase === "finished", ownCfg, ownEval, hasBucsPlayApp),
    ownHandEdges: ownEval.edges,
    ownHandChemistrySummary: {
      totalTier: ownEval.totalTier,
      maxPossibleTier: ownCards.length * 3,
      totalRawPts: ownEval.totalRawPts,
      avgTier: ownEval.avgTier,
    },
    benchA: viewerIsA ? formatHand(benchCards, revealOwnStats || state.phase === "finished", ownCfg) : [],
    maxTacticalSubsA: maxSubs,
    lockedHandCardIdsA: viewerIsA ? [...(state.lockedHandCardIdsA || [])] : [],
    tacticalSubsUsedA: subsUsed,
    tacticalSubsRemainingA: Math.max(0, maxSubs - subsUsed),
    canTacticalSub,
    canArrangeBenchSwap,
    tacticalSubLog: viewerIsA ? [...(state.tacticalSubLog || [])] : [],
    opponentHandCount: oppCards.length,
    opponentHand: showAll ? formatHand(oppCards, true, oppCfg, oppEval) : null,
    opponentHandEdges: showAll && oppEval ? oppEval.edges : null,
    history: state.history,
  };
}

/**
 * Return eligible Deck Spin Career cards for a finished Blind Draft match.
 * Always maps each drafted player to their `Career` card (fallback to drafted card if missing).
 */
export function getDeckSpinCandidates(state, player, cardsData) {
  if (state.mode !== "blind_draft" || state.phase !== "finished") {
    return [];
  }
  const { cards, cardsById } = indexCards(cardsData);
  const deckIds = player === "A" ? state.initialDeckA : state.initialDeckB;
  return deckIds.map((id) => {
    const drafted = getCardOrThrow(cardsById, id);
    if (drafted.tier === "Career") return drafted;
    const pids = getCardPlayerIds(drafted);
    const targetPid = pids.length > 1
      ? pids[nextInt(state.rngState ?? 1, pids.length).value]
      : drafted.playerId;
    const careerCard = cards.find(
      (c) => c.playerId === targetPid && c.tier === "Career"
    );
    return careerCard || drafted;
  });
}

/**
 * Spin and claim 1 random Career card from the player's finished Blind Draft deck.
 */
export function spinDeckReward(state, player, cardsData, rngState) {
  const candidates = getDeckSpinCandidates(state, player, cardsData);
  if (candidates.length === 0) {
    throw new Error("Deck Spin is only available after a finished Blind Draft match");
  }
  const nextPick = nextInt(rngState ?? state.rngState, candidates.length);
  const winningIndex = nextPick.value;
  return {
    rewardCard: candidates[winningIndex],
    candidates,
    winningIndex,
    costKeys: 5,
    rngState: nextPick.rngState,
  };
}

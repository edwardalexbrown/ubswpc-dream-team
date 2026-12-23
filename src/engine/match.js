/**
 * Pure Head-to-Head match engine (5 or 7 cards, Snake 1-of-2 categories,
 * question-before-card async turn flow, dynamic chemistry, tiebreakers, and Deck Spin).
 */

import { SNAKE_SCHEDULES, mergeConfig, configForSide } from "./config.js";
import { normalizeSeed, nextInt, pickRandom } from "./rng.js";
import {
  evaluateHandChemistry,
  getCardAdjacencyChemistry,
  computeBattleScore,
  compareBattleScores,
} from "./chemistry.js";
import { drawCrossBucketOptions, drawAutoCategory } from "./categories.js";
import { sanitizeCard } from "./draft.js";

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
    if (seenPlayers.has(card.playerId)) {
      throw new Error(`Deck ${sideLabel} contains duplicate player ${card.playerId}`);
    }
    seenPlayers.add(card.playerId);
  }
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
    const deckAPlayers = new Set(deckA.map((id) => getCardOrThrow(cardsById, id).playerId));
    const benchSeenCards = new Set();
    const benchSeenPlayers = new Set();
    for (const bid of normalizedBenchA) {
      if (benchSeenCards.has(bid) || deckA.includes(bid)) {
        throw new Error(`Duplicate card ${bid} across deckA and benchA`);
      }
      benchSeenCards.add(bid);
      const bCard = getCardOrThrow(cardsById, bid);
      if (deckAPlayers.has(bCard.playerId) || benchSeenPlayers.has(bCard.playerId)) {
        throw new Error(`Duplicate player ${bCard.playerId} across deckA and benchA`);
      }
      benchSeenPlayers.add(bCard.playerId);
    }
  }

  const snakeSchedule = [...SNAKE_SCHEDULES[deckSize]];
  const handACards = deckA.map((id) => getCardOrThrow(cardsById, id));
  const handBCards = deckB.map((id) => getCardOrThrow(cardsById, id));
  const initialRng = normalizeSeed(seed);

  const roundSetup = skipArrange
    ? prepareNextRound({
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
      })
    : { phase: "arrange_deck", rngState: initialRng, currentRound: null };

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
    powerUps: powerUps || { A: [], B: [] },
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
 * Lock in one of the 2 offered categories during `"choose_category"`.
 */
export function chooseCategory(state, player, statKey) {
  if (state.phase !== "choose_category" || !state.currentRound) {
    throw new Error(`Cannot choose category in phase "${state.phase}"`);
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

function getEffectiveBattleStat(card, category, state, config) {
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
  const cfgA = configForSide(state.config, "A");
  const cfgB = configForSide(state.config, "B");

  const handChemA = evaluateHandChemistry(handACards, chemistry, cfgA);
  const handChemB = evaluateHandChemistry(handBCards, chemistry, cfgB);
  const chemA = handChemA.byCardId[cardA.id] || getCardAdjacencyChemistry(cardA, handACards, chemistry, cfgA);
  const chemB = handChemB.byCardId[cardB.id] || getCardAdjacencyChemistry(cardB, handBCards, chemistry, cfgB);

  const scoreObjA = computeBattleScore(getEffectiveBattleStat(cardA, category, state, cfgA), category, statMeta, chemA.pct, cfgA);
  const scoreObjB = computeBattleScore(getEffectiveBattleStat(cardB, category, state, cfgB), category, statMeta, chemB.pct, cfgB);

  let winner = compareBattleScores(scoreObjA.battleScore, scoreObjB.battleScore, meta.direction);
  let antiStallTiebreakStat = null;

  // Guarantees the 2-draw anti-stall rule terminates even if a pair ties on primary stat
  if (winner === "tie" && state.currentRound.guaranteedWinnerMode) {
    for (const secStat of SECONDARY_TIEBREAK_STATS) {
      if (!statMeta[secStat]) continue;
      const bA = computeBattleScore(getEffectiveBattleStat(cardA, secStat, state, cfgA), secStat, statMeta, chemA.pct, cfgA);
      const bB = computeBattleScore(getEffectiveBattleStat(cardB, secStat, state, cfgB), secStat, statMeta, chemB.pct, cfgB);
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
      battleScore: scoreObjA.battleScore,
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
      battleScore: scoreObjB.battleScore,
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
      state.rngState,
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
      },
    };
  }

  // Decisive round: remove played cards from remaining hands
  const nextHandAIds = state.handA.filter((id) => id !== picks.A);
  const nextHandBIds = state.handB.filter((id) => id !== picks.B);
  const nextDiscardA = [...state.discardA, picks.A];
  const nextDiscardB = [...state.discardB, picks.B];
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
      consecutiveDraws: 0,
      usedCategories: nextUsedCategories,
      lastCategory: category,
      history: nextHistory,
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
    rngState: state.rngState,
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
 * Lock a player's card for the current round. Resolves immediately once both A and B lock.
 */
export function playCard(state, player, cardId, cardsData, chemistry) {
  if (state.phase !== "select_cards" || !state.currentRound) {
    throw new Error(`Cannot play card in phase "${state.phase}"`);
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

  const nextPicks = {
    ...state.currentRound.picks,
    [player]: cardId,
  };

  if (!nextPicks.A || !nextPicks.B) {
    return {
      ...state,
      currentRound: {
        ...state.currentRound,
        picks: nextPicks,
      },
    };
  }

  const { cardsById, statMeta } = indexCards(cardsData);
  return resolvePlayedRound(state, nextPicks, cardsById, statMeta, chemistry);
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
  const ownCfg = configForSide(state.config, viewer);
  const oppCfg = configForSide(state.config, viewerIsA ? "B" : "A");

  const ownEval = evaluateHandChemistry(ownCards, chemistry, ownCfg);
  const oppEval = showAll ? evaluateHandChemistry(oppCards, chemistry, oppCfg) : null;

  const formatHand = (handCards, revealStatsFlag, sideCfg, handEval = null) =>
    handCards.map((card, idx) => {
      const chem =
        handEval?.cards?.[idx] ||
        getCardAdjacencyChemistry(card, handCards, chemistry, sideCfg);
      const activeBattle =
        revealStatsFlag && activeCat
          ? computeBattleScore(getEffectiveBattleStat(card, activeCat, state, sideCfg), activeCat, statMeta, chem.pct, sideCfg)
          : null;

      return {
        ...sanitizeCard(card, { revealStats: revealStatsFlag }),
        handIndex: idx,
        chemistry: chem,
        chemistryOverview: chem,
        activeChemistry: activeCat ? chem : null,
        activeBattle,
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
    currentRound: state.currentRound
      ? {
          ...state.currentRound,
          picks: {
            A: state.currentRound.picks.A ? (viewerIsA || showAll ? state.currentRound.picks.A : "LOCKED") : null,
            B: state.currentRound.picks.B ? (!viewerIsA || showAll ? state.currentRound.picks.B : "LOCKED") : null,
          },
        }
      : null,
    ownHand: formatHand(ownCards, revealOwnStats || state.phase === "finished", ownCfg, ownEval),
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
    const careerCard = cards.find(
      (c) => c.playerId === drafted.playerId && c.tier === "Career"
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

/**
 * Campaign A: Monthly Calendar Campaign (6-game Bo7 sudden-death roguelike).
 * Pure JS with zero DOM or network dependencies.
 */

import { mergeConfig } from "./config.js";
import { normalizeSeed, pickRandom } from "./rng.js";
import { getPairKey } from "./chemistry.js";
import { createBlindDraftState, pickDraftCandidate } from "./draft.js";
import {
  indexCards,
  createMatch,
  setDeckOrder,
  lockDeckOrder,
  choosePowerUp,
  swapArrangeBenchCard,
  chooseCategory,
  playCard,
  applyTacticalSub,
  activatePowerUp,
  resolveTimeoutCategory,
  resolveOneFiveTeamPick,
} from "./match.js";
import { stepAiTurn } from "./ai.js";
import {
  buildHistoricLadder,
  buildPlayerTeamTierMap,
  computeSquadForecast,
  compareSquadForecasts,
  drawRandomPoolCards,
  selectEditionForMatch,
} from "./campaignData.js";

function filterDraftPoolByTier(cards, tierFilter = "all") {
  if (tierFilter === "career_only") {
    return cards.filter((c) => c.tier === "Career");
  }
  if (tierFilter === "no_elite") {
    return cards.filter((c) => c.tier === "Career" || c.tier === "Prime");
  }
  return cards;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const POOL_TRAINING_DAYS = Object.freeze({
  Open: Object.freeze(["Mon", "Fri", "Sun"]),
  Female: Object.freeze(["Mon", "Tue", "Fri"]),
  Mixed: Object.freeze(["Mon", "Tue", "Fri", "Sun"]),
});

// Progression sequence:
// Draft (Day 1) -> M1 (Day 3) -> M2 (Day 6) -> Shop1 (Day 8) -> M3 (Day 10) -> M4 (Day 13)
// -> Shop2 (Day 15) -> M5 (Day 17) -> Wed Social (Day 24, shown on calendar & triggered in M6 pre-battle) -> M6 Final (Day 27)
const CAMPAIGN_A_NODES = Object.freeze([
  { id: "match_1", day: 3, type: "match", matchIndex: 0, label: "Match 1 (Wed)" },
  { id: "match_2", day: 6, type: "match", matchIndex: 1, label: "Match 2 (Sat)" },
  { id: "training_1", day: 8, type: "training", shopNumber: 1, label: "Training Shop #1 (Mon)" },
  { id: "match_3", day: 10, type: "match", matchIndex: 2, label: "Match 3 (Wed)" },
  { id: "match_4", day: 13, type: "match", matchIndex: 3, label: "Match 4 (Sat)" },
  { id: "training_2", day: 15, type: "training", shopNumber: 2, label: "Training Shop #2 (Mon)" },
  { id: "match_5", day: 17, type: "match", matchIndex: 4, label: "Match 5 (Wed)" },
  { id: "match_6", day: 27, type: "match", matchIndex: 5, label: "Match 6 Final (Sat)" },
]);

/**
 * Build the 28-day (4-week) Monthly Calendar for a given gender pool.
 */
export function buildCampaignACalendar(pool = "Mixed") {
  const trainingWeekdays = POOL_TRAINING_DAYS[pool] || POOL_TRAINING_DAYS.Mixed;
  const nodeByDay = new Map(CAMPAIGN_A_NODES.map((n) => [n.day, n]));
  const days = [];

  for (let day = 1; day <= 28; day += 1) {
    const weekday = WEEKDAYS[(day - 1) % 7];
    const week = Math.ceil(day / 7);
    const node = nodeByDay.get(day) || null;
    const isTrainingWeekday = trainingWeekdays.includes(weekday);

    let eventType = "rest";
    let label = isTrainingWeekday ? "Training Day" : "Rest";
    if (day === 1) {
      eventType = "draft";
      label = "Draft Day (7+1)";
    } else if (day === 24) {
      eventType = "social";
      label = "Wednesday Social";
    } else if (node) {
      eventType = node.type;
      label = node.label;
    }

    days.push({
      day,
      week,
      weekday,
      eventType,
      isTrainingWeekday,
      nodeId: node?.id || null,
      matchIndex: node?.matchIndex ?? null,
      label,
    });
  }

  return {
    pool,
    trainingWeekdays: [...trainingWeekdays],
    nodes: CAMPAIGN_A_NODES,
    days,
  };
}

function getAllSquadCardIds(run) {
  return [...(run.starterIds || []), ...(run.benchIds || [])];
}

function getAllSquadPlayerIds(run, cardsById) {
  return getAllSquadCardIds(run)
    .map((id) => cardsById.get(id)?.playerId)
    .filter(Boolean);
}

function getGkCardId(run) {
  return run?.gkCardId || run?.starterIds?.[0] || null;
}

function findPrimeCardForPlayer(playerId, cards) {
  if (!playerId || !Array.isArray(cards)) return null;
  return cards.find((c) => c.playerId === playerId && c.tier === "Prime") || null;
}

function buildPostWinSpinState(fixture, starterIds, benchIds, cardsData) {
  const { cards, cardsById } = indexCards(cardsData);
  const byPlayer = new Map();
  for (const c of cards) {
    if (!byPlayer.has(c.playerId)) byPlayer.set(c.playerId, []);
    byPlayer.get(c.playerId).push(c);
  }
  const squadPlayerSet = new Set(
    [...(starterIds || []), ...(benchIds || [])]
      .map((id) => cardsById.get(id)?.playerId)
      .filter(Boolean)
  );
  const rawRosterPids =
    Array.isArray(fixture?.rosterPlayerIds) && fixture.rosterPlayerIds.length > 0
      ? fixture.rosterPlayerIds
      : (fixture?.deckIds || []).map((id) => cardsById.get(id)?.playerId).filter(Boolean);
  const rosterPids = [...new Set(rawRosterPids)];
  const preferredTiers = fixture?.preferredTiers || ["Career"];

  const eligibleCardIds = [];
  for (const pid of rosterPids) {
    if (!byPlayer.has(pid) || squadPlayerSet.has(pid)) continue;
    const chosen = selectEditionForMatch(byPlayer.get(pid), fixture.season, preferredTiers);
    if (chosen) eligibleCardIds.push(chosen.id);
  }

  return {
    status: eligibleCardIds.length > 0 ? "ready" : "empty",
    matchNumber: fixture.matchNumber,
    opponentName: fixture.name,
    fixtureSeason: fixture.season,
    rosterSize: rosterPids.length,
    eligibleCardIds,
    opponentHandCardIds: [...(fixture?.deckIds || [])],
    spunCardId: null,
    spunFromOpponentHand: null,
    spunIsGk: false,
    spunIsPureGk: false,
  };
}

function buildExclusiveCardReward(pool, cardsData, rngState) {
  const { cards } = indexCards(cardsData);
  const poolCards = cards.filter((c) => pool === "Mixed" || c.gender === pool);
  const elitePool = poolCards.filter((c) => ["Talisman", "EUSA", "Prime"].includes(c.tier));
  const source = elitePool.length > 0 ? elitePool : poolCards;
  const pick = pickRandom(source, normalizeSeed(rngState));
  const base = pick.item;
  return {
    rewardCard: {
      ...base,
      exclusiveTag: "Monthly Campaign Champion",
      awardedPool: pool,
    },
    rngState: pick.rngState,
  };
}

function buildRunConfig(run) {
  return mergeConfig({
    ...run.config,
    runLinks: { ...(run.runLinks || {}) },
    runPlayerChemBonus: { ...(run.runPlayerChemBonus || {}) },
  });
}

function advanceMatchAiIfNeeded(matchState, aiDifficulty, cardsData, chemistryData) {
  let next = matchState;
  let guard = 0;
  while (next.phase !== "finished" && guard < 5) {
    guard += 1;
    if (
      next.currentRound?.pendingTimeout?.player === "A" ||
      next.currentRound?.pendingOneFiveTeam?.player === "A"
    ) {
      break;
    }
    if (next.phase === "arrange_deck" && !next.arrangeLocks?.B) {
      next = stepAiTurn(next, "B", cardsData, chemistryData, aiDifficulty);
      continue;
    }
    if (next.phase === "choose_powerup" && !next.powerUpPicks?.B) {
      next = stepAiTurn(next, "B", cardsData, chemistryData, aiDifficulty);
      continue;
    }
    if (next.phase === "choose_category" && next.currentRound?.picker === "B") {
      next = stepAiTurn(next, "B", cardsData, chemistryData, aiDifficulty);
      continue;
    }
    if (
      next.phase === "select_cards" &&
      next.currentRound?.picks?.B === null &&
      !(next.currentRound?.picker === "A" && next.currentRound?.picks?.A === null)
    ) {
      next = stepAiTurn(next, "B", cardsData, chemistryData, aiDifficulty);
      continue;
    }
    break;
  }
  return next;
}

function finalizeCampaignAMatch(run, finishedMatch, cardsData, chemistryData) {
  const fixture = run.ladder[run.matchIndex];
  const won = finishedMatch.winner === "A";
  // Preserve the player's arranged line order from the match (`initialDeckA`)
  const baseStarters =
    Array.isArray(finishedMatch.initialDeckA) && finishedMatch.initialDeckA.length === run.starterIds.length
      ? finishedMatch.initialDeckA
      : run.starterIds;
  const starterIds = [...baseStarters];
  const benchIds = [...run.benchIds];

  // Reconcile any mid-match tactical sub permanently into the active 7/3 split
  for (const sub of finishedMatch.tacticalSubLog || []) {
    const sIdx = starterIds.indexOf(sub.outCardId);
    const bIdx = benchIds.indexOf(sub.inCardId);
    if (sIdx >= 0 && bIdx >= 0) {
      starterIds[sIdx] = sub.inCardId;
      benchIds[bIdx] = sub.outCardId;
    }
  }

  const runCfg = buildRunConfig(run);
  const playerForecast = computeSquadForecast(starterIds, cardsData, chemistryData, runCfg);
  const comparison = compareSquadForecasts(playerForecast, fixture.forecast);

  const matchSummary = {
    matchNumber: fixture.matchNumber,
    opponentName: fixture.name,
    aiDifficulty: fixture.aiDifficulty,
    winner: finishedMatch.winner,
    won,
    score: { ...finishedMatch.score },
    comparison,
    tacticalSubsUsed: finishedMatch.tacticalSubsUsedA || 0,
  };

  if (!won) {
    const prevLives = run.livesRemaining ?? 1;
    const nextLives = Math.max(0, prevLives - 1);
    if (nextLives > 0) {
      return {
        ...run,
        starterIds,
        benchIds,
        activeMatch: finishedMatch,
        livesRemaining: nextLives,
        phase: "pre_match",
        status: "active",
        lastMatchSummary: matchSummary,
        lastRewardDelta: { keys: 0, packs: 0, packType: null, exclusiveCard: null },
        pendingPostWinSpin: null,
        history: [...run.history, matchSummary],
        rngState: finishedMatch.rngState,
      };
    }

    return {
      ...run,
      starterIds,
      benchIds,
      activeMatch: finishedMatch,
      livesRemaining: 0,
      phase: "finished",
      status: "lost",
      bucsPoints: 0,
      lastMatchSummary: matchSummary,
      lastRewardDelta: { keys: 0, packs: 0, packType: null, exclusiveCard: null },
      pendingPostWinSpin: null,
      history: [...run.history, matchSummary],
      rngState: finishedMatch.rngState,
    };
  }

  const nextWins = run.wins + 1;
  const isFinalWin = nextWins >= run.ladder.length;
  const totalPacks = run.rewardsEarned.packs + 1;

  if (isFinalWin) {
    const excl = buildExclusiveCardReward(run.pool, cardsData, finishedMatch.rngState);
    const rewardDelta = {
      keys: 0,
      packs: 1,
      packType: "Campaign Pack",
      exclusiveCard: excl.rewardCard,
    };
    return {
      ...run,
      starterIds,
      benchIds,
      activeMatch: finishedMatch,
      wins: nextWins,
      phase: "finished",
      status: "won",
      bucsPoints: 0, // Run-exclusive currency expires when run ends
      lastMatchSummary: matchSummary,
      lastRewardDelta: rewardDelta,
      pendingPostWinSpin: null,
      rewardsEarned: {
        packs: totalPacks,
        exclusiveCards: [...run.rewardsEarned.exclusiveCards, excl.rewardCard],
      },
      history: [...run.history, matchSummary],
      rngState: excl.rngState,
    };
  }

  const rewardDelta = {
    keys: 0,
    packs: 1,
    packType: "Campaign Pack",
    exclusiveCard: null,
  };
  return {
    ...run,
    starterIds,
    benchIds,
    activeMatch: finishedMatch,
    wins: nextWins,
    bucsPoints: run.bucsPoints + runCfg.campaign.bucsPointsPerWin,
    phase: "post_match",
    lastMatchSummary: matchSummary,
    lastRewardDelta: rewardDelta,
    pendingPostWinSpin: buildPostWinSpinState(fixture, starterIds, benchIds, cardsData),
    lastPostWinSpinOutcome: null,
    rewardsEarned: {
      ...run.rewardsEarned,
      packs: totalPacks,
    },
    history: [...run.history, matchSummary],
    rngState: finishedMatch.rngState,
  };
}

/**
 * Create a new Campaign A (Monthly Calendar Campaign) run.
 */
export function createCampaignARun({
  pool = "Mixed",
  cardsData,
  chemistryData,
  seed = 2026,
  config: rawConfig,
}) {
  const config = mergeConfig(rawConfig);
  const { cards } = indexCards(cardsData);
  const cCfg = config.campaign;
  const deckSize = cCfg.campaignADeckSize;
  const normSeed = normalizeSeed(seed);

  const calendar = buildCampaignACalendar(pool);
  let ladder = buildHistoricLadder({
    pool,
    deckSize,
    cardsData,
    chemistryData,
    seed: (normSeed + 409) >>> 0,
    config,
    requireGk: true,
  });

  if (cCfg.campaignAAiDifficultyOverride && cCfg.campaignAAiDifficultyOverride !== "escalating") {
    ladder = ladder.map((fx) => ({ ...fx, aiDifficulty: cCfg.campaignAAiDifficultyOverride }));
  }

  const playerTeamMap = buildPlayerTeamTierMap(cardsData);
  const draftTierFilter = cCfg.campaignADraftTierFilter || "all";
  const draftCards = filterDraftPoolByTier(cards, draftTierFilter);
  const firstTeamWeight =
    typeof cCfg.campaignAFirstTeamWeight === "number" && Number.isFinite(cCfg.campaignAFirstTeamWeight)
      ? Math.max(0, Math.min(1, cCfg.campaignAFirstTeamWeight))
      : null;
  const offerSize = Math.max(2, Math.min(5, Number(cCfg.campaignADraftOfferSize) || 2));
  const maxLives = Math.max(1, Number(cCfg.campaignAMaxLives) || 1);
  const startingBucsPoints = Math.max(0, Number(cCfg.campaignAStartingBucsPoints) || 0);

  // Pick #1 is always a 1-of-2 GK; Picks #2-#7 exclude pure GKs
  const draftState = createBlindDraftState({
    cards: draftCards,
    pool,
    deckSize,
    seed: normSeed,
    config,
    offerSize,
    guaranteeGk: false,
    firstPickGkOfferSize: 2,
    excludePureGkAfterFirst: true,
    firstTeamWeight,
    playerTeamMap,
  });

  return {
    campaignType: "A",
    pool,
    seed: normSeed,
    config,
    calendar,
    ladder,
    nodeIndex: 0,
    currentDay: 1,
    matchIndex: 0,
    wins: 0,
    bucsPoints: startingBucsPoints,
    maxLives,
    livesRemaining: maxLives,
    draftTierFilter,
    firstTeamWeight,
    playerTeamMap,
    runLinks: {},
    runPlayerChemBonus: {},
    starterIds: [],
    benchIds: [],
    gkCardId: null,
    draftStage: "starters", // "starters" | "bench" | "done"
    draftState,
    skipSocialPurchased: false,
    activeMatch: null,
    pendingShopAction: null,
    pendingPostWinSpin: null,
    lastPostWinSpinOutcome: null,
    shopPurchasesThisVisit: [],
    lastSocialOutcome: null,
    lastMatchSummary: null,
    lastRewardDelta: null,
    rewardsEarned: {
      packs: 0,
      exclusiveCards: [],
    },
    history: [],
    phase: "draft", // "draft" | "pre_match" | "in_match" | "post_match" | "training" | "social" | "finished"
    status: "active", // "active" | "won" | "lost"
    rngState: draftState.rngState,
  };
}

function createBenchDraftState({
  cards,
  pool,
  benchSize,
  excludePlayerIds,
  offerSize,
  rngState,
  firstTeamWeight = null,
  playerTeamMap = null,
}) {
  const draw = drawRandomPoolCards({
    cards,
    pool,
    count: offerSize,
    excludePlayerIds,
    rngState,
    firstTeamWeight,
    playerTeamMap,
  });
  return {
    pool,
    deckSize: benchSize,
    offerSize,
    excludePlayerIds: [...(excludePlayerIds || [])],
    pickedIds: [],
    pickedPlayerIds: [],
    currentOffer: draw.cardIds,
    complete: false,
    rngState: draw.rngState,
    isBenchDraft: true,
  };
}

/**
 * Pick one starter (or bench sub) candidate during the Campaign A draft.
 * Starts with 7 starters (Pick #1 = 1-of-2 GK, Picks #2-#7 = outfield), then transitions
 * to a 1-of-2 bench sub draft for `campaignABenchSize` (default 1) outfield subs.
 */
export function pickCampaignADraftCard(run, cardId, cardsData) {
  if (run.phase !== "draft" || !run.draftState) {
    throw new Error(`Cannot pick draft card in phase "${run.phase}"`);
  }
  const { cards, cardsById } = indexCards(cardsData);
  const draftCards = filterDraftPoolByTier(cards, run.draftTierFilter || "all");
  const isBenchStage = run.draftStage === "bench";

  if (isBenchStage) {
    const bd = run.draftState;
    if (!bd.currentOffer.includes(cardId)) {
      throw new Error(`Card ${cardId} is not in current bench draft offer`);
    }
    const chosenCard = cardsById.get(cardId);
    if (!chosenCard) {
      throw new Error(`Unknown bench card ${cardId}`);
    }
    const pickedIds = [...bd.pickedIds, cardId];
    const pickedPlayerIds = [...bd.pickedPlayerIds, chosenCard.playerId];
    const excludePids = [...(bd.excludePlayerIds || []), ...pickedPlayerIds];
    if (pickedIds.length >= bd.deckSize) {
      const firstNode = run.calendar.nodes[0];
      return {
        ...run,
        benchIds: pickedIds,
        draftStage: "done",
        draftState: {
          ...bd,
          pickedIds,
          pickedPlayerIds,
          currentOffer: [],
          complete: true,
        },
        nodeIndex: 0,
        currentDay: firstNode.day,
        matchIndex: 0,
        phase: "pre_match",
      };
    }
    const starterPids = new Set(
      (run.starterIds || []).map((id) => cardsById.get(id)?.playerId).filter(Boolean)
    );
    const outfieldBenchPool = draftCards.filter(
      (c) => (!c.isGK || c.isHybridGK) && !starterPids.has(c.playerId)
    );
    const nextDraw = drawRandomPoolCards({
      cards: outfieldBenchPool,
      pool: run.pool,
      count: bd.offerSize || 2,
      excludePlayerIds: excludePids,
      rngState: bd.rngState,
      firstTeamWeight: run.firstTeamWeight ?? null,
      playerTeamMap: run.playerTeamMap ?? null,
    });
    return {
      ...run,
      draftState: {
        ...bd,
        pickedIds,
        pickedPlayerIds,
        currentOffer: nextDraw.cardIds,
        complete: false,
        rngState: nextDraw.rngState,
      },
      rngState: nextDraw.rngState,
    };
  }

  const nextDraft = pickDraftCandidate(run.draftState, cardId, draftCards, run.config);

  if (!nextDraft.complete) {
    return {
      ...run,
      draftState: nextDraft,
      rngState: nextDraft.rngState,
    };
  }

  const benchSize = Math.max(0, Number(run.config.campaign.campaignABenchSize ?? 1));
  const starterIds = [...nextDraft.pickedIds];
  const gkCardId = nextDraft.pickedIds[0] || null;
  const firstNode = run.calendar.nodes[0];

  if (benchSize <= 0) {
    return {
      ...run,
      starterIds,
      benchIds: [],
      gkCardId,
      draftStage: "done",
      draftState: nextDraft,
      nodeIndex: 0,
      currentDay: firstNode.day,
      matchIndex: 0,
      phase: "pre_match",
      rngState: nextDraft.rngState,
    };
  }

  const starterPidSet = new Set(nextDraft.pickedPlayerIds || []);
  const outfieldBenchPool = draftCards.filter(
    (c) => (!c.isGK || c.isHybridGK) && !starterPidSet.has(c.playerId)
  );
  const benchOfferSize = Math.max(2, Math.min(5, Number(run.draftState.offerSize) || 2));
  const benchDraft = createBenchDraftState({
    cards: outfieldBenchPool,
    pool: run.pool,
    benchSize,
    excludePlayerIds: nextDraft.pickedPlayerIds,
    offerSize: benchOfferSize,
    rngState: nextDraft.rngState,
    firstTeamWeight: run.firstTeamWeight ?? null,
    playerTeamMap: run.playerTeamMap ?? null,
  });

  return {
    ...run,
    starterIds,
    benchIds: [],
    gkCardId,
    draftStage: "bench",
    draftState: benchDraft,
    phase: "draft",
    rngState: benchDraft.rngState,
  };
}

/**
 * Auto-complete remaining Campaign A draft picks and deal 3 random subs.
 */
export function autoDraftCampaignA(run, cardsData) {
  let next = run;
  while (next.phase === "draft" && next.draftState && !next.draftState.complete) {
    const pick = pickRandom(next.draftState.currentOffer, next.rngState);
    next = pickCampaignADraftCard(
      { ...next, rngState: pick.rngState },
      pick.item,
      cardsData
    );
  }
  return next;
}

/**
 * Freely swap a starter and a bench player between matches.
 */
export function swapCampaignAStarterAndBench(run, starterCardId, benchCardId) {
  const allowed = ["pre_match", "post_match", "training", "social"];
  if (!allowed.includes(run.phase)) {
    throw new Error(`Cannot swap bench players during phase "${run.phase}"`);
  }
  if (run.pendingShopAction) {
    throw new Error("Resolve pending Training Shop choice before swapping squad slots");
  }
  if (run.pendingPostWinSpin?.status === "spun") {
    throw new Error("Resolve your Post-Win Roster Spin before swapping squad slots");
  }
  const sIdx = run.starterIds.indexOf(starterCardId);
  const bIdx = run.benchIds.indexOf(benchCardId);
  if (sIdx < 0) throw new Error(`Card ${starterCardId} is not a starter`);
  if (starterCardId === getGkCardId(run)) throw new Error("Goalkeeper cannot be subbed out");
  if (bIdx < 0) throw new Error(`Card ${benchCardId} is not on the bench`);

  const starterIds = [...run.starterIds];
  const benchIds = [...run.benchIds];
  starterIds[sIdx] = benchCardId;
  benchIds[bIdx] = starterCardId;

  return {
    ...run,
    starterIds,
    benchIds,
  };
}

/**
 * Return pre-match Scouting Forecast for the current fixture.
 */
export function getCampaignAScoutingForecast(run, cardsData, chemistryData) {
  const fixture = run.ladder[run.matchIndex];
  if (!fixture) return null;
  const runCfg = buildRunConfig(run);
  const playerForecast = computeSquadForecast(run.starterIds, cardsData, chemistryData, runCfg);
  return {
    fixture,
    comparison: compareSquadForecasts(playerForecast, fixture.forecast),
  };
}

/**
 * Start the current Campaign A Best-of-7 match (with 1 mid-match tactical sub available).
 * Before Match 6 Final, automatically applies Wednesday Social (skip if purchased at Training,
 * otherwise remove 1 random non-GK player — promoting a bench sub if a starter is removed).
 */
export function startCampaignAMatch(run, cardsData, chemistryData) {
  if (run.phase !== "pre_match") {
    throw new Error(`Cannot start match in phase "${run.phase}"`);
  }
  const fixture = run.ladder[run.matchIndex];
  if (!fixture) {
    throw new Error("No upcoming Campaign A fixture");
  }

  const runCfg = buildRunConfig(run);
  let starterIds = [...run.starterIds];
  let benchIds = [...run.benchIds];
  let gkId = getGkCardId(run);
  let rngState = run.rngState;
  let lastSocialOutcome = run.lastSocialOutcome;

  if (fixture.matchNumber === 6 && !lastSocialOutcome) {
    if (run.skipSocialPurchased) {
      lastSocialOutcome = {
        decision: "skip",
        costPaid: runCfg.campaign.socialSkipCost,
        removedCardId: null,
        promotedBenchCardId: null,
        lostCardId: null,
        replacementCardId: null,
        slotType: null,
      };
    } else {
      const removable = [...starterIds.filter((id) => id !== gkId), ...benchIds];
      const pick = pickRandom(removable, rngState);
      rngState = pick.rngState;
      const removedCardId = pick.item;
      const sIdx = starterIds.indexOf(removedCardId);
      if (sIdx >= 0) {
        let promotedBenchCardId = null;
        if (benchIds.length > 0) {
          const bPick = pickRandom(benchIds, rngState);
          rngState = bPick.rngState;
          promotedBenchCardId = bPick.item;
          starterIds[sIdx] = promotedBenchCardId;
          benchIds = benchIds.filter((id) => id !== promotedBenchCardId);
        } else {
          starterIds = starterIds.filter((id) => id !== removedCardId);
        }
        lastSocialOutcome = {
          decision: "attend",
          costPaid: 0,
          removedCardId,
          promotedBenchCardId,
          lostCardId: removedCardId,
          replacementCardId: promotedBenchCardId,
          slotType: "starter",
        };
      } else {
        benchIds = benchIds.filter((id) => id !== removedCardId);
        lastSocialOutcome = {
          decision: "attend",
          costPaid: 0,
          removedCardId,
          promotedBenchCardId: null,
          lostCardId: removedCardId,
          replacementCardId: null,
          slotType: "bench",
        };
      }
    }
  }

  let match = createMatch({
    mode: "campaign_a",
    deckSize: starterIds.length,
    pool: run.pool,
    deckA: starterIds,
    deckB: fixture.deckIds,
    benchA: benchIds,
    maxTacticalSubsA: Math.max(0, Number(runCfg.campaign.campaignAMaxTacticalSubs ?? 1)),
    lockedHandCardIdsA: gkId ? [gkId] : [],
    cardsData,
    chemistry: chemistryData,
    seed: (rngState + fixture.matchNumber * 101) >>> 0,
    config: runCfg,
  });

  match = advanceMatchAiIfNeeded(match, fixture.aiDifficulty, cardsData, chemistryData);
  return {
    ...run,
    starterIds,
    benchIds,
    lastSocialOutcome,
    activeMatch: match,
    phase: "in_match",
    rngState: match.rngState,
  };
}

/**
 * Reorder Player A's straight-row hand during pre-battle `arrange_deck` in Campaign A.
 */
export function setCampaignADeckOrder(run, orderedCardIds) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  return {
    ...run,
    activeMatch: setDeckOrder(run.activeMatch, "A", orderedCardIds),
  };
}

/**
 * Lock Player A's deck order during `arrange_deck` in Campaign A and advance AI/Round 1.
 */
export function lockCampaignADeckOrder(run, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const fixture = run.ladder[run.matchIndex];
  let nextMatch = lockDeckOrder(run.activeMatch, "A", cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, fixture.aiDifficulty, cardsData, chemistryData);
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Choose 1 of 2 offered pre-game power-ups in Campaign A and advance AI/Round 1.
 */
export function chooseCampaignAPowerUp(run, powerUpId, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const fixture = run.ladder[run.matchIndex];
  let nextMatch = choosePowerUp(run.activeMatch, "A", powerUpId, cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, fixture.aiDifficulty, cardsData, chemistryData);
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Free pre-battle bench swap during Campaign A's `arrange_deck` phase (GK locked).
 * Syncs both `activeMatch` and `run.starterIds` / `run.benchIds`.
 */
export function swapCampaignAArrangeBench(run, outCardId, inCardId, cardsData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const nextMatch = swapArrangeBenchCard(run.activeMatch, outCardId, inCardId, cardsData);
  const starterIds = run.starterIds.map((id) => (id === outCardId ? inCardId : id));
  const benchIds = run.benchIds.map((id) => (id === inCardId ? outCardId : id));
  return {
    ...run,
    starterIds,
    benchIds,
    activeMatch: nextMatch,
  };
}

/**
 * Choose round category during Campaign A match.
 */
export function chooseCampaignACategory(run, statKey, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const fixture = run.ladder[run.matchIndex];
  let nextMatch = chooseCategory(run.activeMatch, "A", statKey);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, fixture.aiDifficulty, cardsData, chemistryData);
  if (nextMatch.phase === "finished") {
    return finalizeCampaignAMatch(run, nextMatch, cardsData, chemistryData);
  }
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Use the 1 mid-match tactical sub after seeing the round's stat question.
 */
export function useCampaignATacticalSub(run, outCardId, inCardId, cardsData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const nextMatch = applyTacticalSub(run.activeMatch, outCardId, inCardId, cardsData);
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Play a card in the active Campaign A match and resolve AI turn / match end.
 */
export function playCampaignACard(run, cardId, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const fixture = run.ladder[run.matchIndex];
  let nextMatch = playCard(run.activeMatch, "A", cardId, cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, fixture.aiDifficulty, cardsData, chemistryData);
  if (nextMatch.phase === "finished") {
    return finalizeCampaignAMatch(run, nextMatch, cardsData, chemistryData);
  }
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Activate a power-up for Player A during an active Campaign A match.
 */
export function useCampaignAPowerUp(run, powerUpId, payload, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  const nextMatch = activatePowerUp(run.activeMatch, "A", powerUpId, payload, cardsData, chemistryData);
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Resolve Player A's pending Timeout category choice in Campaign A.
 */
export function resolveCampaignATimeout(run, statKey) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  return {
    ...run,
    activeMatch: resolveTimeoutCategory(run.activeMatch, "A", statKey),
  };
}

/**
 * Resolve Player A's pending 1.5s Team blind-draft pick in Campaign A.
 */
export function resolveCampaignAOneFivePick(run, chosenCardId, cardsData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign A match");
  }
  return {
    ...run,
    activeMatch: resolveOneFiveTeamPick(run.activeMatch, "A", chosenCardId, cardsData),
  };
}

/**
 * Spin 1 random eligible player from the beaten opponent's full historic match-day roster.
 * Strictly exclusive to Campaign A (post_match after Matches 1-5).
 */
export function spinCampaignAPostWinRoster(run, cardsData) {
  if (run.phase !== "post_match") {
    throw new Error(`Post-Win Roster Spin is only available in phase "post_match", not "${run.phase}"`);
  }
  const spin = run.pendingPostWinSpin;
  if (!spin || spin.status !== "ready") {
    throw new Error("No Post-Win Roster Spin is currently ready");
  }

  const { cardsById } = indexCards(cardsData);
  const squadPlayerSet = new Set(getAllSquadPlayerIds(run, cardsById));
  const eligibleCardIds = (spin.eligibleCardIds || []).filter((id) => {
    const c = cardsById.get(id);
    return c && !squadPlayerSet.has(c.playerId);
  });

  if (eligibleCardIds.length === 0) {
    return {
      ...run,
      pendingPostWinSpin: {
        ...spin,
        status: "empty",
        eligibleCardIds: [],
      },
    };
  }

  const pick = pickRandom(eligibleCardIds, run.rngState);
  const spunCard = cardsById.get(pick.item);
  const spunIsGk = Boolean(spunCard?.isGK);
  const spunIsPureGk = Boolean(spunCard?.isGK && !spunCard?.isHybridGK);
  const spunFromOpponentHand = (spin.opponentHandCardIds || []).includes(pick.item);

  return {
    ...run,
    pendingPostWinSpin: {
      ...spin,
      status: "spun",
      eligibleCardIds,
      spunCardId: pick.item,
      spunFromOpponentHand,
      spunIsGk,
      spunIsPureGk,
    },
    rngState: pick.rngState,
  };
}

/**
 * Resolve a spun Post-Win Roster Spin card: swap into an eligible starter/bench slot or skip.
 */
export function resolveCampaignAPostWinSpin(run, resolution = {}) {
  if (run.phase !== "post_match") {
    throw new Error(`Cannot resolve Post-Win Roster Spin in phase "${run.phase}"`);
  }
  const spin = run.pendingPostWinSpin;
  if (!spin || spin.status !== "spun" || !spin.spunCardId) {
    throw new Error("No spun Post-Win Roster card to resolve");
  }

  if (resolution.skip || !resolution.replaceCardId) {
    return {
      ...run,
      pendingPostWinSpin: {
        ...spin,
        status: "resolved",
      },
      lastPostWinSpinOutcome: {
        decision: "skip",
        matchNumber: spin.matchNumber,
        spunCardId: spin.spunCardId,
        replacedCardId: null,
        slotType: null,
      },
    };
  }

  const replaceCardId = resolution.replaceCardId;
  const sIdx = run.starterIds.indexOf(replaceCardId);
  const bIdx = run.benchIds.indexOf(replaceCardId);
  if (sIdx < 0 && bIdx < 0) {
    throw new Error(`Card ${replaceCardId} is not in your Campaign A squad`);
  }

  const gkId = getGkCardId(run);
  if (spin.spunIsPureGk && replaceCardId !== gkId) {
    throw new Error("Pure goalkeeper can only replace the Goalkeeper slot");
  }
  if (!spin.spunIsGk && replaceCardId === gkId) {
    throw new Error("Goalkeeper slot can only be replaced by a goalkeeper");
  }

  const starterIds = [...run.starterIds];
  const benchIds = [...run.benchIds];
  let slotType = "bench";
  if (sIdx >= 0) {
    starterIds[sIdx] = spin.spunCardId;
    slotType = replaceCardId === gkId ? "gk" : "starter";
  } else {
    benchIds[bIdx] = spin.spunCardId;
  }

  return {
    ...run,
    starterIds,
    benchIds,
    gkCardId: replaceCardId === gkId ? spin.spunCardId : gkId,
    pendingPostWinSpin: {
      ...spin,
      status: "resolved",
    },
    lastPostWinSpinOutcome: {
      decision: "swap",
      matchNumber: spin.matchNumber,
      spunCardId: spin.spunCardId,
      replacedCardId: replaceCardId,
      slotType,
    },
  };
}

/**
 * Advance after a won Campaign A match to the next calendar node (Match, Training Shop, or Social).
 */
export function advanceCampaignAFromPostMatch(run) {
  if (run.phase !== "post_match") {
    throw new Error(`Cannot advance post_match from phase "${run.phase}"`);
  }
  if (run.pendingPostWinSpin?.status === "spun") {
    throw new Error("Resolve your Post-Win Roster Spin before advancing");
  }
  const nextNodeIdx = run.nodeIndex + 1;
  const nextNode = run.calendar.nodes[nextNodeIdx];
  if (!nextNode) {
    throw new Error("No further calendar node after post_match");
  }

  return {
    ...run,
    nodeIndex: nextNodeIdx,
    currentDay: nextNode.day,
    matchIndex: nextNode.type === "match" ? nextNode.matchIndex : run.matchIndex + 1,
    activeMatch: null,
    shopPurchasesThisVisit: [],
    pendingShopAction: null,
    pendingPostWinSpin: null,
    phase: nextNode.type === "match" ? "pre_match" : nextNode.type,
  };
}

/**
 * Return all 4 active Stage 2 Training Shop drills, costs, and rarity availability.
 */
export function getCampaignAShopState(run, cardsData) {
  const { cards, cardsById } = indexCards(cardsData);
  const costs = run.config.campaign.shopCosts;
  const squadPlayerSet = new Set(getAllSquadPlayerIds(run, cardsById));

  const rarityOptions = [
    { rarity: "Prime", cost: costs.buyRarityPrime },
    { rarity: "EUSA", cost: costs.buyRarityEusa },
    { rarity: "Talisman", cost: costs.buyRarityTalisman },
    { rarity: "Immortal", cost: costs.buyRarityImmortal },
  ].map((opt) => {
    const eligibleCount = cards.filter(
      (c) =>
        (run.pool === "Mixed" || c.gender === run.pool) &&
        c.tier === opt.rarity &&
        !squadPlayerSet.has(c.playerId)
    ).length;
    return {
      ...opt,
      eligibleCount,
      available: eligibleCount > 0,
      affordable: eligibleCount > 0 && run.bucsPoints >= opt.cost,
    };
  });

  const poolRespinCount = cards.filter(
    (c) => (run.pool === "Mixed" || c.gender === run.pool) && !squadPlayerSet.has(c.playerId)
  ).length;

  const squadIds = getAllSquadCardIds(run);
  const balloonBarCost = costs.balloonBar ?? 2;
  const tieAcquisitionCost = costs.tieAcquisition ?? 2;
  const tieEligibleCardIds = squadIds.filter((id) => {
    const c = cardsById.get(id);
    if (!c || c.tier === "Prime") return false;
    return Boolean(findPrimeCardForPlayer(c.playerId, cards));
  });

  return {
    bucsPoints: run.bucsPoints,
    pendingShopAction: run.pendingShopAction,
    drills: [
      {
        id: "respin_player",
        name: "Give it a go",
        cost: costs.respinPlayer,
        available: poolRespinCount >= 1,
        affordable: poolRespinCount >= 1 && run.bucsPoints >= costs.respinPlayer,
      },
      {
        id: "skip_social",
        name: "Skip social",
        cost: run.config.campaign.socialSkipCost,
        purchased: Boolean(run.skipSocialPurchased),
        available: !run.skipSocialPurchased,
        affordable: !run.skipSocialPurchased && run.bucsPoints >= run.config.campaign.socialSkipCost,
      },
      {
        id: "balloon_bar",
        name: "Pre-training Balloon Bar",
        cost: balloonBarCost,
        available: squadIds.length >= 1,
        affordable: squadIds.length >= 1 && run.bucsPoints >= balloonBarCost,
      },
      {
        id: "tie_acquisition",
        name: "Tie Acquisition",
        cost: tieAcquisitionCost,
        eligibleCardIds: tieEligibleCardIds,
        available: tieEligibleCardIds.length > 0,
        affordable: tieEligibleCardIds.length > 0 && run.bucsPoints >= tieAcquisitionCost,
      },
      {
        id: "buy_rarity",
        name: "Trial Specific Rarity",
        hiddenInRetroUi: true,
        costs: {
          Prime: costs.buyRarityPrime,
          EUSA: costs.buyRarityEusa,
          Talisman: costs.buyRarityTalisman,
          Immortal: costs.buyRarityImmortal,
        },
        rarities: rarityOptions,
        available: rarityOptions.some((r) => r.available),
        affordable: rarityOptions.some((r) => r.affordable),
      },
      {
        id: "chemistry_drill",
        name: "Chemistry Drill (+2 Run Adjacency Link)",
        hiddenInRetroUi: true,
        cost: costs.chemistryDrill,
        linkTier: run.config.campaign.chemistryDrillTier,
        available: squadIds.length >= 2,
        affordable: run.bucsPoints >= costs.chemistryDrill,
      },
      {
        id: "bench_upgrade",
        name: "Bench Upgrade (1-of-3 Sub Re-roll)",
        hiddenInRetroUi: true,
        cost: costs.benchUpgrade,
        available: run.benchIds.length > 0 && poolRespinCount >= 3,
        affordable: run.benchIds.length > 0 && poolRespinCount >= 3 && run.bucsPoints >= costs.benchUpgrade,
      },
    ],
  };
}

function assertShopReady(run) {
  if (run.phase !== "training") {
    throw new Error(`Training Shop is only open in phase "training", not "${run.phase}"`);
  }
  if (run.pendingShopAction) {
    throw new Error("Resolve current pending Training Shop selection first");
  }
}

/**
 * Buy Drill: Skip social — grants immunity from the Match 6 Wednesday Social (max 1 per run).
 */
export function buyCampaignAShopSkipSocial(run) {
  assertShopReady(run);
  if (run.skipSocialPurchased) {
    throw new Error("Skip Social has already been purchased this run");
  }
  const cost = run.config.campaign.socialSkipCost;
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points for Skip social (have ${run.bucsPoints})`);
  }
  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    skipSocialPurchased: true,
    shopPurchasesThisVisit: [
      ...run.shopPurchasesThisVisit,
      { type: "skip_social", cost },
    ],
  };
}

/**
 * Buy Drill: Pre-training Balloon Bar — grants 1 player +1 permanent chemistry for the rest of the run
 * (stackable up to the normal 3/3 chemistry cap; keyed by playerId so it persists across upgrades).
 */
export function buyCampaignAShopBalloonBar(run, targetCardId, cardsData) {
  assertShopReady(run);
  const cost = run.config.campaign.shopCosts.balloonBar ?? 2;
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points for Pre-training Balloon Bar (have ${run.bucsPoints})`);
  }
  const inSquad = run.starterIds.includes(targetCardId) || run.benchIds.includes(targetCardId);
  if (!inSquad) {
    throw new Error(`Card ${targetCardId} is not in your Campaign A squad`);
  }
  const { cardsById } = indexCards(cardsData);
  const card = cardsById.get(targetCardId);
  if (!card) {
    throw new Error(`Unknown squad card ${targetCardId}`);
  }
  const prevBonus = Math.max(0, Number(run.runPlayerChemBonus?.[card.playerId] || 0));
  const nextBonus = prevBonus + 1;
  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    runPlayerChemBonus: {
      ...(run.runPlayerChemBonus || {}),
      [card.playerId]: nextBonus,
    },
    shopPurchasesThisVisit: [
      ...run.shopPurchasesThisVisit,
      { type: "balloon_bar", targetCardId, playerId: card.playerId, bonus: nextBonus, cost },
    ],
  };
}

/**
 * Buy Drill: Tie Acquisition — upgrades an eligible non-Prime squad card immediately to its Prime card.
 */
export function buyCampaignAShopTieAcquisition(run, targetCardId, cardsData) {
  assertShopReady(run);
  const cost = run.config.campaign.shopCosts.tieAcquisition ?? 2;
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points for Tie Acquisition (have ${run.bucsPoints})`);
  }
  const inStarters = run.starterIds.includes(targetCardId);
  const inBench = run.benchIds.includes(targetCardId);
  if (!inStarters && !inBench) {
    throw new Error(`Card ${targetCardId} is not in your Campaign A squad`);
  }
  const { cards, cardsById } = indexCards(cardsData);
  const card = cardsById.get(targetCardId);
  if (!card) {
    throw new Error(`Unknown squad card ${targetCardId}`);
  }
  if (card.tier === "Prime") {
    throw new Error(`${card.name} is already a Prime card`);
  }
  const primeCard = findPrimeCardForPlayer(card.playerId, cards);
  if (!primeCard) {
    throw new Error(`${card.name} does not have a Prime card`);
  }
  const starterIds = run.starterIds.map((id) => (id === targetCardId ? primeCard.id : id));
  const benchIds = run.benchIds.map((id) => (id === targetCardId ? primeCard.id : id));
  const gkCardId = targetCardId === getGkCardId(run) ? primeCard.id : getGkCardId(run);
  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    starterIds,
    benchIds,
    gkCardId,
    shopPurchasesThisVisit: [
      ...run.shopPurchasesThisVisit,
      {
        type: "tie_acquisition",
        targetCardId,
        primeCardId: primeCard.id,
        playerId: card.playerId,
        cost,
      },
    ],
  };
}

/**
 * Buy Drill 1: Re-spin 1 squad player and receive a Keep-or-Swap choice.
 */
export function buyCampaignAShopRespin(run, targetCardId, cardsData) {
  assertShopReady(run);
  const cost = run.config.campaign.shopCosts.respinPlayer;
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points to re-spin a player (have ${run.bucsPoints})`);
  }
  const slotType = run.starterIds.includes(targetCardId)
    ? "starter"
    : run.benchIds.includes(targetCardId)
      ? "bench"
      : null;
  if (!slotType) {
    throw new Error(`Card ${targetCardId} is not in your Campaign A squad`);
  }

  const { cards, cardsById } = indexCards(cardsData);
  const squadPlayerIds = getAllSquadPlayerIds(run, cardsById);
  const isGkSlot = targetCardId === getGkCardId(run);
  const poolSubset = isGkSlot
    ? cards.filter((c) => c.isGK)
    : cards.filter((c) => !c.isGK || c.isHybridGK);
  const draw = drawRandomPoolCards({
    cards: poolSubset,
    pool: run.pool,
    count: 1,
    excludePlayerIds: squadPlayerIds,
    rngState: run.rngState,
  });
  if (draw.cardIds.length === 0) {
    throw new Error("No eligible replacement players available in pool");
  }

  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    pendingShopAction: {
      type: "respin_choice",
      targetCardId,
      candidateCardId: draw.cardIds[0],
      slotType,
    },
    rngState: draw.rngState,
  };
}

/**
 * Buy Drill 2: Draw a random card of a specific rarity (`Prime` / `EUSA` / `Talisman` / `Immortal`).
 */
export function buyCampaignAShopRarity(run, rarity, cardsData) {
  assertShopReady(run);
  const costs = run.config.campaign.shopCosts;
  const costMap = {
    Prime: costs.buyRarityPrime,
    EUSA: costs.buyRarityEusa,
    Talisman: costs.buyRarityTalisman,
    Immortal: costs.buyRarityImmortal,
  };
  const cost = costMap[rarity];
  if (cost === undefined) {
    throw new Error(`Unsupported Training Shop rarity: "${rarity}"`);
  }
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points for ${rarity} pack (have ${run.bucsPoints})`);
  }

  const { cards, cardsById } = indexCards(cardsData);
  const squadPlayerIds = getAllSquadPlayerIds(run, cardsById);
  const draw = drawRandomPoolCards({
    cards,
    pool: run.pool,
    count: 1,
    excludePlayerIds: squadPlayerIds,
    rarity,
    rngState: run.rngState,
  });
  if (draw.cardIds.length === 0) {
    throw new Error(`No ${rarity} cards available in ${run.pool} pool`);
  }

  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    pendingShopAction: {
      type: "rarity_placement",
      rarity,
      candidateCardId: draw.cardIds[0],
      candidateIsGk: Boolean(cardsById.get(draw.cardIds[0])?.isGK),
    },
    rngState: draw.rngState,
  };
}

/**
 * Buy Drill 3: Chemistry Drill — add a permanent run-only Tier 3 link between two squad players.
 */
export function buyCampaignAShopChemistryDrill(run, playerIdA, playerIdB) {
  assertShopReady(run);
  const cost = run.config.campaign.shopCosts.chemistryDrill;
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points for Chemistry Drill (have ${run.bucsPoints})`);
  }
  if (!playerIdA || !playerIdB || playerIdA === playerIdB) {
    throw new Error("Chemistry Drill requires two distinct squad players");
  }
  const key = getPairKey(playerIdA, playerIdB);
  if (run.runLinks[key]) {
    throw new Error("Those two players already have a Chemistry Drill run link");
  }

  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    runLinks: {
      ...run.runLinks,
      [key]: run.config.campaign.chemistryDrillTier,
    },
    shopPurchasesThisVisit: [
      ...run.shopPurchasesThisVisit,
      { type: "chemistry_drill", pairKey: key, cost },
    ],
  };
}

/**
 * Buy Drill 4: Bench Upgrade — re-roll a bench sub via a 1-of-3 choice.
 */
export function buyCampaignAShopBenchUpgrade(run, benchCardId, cardsData) {
  assertShopReady(run);
  const cost = run.config.campaign.shopCosts.benchUpgrade;
  if (run.bucsPoints < cost) {
    throw new Error(`Need ${cost} BUCS Points for Bench Upgrade (have ${run.bucsPoints})`);
  }
  if (!run.benchIds.includes(benchCardId)) {
    throw new Error(`Card ${benchCardId} is not on your bench`);
  }

  const { cards, cardsById } = indexCards(cardsData);
  const squadPlayerIds = getAllSquadPlayerIds(run, cardsById);
  const outfieldPool = cards.filter((c) => !c.isGK || c.isHybridGK);
  const draw = drawRandomPoolCards({
    cards: outfieldPool,
    pool: run.pool,
    count: 3,
    excludePlayerIds: squadPlayerIds,
    rngState: run.rngState,
  });
  if (draw.cardIds.length === 0) {
    throw new Error("No eligible bench upgrade players available in pool");
  }

  return {
    ...run,
    bucsPoints: run.bucsPoints - cost,
    pendingShopAction: {
      type: "bench_upgrade_pick",
      benchCardId,
      offerCardIds: draw.cardIds,
    },
    rngState: draw.rngState,
  };
}

/**
 * Resolve a pending Training Shop choice (`respin_choice`, `rarity_placement`, or `bench_upgrade_pick`).
 */
export function resolveCampaignAShopAction(run, resolution = {}) {
  const pending = run.pendingShopAction;
  if (!pending) {
    throw new Error("No pending Training Shop action to resolve");
  }

  let starterIds = [...run.starterIds];
  let benchIds = [...run.benchIds];
  let logItem = null;

  let nextGkId = getGkCardId(run);
  const replaceInSquad = (oldId, newId) => {
    const sIdx = starterIds.indexOf(oldId);
    if (sIdx >= 0) {
      starterIds[sIdx] = newId;
      if (oldId === nextGkId) nextGkId = newId;
      return true;
    }
    const bIdx = benchIds.indexOf(oldId);
    if (bIdx >= 0) {
      benchIds[bIdx] = newId;
      return true;
    }
    return false;
  };

  if (pending.type === "respin_choice") {
    const swap = resolution.decision === "swap";
    if (swap) {
      replaceInSquad(pending.targetCardId, pending.candidateCardId);
    }
    logItem = {
      type: "respin_player",
      decision: swap ? "swap" : "keep",
      targetCardId: pending.targetCardId,
      candidateCardId: pending.candidateCardId,
    };
  } else if (pending.type === "rarity_placement") {
    if (!resolution.discard && resolution.replaceCardId) {
      if (resolution.replaceCardId === getGkCardId(run) && !pending.candidateIsGk) {
        throw new Error("Goalkeeper slot can only be replaced by a goalkeeper");
      }
      const ok = replaceInSquad(resolution.replaceCardId, pending.candidateCardId);
      if (!ok) {
        throw new Error(`Card ${resolution.replaceCardId} not found in squad`);
      }
      logItem = {
        type: "buy_rarity",
        rarity: pending.rarity,
        placedCardId: pending.candidateCardId,
        replacedCardId: resolution.replaceCardId,
      };
    } else {
      logItem = {
        type: "buy_rarity",
        rarity: pending.rarity,
        discardedCardId: pending.candidateCardId,
      };
    }
  } else if (pending.type === "bench_upgrade_pick") {
    if (!resolution.keep && resolution.pickedCardId) {
      if (!pending.offerCardIds.includes(resolution.pickedCardId)) {
        throw new Error(`Card ${resolution.pickedCardId} is not in the Bench Upgrade offer`);
      }
      replaceInSquad(pending.benchCardId, resolution.pickedCardId);
      logItem = {
        type: "bench_upgrade",
        replacedCardId: pending.benchCardId,
        pickedCardId: resolution.pickedCardId,
      };
    } else {
      logItem = {
        type: "bench_upgrade",
        keptCardId: pending.benchCardId,
      };
    }
  }

  return {
    ...run,
    starterIds,
    benchIds,
    gkCardId: nextGkId,
    pendingShopAction: null,
    shopPurchasesThisVisit: [...run.shopPurchasesThisVisit, logItem],
  };
}

/**
 * Exit Training Shop and move to the next scheduled Match node.
 */
export function leaveCampaignATrainingShop(run) {
  assertShopReady(run);
  const nextNodeIdx = run.nodeIndex + 1;
  const nextNode = run.calendar.nodes[nextNodeIdx];
  if (!nextNode) {
    throw new Error("No calendar node after Training Shop");
  }

  return {
    ...run,
    nodeIndex: nextNodeIdx,
    currentDay: nextNode.day,
    matchIndex: nextNode.matchIndex,
    shopPurchasesThisVisit: [],
    phase: "pre_match",
  };
}

/**
 * Resolve Wednesday Social before Match 6:
 * - `"skip"`: pay BUCS Points (`socialSkipCost`) to protect squad
 * - `"attend"`: lose 1 random squad player and auto-respin into a replacement (Max 1 copy/playerId)
 */
export function resolveCampaignASocial(run, decision, cardsData) {
  if (run.phase !== "social") {
    throw new Error(`Wednesday Social is only active in phase "social", not "${run.phase}"`);
  }
  const nextNodeIdx = run.nodeIndex + 1;
  const nextNode = run.calendar.nodes[nextNodeIdx];
  const skipCost = run.config.campaign.socialSkipCost;

  if (decision === "skip") {
    if (run.bucsPoints < skipCost) {
      throw new Error(`Need ${skipCost} BUCS Points to skip Wednesday Social (have ${run.bucsPoints})`);
    }
    return {
      ...run,
      bucsPoints: run.bucsPoints - skipCost,
      nodeIndex: nextNodeIdx,
      currentDay: nextNode.day,
      matchIndex: nextNode.matchIndex,
      lastSocialOutcome: {
        decision: "skip",
        costPaid: skipCost,
        lostCardId: null,
        replacementCardId: null,
      },
      phase: "pre_match",
    };
  }

  if (decision === "attend") {
    const { cards, cardsById } = indexCards(cardsData);
    // Locked GK cannot be removed by Wednesday Social
    const gkId = getGkCardId(run);
    const removableSquad = [...run.starterIds.filter((id) => id !== gkId), ...run.benchIds];
    const pick = pickRandom(removableSquad, run.rngState);
    const lostCardId = pick.item;
    const squadPlayerIds = getAllSquadPlayerIds(run, cardsById);
    const outfieldPool = cards.filter((c) => !c.isGK || c.isHybridGK);

    const draw = drawRandomPoolCards({
      cards: outfieldPool,
      pool: run.pool,
      count: 1,
      excludePlayerIds: squadPlayerIds,
      rngState: pick.rngState,
    });
    if (draw.cardIds.length === 0) {
      throw new Error("No eligible replacement available for Wednesday Social");
    }
    const replacementCardId = draw.cardIds[0];

    const starterIds = run.starterIds.map((id) => (id === lostCardId ? replacementCardId : id));
    const benchIds = run.benchIds.map((id) => (id === lostCardId ? replacementCardId : id));

    return {
      ...run,
      starterIds,
      benchIds,
      nodeIndex: nextNodeIdx,
      currentDay: nextNode.day,
      matchIndex: nextNode.matchIndex,
      lastSocialOutcome: {
        decision: "attend",
        costPaid: 0,
        lostCardId,
        replacementCardId,
      },
      phase: "pre_match",
      rngState: draw.rngState,
    };
  }

  throw new Error(`Invalid Wednesday Social decision "${decision}"`);
}

/**
 * Dev helper: fast-forward / auto-win the current Campaign A match (for Sandbox testing).
 */
export function devAutoWinCampaignAMatch(run, cardsData, chemistryData) {
  let curr = run;
  if (curr.phase === "draft") {
    curr = autoDraftCampaignA(curr, cardsData);
  }
  if (curr.phase === "training") {
    if (curr.pendingShopAction) {
      curr = resolveCampaignAShopAction(curr, { decision: "keep", keep: true, discard: true });
    }
    curr = leaveCampaignATrainingShop(curr);
  }
  if (curr.phase === "social") {
    const canSkip = curr.bucsPoints >= curr.config.campaign.socialSkipCost;
    curr = resolveCampaignASocial(curr, canSkip ? "skip" : "attend", cardsData);
  }
  if (curr.phase === "post_match") {
    if (curr.pendingPostWinSpin?.status === "spun") {
      curr = resolveCampaignAPostWinSpin(curr, { skip: true });
    }
    curr = advanceCampaignAFromPostMatch(curr);
  }
  if (curr.phase === "pre_match") {
    curr = startCampaignAMatch(curr, cardsData, chemistryData);
  }
  if (curr.phase !== "in_match" || !curr.activeMatch) {
    return curr;
  }

  const fixture = curr.ladder[curr.matchIndex];
  const { statMeta } = indexCards(cardsData);
  let m = curr.activeMatch;
  if (m.phase === "choose_powerup" && !m.powerUpPicks?.A) {
    m = choosePowerUp(m, "A", m.powerUpOffers.A[0], cardsData, chemistryData);
    m = advanceMatchAiIfNeeded(m, fixture.aiDifficulty, cardsData, chemistryData);
  }
  if (m.phase === "arrange_deck") {
    m = lockDeckOrder(m, "A", cardsData, chemistryData);
    m = advanceMatchAiIfNeeded(m, fixture.aiDifficulty, cardsData, chemistryData);
  }
  let guard = 0;
  while (m.phase !== "finished" && guard < 40) {
    guard += 1;
    if (m.currentRound?.pendingTimeout?.player === "A") {
      m = resolveTimeoutCategory(m, "A", m.currentRound.pendingTimeout.options[0]);
    }
    if (m.currentRound?.pendingOneFiveTeam?.player === "A") {
      m = resolveOneFiveTeamPick(m, "A", m.currentRound.pendingOneFiveTeam.offerCardIds[0], cardsData);
    }
    if (m.phase === "choose_category") {
      if (m.currentRound.picker === "A") {
        // Pick strongest category for A
        const opts = m.currentRound.categoryOptions;
        m = chooseCategory(m, "A", opts[0]);
      } else {
        m = stepAiTurn(m, "B", cardsData, chemistryData, fixture.aiDifficulty);
      }
    }
    if (m.phase === "select_cards") {
      if (m.currentRound.picks.B === null) {
        m = stepAiTurn(m, "B", cardsData, chemistryData, fixture.aiDifficulty);
      }
      if (m.phase === "select_cards" && m.currentRound.picks.A === null) {
        // Pick A's card with best chance in current category for Dev Auto-Win
        const { cardsById } = indexCards(cardsData);
        const cat = m.currentRound.category;
        const dir = statMeta[cat]?.direction || "higher";
        const sortedA = [...m.handA].sort((id1, id2) => {
          const v1 = cardsById.get(id1)?.stats?.[cat];
          const v2 = cardsById.get(id2)?.stats?.[cat];
          if (v1 === null || v1 === undefined) return 1;
          if (v2 === null || v2 === undefined) return -1;
          return dir === "lower" ? v1 - v2 : v2 - v1;
        });
        m = playCard(m, "A", sortedA[0], cardsData, chemistryData);
      }
    }
  }

  // Ensure Dev Auto-Win always finishes as a win for testing progression
  if (m.phase === "finished" && m.winner !== "A") {
    m = {
      ...m,
      winner: "A",
      score: { A: m.targetWins, B: Math.min(m.targetWins - 1, m.score.B) },
    };
  }
  return finalizeCampaignAMatch(curr, m, cardsData, chemistryData);
}

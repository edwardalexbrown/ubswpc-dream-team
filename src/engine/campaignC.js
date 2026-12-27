/**
 * Campaign C: Daily Challenge Match (Best-of-7 quick Blind Draft vs rotating themed Bristol squad, 1/day).
 * Pure JS with zero DOM or network dependencies.
 */

import { mergeConfig } from "./config.js";
import { normalizeSeed, pickRandom } from "./rng.js";
import { createBlindDraftState, pickDraftCandidate } from "./draft.js";
import {
  indexCards,
  createMatch,
  setDeckOrder,
  lockDeckOrder,
  choosePowerUp,
  chooseCategory,
  playCard,
  activatePowerUp,
  resolveTimeoutCategory,
  resolveOneFiveTeamPick,
} from "./match.js";
import { stepAiTurn } from "./ai.js";
import {
  formatDayKey,
  getDailyFeaturedSquad,
  computeSquadForecast,
  compareSquadForecasts,
} from "./campaignData.js";

/**
 * Evaluate the 4-tier Best-of-7 Daily Challenge reward:
 * - Dominant Win (4-0 / 4-1): +3 Keys + 1 Bonus Pack
 * - Standard Win (4-2 / 4-3): +3 Keys
 * - Close Loss (3-4): 1 Consolation Pack
 * - Heavy Loss (0-4 / 1-4 / 2-4): None
 */
export function evaluateDailyReward(scoreA, scoreB) {
  if (scoreA === 4 && scoreB <= 1) {
    return {
      tier: "dominant_win",
      label: "Dominant Win (4–0 / 4–1)",
      keys: 3,
      packs: 1,
      packType: "Bonus Pack",
    };
  }
  if (scoreA === 4 && (scoreB === 2 || scoreB === 3)) {
    return {
      tier: "standard_win",
      label: "Standard Win (4–2 / 4–3)",
      keys: 3,
      packs: 0,
      packType: null,
    };
  }
  if (scoreA === 3 && scoreB === 4) {
    return {
      tier: "close_loss",
      label: "Close Loss (3–4)",
      keys: 0,
      packs: 1,
      packType: "Consolation Pack",
    };
  }
  return {
    tier: "heavy_loss",
    label: "Heavy Loss (0–4 / 1–4 / 2–4)",
    keys: 0,
    packs: 0,
    packType: null,
  };
}

/**
 * Return today's Daily Challenge preview, featured squad forecast, and claim status.
 */
export function getDailyChallengePreview(
  dayKey,
  dailyClaims = {},
  cardsData,
  chemistryData,
  rawConfig
) {
  const cleanDay = formatDayKey(dayKey);
  const featured = getDailyFeaturedSquad(cleanDay, cardsData, chemistryData, rawConfig);
  const claim = dailyClaims?.[cleanDay] || null;
  return {
    dayKey: cleanDay,
    featured,
    claim,
    canAttempt: !claim?.attempted,
  };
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

function finalizeDailyMatch(run, finishedMatch, cardsData, chemistryData) {
  const reward = evaluateDailyReward(finishedMatch.score.A, finishedMatch.score.B);
  const playerForecast = computeSquadForecast(
    finishedMatch.initialDeckA,
    cardsData,
    chemistryData,
    run.config
  );
  const comparison = compareSquadForecasts(playerForecast, run.featured.forecast);

  const claimRecord = {
    dayKey: run.dayKey,
    attempted: true,
    completed: true,
    squadId: run.featured.id,
    squadName: run.featured.name,
    winner: finishedMatch.winner,
    score: { ...finishedMatch.score },
    reward,
  };

  return {
    run: {
      ...run,
      activeMatch: finishedMatch,
      phase: "finished",
      status: finishedMatch.winner === "A" ? "won" : "lost",
      reward,
      comparison,
      rngState: finishedMatch.rngState,
    },
    claimRecord,
  };
}

/**
 * Start today's Daily Challenge Match (enforcing 1 attempt per dayKey).
 */
export function startDailyChallenge({
  dayKey,
  dailyClaims = {},
  cardsData,
  chemistryData,
  seed,
  config: rawConfig,
}) {
  const config = mergeConfig(rawConfig);
  const cleanDay = formatDayKey(dayKey);
  if (dailyClaims?.[cleanDay]?.attempted) {
    throw new Error(`Daily Challenge already attempted for ${cleanDay} (1 attempt/day).`);
  }

  const featured = getDailyFeaturedSquad(cleanDay, cardsData, chemistryData, config);
  const { cards } = indexCards(cardsData);
  const normSeed = normalizeSeed(seed ?? `daily-player|${cleanDay}`);

  const draftState = createBlindDraftState({
    cards,
    pool: featured.pool,
    deckSize: featured.deckSize,
    seed: normSeed,
    config,
    offerSize: 2,
    guaranteeGk: true,
  });

  const claimRecord = {
    dayKey: cleanDay,
    attempted: true,
    completed: false,
    squadId: featured.id,
    squadName: featured.name,
    winner: null,
    score: null,
    reward: null,
  };

  return {
    run: {
      campaignType: "C",
      dayKey: cleanDay,
      featured,
      config,
      draftState,
      playerDeckIds: [],
      activeMatch: null,
      reward: null,
      comparison: null,
      phase: "draft", // "draft" | "in_match" | "finished"
      status: "active",
      rngState: draftState.rngState,
    },
    claimRecord,
    updatedClaims: {
      ...dailyClaims,
      [cleanDay]: claimRecord,
    },
  };
}

/**
 * Pick 1 candidate in the Daily Challenge Bo7 Blind Draft. Automatically launches match on 7th pick.
 */
export function pickDailyDraftCard(run, cardId, cardsData, chemistryData) {
  if (run.phase !== "draft" || !run.draftState) {
    throw new Error(`Cannot pick Daily Challenge draft card in phase "${run.phase}"`);
  }
  const { cards } = indexCards(cardsData);
  const nextDraft = pickDraftCandidate(run.draftState, cardId, cards, run.config);

  if (!nextDraft.complete) {
    return {
      ...run,
      draftState: nextDraft,
      rngState: nextDraft.rngState,
    };
  }

  let match = createMatch({
    mode: "campaign_c_daily",
    deckSize: run.featured.deckSize,
    pool: run.featured.pool,
    deckA: nextDraft.pickedIds,
    deckB: run.featured.deckIds,
    cardsData,
    chemistry: chemistryData,
    seed: (nextDraft.rngState + 907) >>> 0,
    config: run.config,
  });
  match = advanceMatchAiIfNeeded(match, run.featured.aiDifficulty, cardsData, chemistryData);

  return {
    ...run,
    draftState: nextDraft,
    playerDeckIds: [...nextDraft.pickedIds],
    activeMatch: match,
    phase: "in_match",
    rngState: match.rngState,
  };
}

/**
 * Auto-complete remaining picks in the Daily Challenge Blind Draft.
 */
export function autoDraftDailyChallenge(run, cardsData, chemistryData) {
  let next = run;
  while (next.phase === "draft" && next.draftState && !next.draftState.complete) {
    const pick = pickRandom(next.draftState.currentOffer, next.rngState);
    next = pickDailyDraftCard(
      { ...next, rngState: pick.rngState },
      pick.item,
      cardsData,
      chemistryData
    );
  }
  return next;
}

/**
 * Reorder Player A's straight-row hand during pre-battle `arrange_deck` in Campaign C Daily Challenge.
 */
export function setDailyDeckOrder(run, orderedCardIds) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  return {
    ...run,
    activeMatch: setDeckOrder(run.activeMatch, "A", orderedCardIds),
  };
}

/**
 * Lock Player A's deck order during `arrange_deck` in Campaign C and advance AI/Round 1.
 */
export function lockDailyDeckOrder(run, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  let nextMatch = lockDeckOrder(run.activeMatch, "A", cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, run.featured.aiDifficulty, cardsData, chemistryData);
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Choose 1 of 2 offered pre-game power-ups in Campaign C Daily Challenge and advance AI/Round 1.
 */
export function chooseDailyPowerUp(run, powerUpId, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  let nextMatch = choosePowerUp(run.activeMatch, "A", powerUpId, cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, run.featured.aiDifficulty, cardsData, chemistryData);
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Choose round category in an active Daily Challenge match.
 */
export function chooseDailyCategory(run, statKey, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  let nextMatch = chooseCategory(run.activeMatch, "A", statKey);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, run.featured.aiDifficulty, cardsData, chemistryData);
  if (nextMatch.phase === "finished") {
    return finalizeDailyMatch(run, nextMatch, cardsData, chemistryData);
  }
  return {
    run: {
      ...run,
      activeMatch: nextMatch,
    },
    claimRecord: null,
  };
}

/**
 * Play a card in an active Daily Challenge match.
 */
export function playDailyCard(run, cardId, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  let nextMatch = playCard(run.activeMatch, "A", cardId, cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, run.featured.aiDifficulty, cardsData, chemistryData);
  if (nextMatch.phase === "finished") {
    return finalizeDailyMatch(run, nextMatch, cardsData, chemistryData);
  }
  return {
    run: {
      ...run,
      activeMatch: nextMatch,
    },
    claimRecord: null,
  };
}

/**
 * Activate a power-up for Player A during an active Campaign C Daily Challenge match.
 */
export function useDailyPowerUp(run, powerUpId, payload, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  return {
    ...run,
    activeMatch: activatePowerUp(run.activeMatch, "A", powerUpId, payload, cardsData, chemistryData),
  };
}

/**
 * Resolve Player A's pending Timeout category choice in Campaign C.
 */
export function resolveDailyTimeout(run, statKey) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  return {
    ...run,
    activeMatch: resolveTimeoutCategory(run.activeMatch, "A", statKey),
  };
}

/**
 * Resolve Player A's pending 1.5s Team blind-draft pick in Campaign C.
 */
export function resolveDailyOneFivePick(run, chosenCardId, cardsData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Daily Challenge match");
  }
  return {
    ...run,
    activeMatch: resolveOneFiveTeamPick(run.activeMatch, "A", chosenCardId, cardsData),
  };
}

/**
 * Dev helper: immediately finish an active/draft Daily Challenge with an exact Bo7 score
 * to verify all 4 reward tiers in the Dev Sandbox.
 */
export function devFinishDailyWithScore(run, scoreA, scoreB, cardsData, chemistryData) {
  let curr = run;
  if (curr.phase === "draft") {
    curr = autoDraftDailyChallenge(curr, cardsData, chemistryData);
  }
  const finishedMatch = {
    ...curr.activeMatch,
    phase: "finished",
    winner: scoreA > scoreB ? "A" : "B",
    score: { A: scoreA, B: scoreB },
    currentRound: null,
  };
  return finalizeDailyMatch(curr, finishedMatch, cardsData, chemistryData);
}

/**
 * Campaign B: Collection Campaign (6-game Bo5 sudden-death run using owned collection).
 * Pure JS with zero DOM or network dependencies.
 */

import { mergeConfig } from "./config.js";
import { normalizeSeed, pickRandom } from "./rng.js";
import { filterPool, createBlindDraftState, pickDraftCandidate } from "./draft.js";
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
  buildHistoricLadder,
  computeSquadForecast,
  compareSquadForecasts,
} from "./campaignData.js";

/**
 * Validate Collection Campaign entry requirements:
 * - >= 20 distinct owned playerIds overall
 * - >= 5 distinct owned playerIds in the chosen pool
 */
export function validateCollectionCampaignEligibility(
  ownedCardIds,
  cardsData,
  pool = "Mixed",
  rawConfig
) {
  const config = mergeConfig(rawConfig);
  const { cardsById } = indexCards(cardsData);
  const minPlayers = config.campaign.campaignBMinOwnedPlayers;
  const deckSize = config.campaign.campaignBDeckSize;

  const ownedCards = [];
  const allPlayerIds = new Set();
  const seenCardIds = new Set();

  for (const cid of ownedCardIds || []) {
    if (seenCardIds.has(cid)) continue;
    const card = cardsById.get(cid);
    if (!card) continue;
    seenCardIds.add(cid);
    ownedCards.push(card);
    allPlayerIds.add(card.playerId);
  }

  const poolOwnedCards = filterPool(ownedCards, pool);
  const poolPlayerIds = new Set(poolOwnedCards.map((c) => c.playerId));
  const errors = [];

  if (allPlayerIds.size < minPlayers) {
    errors.push(
      `Collection Campaign requires at least ${minPlayers} distinct owned players (currently ${allPlayerIds.size}).`
    );
  }
  if (poolPlayerIds.size < deckSize) {
    errors.push(
      `Need at least ${deckSize} distinct owned players in the ${pool} pool to draft a 5-card team (currently ${poolPlayerIds.size}).`
    );
  }

  return {
    ok: errors.length === 0,
    errors,
    ownedCardCount: ownedCards.length,
    ownedPlayerCount: allPlayerIds.size,
    poolPlayerCount: poolPlayerIds.size,
  };
}

function getOwnedCardObjects(ownedCardIds, cardsById) {
  const seen = new Set();
  const list = [];
  for (const cid of ownedCardIds || []) {
    if (seen.has(cid)) continue;
    const card = cardsById.get(cid);
    if (card) {
      seen.add(cid);
      list.push(card);
    }
  }
  return list;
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

function finalizeCampaignBMatch(run, finishedMatch, cardsData, chemistryData) {
  const fixture = run.ladder[run.matchIndex];
  const won = finishedMatch.winner === "A";
  const playerForecast = computeSquadForecast(
    run.activeTeamIds,
    cardsData,
    chemistryData,
    run.config
  );
  const comparison = compareSquadForecasts(playerForecast, fixture.forecast);

  const summary = {
    matchNumber: fixture.matchNumber,
    draftBlock: run.draftBlock,
    opponentName: fixture.name,
    aiDifficulty: fixture.aiDifficulty,
    winner: finishedMatch.winner,
    won,
    score: { ...finishedMatch.score },
    comparison,
  };

  if (!won) {
    return {
      ...run,
      activeMatch: finishedMatch,
      phase: "finished",
      status: "lost",
      lastMatchSummary: summary,
      lastRewardDelta: { keys: 0, packs: 0 },
      history: [...run.history, summary],
      rngState: finishedMatch.rngState,
    };
  }

  const nextWins = run.wins + 1;
  const allCleared = nextWins >= run.ladder.length;
  const rewardKeys = allCleared ? run.config.campaign.campaignBRewardKeys : 0;

  if (allCleared) {
    return {
      ...run,
      activeMatch: finishedMatch,
      wins: nextWins,
      phase: "finished",
      status: "won",
      lastMatchSummary: summary,
      lastRewardDelta: { keys: rewardKeys, packs: 0 },
      rewardsEarned: { keys: run.rewardsEarned.keys + rewardKeys },
      history: [...run.history, summary],
      rngState: finishedMatch.rngState,
    };
  }

  return {
    ...run,
    activeMatch: finishedMatch,
    wins: nextWins,
    phase: "post_match",
    lastMatchSummary: summary,
    lastRewardDelta: { keys: 0, packs: 0 },
    history: [...run.history, summary],
    rngState: finishedMatch.rngState,
  };
}

/**
 * Create a new Collection Campaign run (6 Best-of-5 matches, 3 1-of-2 collection drafts).
 */
export function createCampaignBRun({
  ownedCardIds,
  pool = "Mixed",
  cardsData,
  chemistryData,
  seed = 2026,
  config: rawConfig,
}) {
  const config = mergeConfig(rawConfig);
  const check = validateCollectionCampaignEligibility(ownedCardIds, cardsData, pool, config);
  if (!check.ok) {
    throw new Error(check.errors.join(" "));
  }

  const { cardsById } = indexCards(cardsData);
  const ownedCards = getOwnedCardObjects(ownedCardIds, cardsById);
  const normSeed = normalizeSeed(seed);
  const deckSize = config.campaign.campaignBDeckSize;

  const ladder = buildHistoricLadder({
    pool,
    deckSize,
    cardsData,
    chemistryData,
    seed: (normSeed + 701) >>> 0,
    config,
  });

  // 5 random 1-of-2 choices from owned collection (no guaranteed GK)
  const draftState = createBlindDraftState({
    cards: ownedCards,
    pool,
    deckSize,
    seed: normSeed,
    config,
    offerSize: 2,
    guaranteeGk: false,
  });

  return {
    campaignType: "B",
    pool,
    seed: normSeed,
    config,
    ownedCardIds: ownedCards.map((c) => c.id),
    ladder,
    matchIndex: 0,
    wins: 0,
    draftBlock: 1,
    activeTeamIds: [],
    draftState,
    activeMatch: null,
    lastMatchSummary: null,
    lastRewardDelta: null,
    rewardsEarned: { keys: 0 },
    history: [],
    phase: "draft", // "draft" | "pre_match" | "in_match" | "post_match" | "finished"
    status: "active", // "active" | "won" | "lost"
    rngState: draftState.rngState,
  };
}

/**
 * Pick 1 of 2 candidates from the player's collection during a Campaign B draft block.
 */
export function pickCampaignBDraftCard(run, cardId, cardsData) {
  if (run.phase !== "draft" || !run.draftState) {
    throw new Error(`Cannot pick Campaign B draft card in phase "${run.phase}"`);
  }
  const { cardsById } = indexCards(cardsData);
  const ownedCards = getOwnedCardObjects(run.ownedCardIds, cardsById);
  const nextDraft = pickDraftCandidate(run.draftState, cardId, ownedCards, run.config);

  if (!nextDraft.complete) {
    return {
      ...run,
      draftState: nextDraft,
      rngState: nextDraft.rngState,
    };
  }

  return {
    ...run,
    activeTeamIds: [...nextDraft.pickedIds],
    draftState: nextDraft,
    phase: "pre_match",
    rngState: nextDraft.rngState,
  };
}

/**
 * Auto-complete remaining picks in the current Campaign B 1-of-2 draft.
 */
export function autoDraftCampaignB(run, cardsData) {
  let next = run;
  while (next.phase === "draft" && next.draftState && !next.draftState.complete) {
    const pick = pickRandom(next.draftState.currentOffer, next.rngState);
    next = pickCampaignBDraftCard({ ...next, rngState: pick.rngState }, pick.item, cardsData);
  }
  return next;
}

/**
 * Return pre-match Scouting Forecast for the current Campaign B fixture.
 */
export function getCampaignBScoutingForecast(run, cardsData, chemistryData) {
  const fixture = run.ladder[run.matchIndex];
  if (!fixture) return null;
  const playerForecast = computeSquadForecast(
    run.activeTeamIds,
    cardsData,
    chemistryData,
    run.config
  );
  return {
    fixture,
    comparison: compareSquadForecasts(playerForecast, fixture.forecast),
  };
}

/**
 * Start the next Best-of-5 match in Campaign B.
 */
export function startCampaignBMatch(run, cardsData, chemistryData) {
  if (run.phase !== "pre_match") {
    throw new Error(`Cannot start Campaign B match in phase "${run.phase}"`);
  }
  const fixture = run.ladder[run.matchIndex];
  let match = createMatch({
    mode: "campaign_b",
    deckSize: run.config.campaign.campaignBDeckSize,
    pool: run.pool,
    deckA: run.activeTeamIds,
    deckB: fixture.deckIds,
    cardsData,
    chemistry: chemistryData,
    seed: (run.rngState + fixture.matchNumber * 131) >>> 0,
    config: run.config,
  });

  match = advanceMatchAiIfNeeded(match, fixture.aiDifficulty, cardsData, chemistryData);
  return {
    ...run,
    activeMatch: match,
    phase: "in_match",
  };
}

/**
 * Reorder Player A's straight-row hand during pre-battle `arrange_deck` in Campaign B.
 */
export function setCampaignBDeckOrder(run, orderedCardIds) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
  }
  return {
    ...run,
    activeMatch: setDeckOrder(run.activeMatch, "A", orderedCardIds),
  };
}

/**
 * Lock Player A's deck order during `arrange_deck` in Campaign B and advance AI/Round 1.
 */
export function lockCampaignBDeckOrder(run, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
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
 * Choose 1 of 2 offered pre-game power-ups in Campaign B and advance AI/Round 1.
 */
export function chooseCampaignBPowerUp(run, powerUpId, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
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
 * Choose round category in Campaign B match.
 */
export function chooseCampaignBCategory(run, statKey, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
  }
  const fixture = run.ladder[run.matchIndex];
  let nextMatch = chooseCategory(run.activeMatch, "A", statKey);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, fixture.aiDifficulty, cardsData, chemistryData);
  if (nextMatch.phase === "finished") {
    return finalizeCampaignBMatch(run, nextMatch, cardsData, chemistryData);
  }
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Play a card in Campaign B match.
 */
export function playCampaignBCard(run, cardId, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
  }
  const fixture = run.ladder[run.matchIndex];
  let nextMatch = playCard(run.activeMatch, "A", cardId, cardsData, chemistryData);
  nextMatch = advanceMatchAiIfNeeded(nextMatch, fixture.aiDifficulty, cardsData, chemistryData);
  if (nextMatch.phase === "finished") {
    return finalizeCampaignBMatch(run, nextMatch, cardsData, chemistryData);
  }
  return {
    ...run,
    activeMatch: nextMatch,
  };
}

/**
 * Activate a power-up for Player A during an active Campaign B match.
 */
export function useCampaignBPowerUp(run, powerUpId, payload, cardsData, chemistryData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
  }
  return {
    ...run,
    activeMatch: activatePowerUp(run.activeMatch, "A", powerUpId, payload, cardsData, chemistryData),
  };
}

/**
 * Resolve Player A's pending Timeout category choice in Campaign B.
 */
export function resolveCampaignBTimeout(run, statKey) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
  }
  return {
    ...run,
    activeMatch: resolveTimeoutCategory(run.activeMatch, "A", statKey),
  };
}

/**
 * Resolve Player A's pending 1.5s Team blind-draft pick in Campaign B.
 */
export function resolveCampaignBOneFivePick(run, chosenCardId, cardsData) {
  if (run.phase !== "in_match" || !run.activeMatch) {
    throw new Error("No active Campaign B match");
  }
  return {
    ...run,
    activeMatch: resolveOneFiveTeamPick(run.activeMatch, "A", chosenCardId, cardsData),
  };
}

/**
 * Advance after a won Campaign B match:
 * - Every 2 games (after Match 2 & Match 4), start a fresh 5-card 1-of-2 collection draft.
 * - Otherwise advance straight to pre_match for Game 2 of the current draft block.
 */
export function advanceCampaignBFromPostMatch(run, cardsData) {
  if (run.phase !== "post_match") {
    throw new Error(`Cannot advance Campaign B from phase "${run.phase}"`);
  }
  const nextMatchIndex = run.matchIndex + 1;
  const matchesPerDraft = run.config.campaign.campaignBMatchesPerDraft;
  const needsNewDraft = nextMatchIndex % matchesPerDraft === 0;

  if (!needsNewDraft) {
    return {
      ...run,
      matchIndex: nextMatchIndex,
      activeMatch: null,
      phase: "pre_match",
    };
  }

  const { cardsById } = indexCards(cardsData);
  const ownedCards = getOwnedCardObjects(run.ownedCardIds, cardsById);
  const nextDraft = createBlindDraftState({
    cards: ownedCards,
    pool: run.pool,
    deckSize: run.config.campaign.campaignBDeckSize,
    seed: (run.rngState + nextMatchIndex * 313) >>> 0,
    config: run.config,
    offerSize: 2,
    guaranteeGk: false,
  });

  return {
    ...run,
    matchIndex: nextMatchIndex,
    draftBlock: run.draftBlock + 1,
    activeTeamIds: [],
    draftState: nextDraft,
    activeMatch: null,
    phase: "draft",
    rngState: nextDraft.rngState,
  };
}

/**
 * Dev helper: fast-forward / auto-win the current Campaign B match.
 */
export function devAutoWinCampaignBMatch(run, cardsData, chemistryData) {
  let curr = run;
  if (curr.phase === "post_match") {
    curr = advanceCampaignBFromPostMatch(curr, cardsData);
  }
  if (curr.phase === "draft") {
    curr = autoDraftCampaignB(curr, cardsData);
  }
  if (curr.phase === "pre_match") {
    curr = startCampaignBMatch(curr, cardsData, chemistryData);
  }
  if (curr.phase !== "in_match" || !curr.activeMatch) {
    return curr;
  }

  const fixture = curr.ladder[curr.matchIndex];
  const { cardsById, statMeta } = indexCards(cardsData);
  let m = curr.activeMatch;
  if (m.phase === "arrange_deck") {
    m = lockDeckOrder(m, "A", cardsData, chemistryData);
    m = advanceMatchAiIfNeeded(m, fixture.aiDifficulty, cardsData, chemistryData);
  }
  if (m.phase === "choose_powerup" && !m.powerUpPicks?.A) {
    m = choosePowerUp(m, "A", m.powerUpOffers.A[0], cardsData, chemistryData);
    m = advanceMatchAiIfNeeded(m, fixture.aiDifficulty, cardsData, chemistryData);
  }
  let guard = 0;
  while (m.phase !== "finished" && guard < 30) {
    guard += 1;
    if (m.currentRound?.pendingTimeout?.player === "A") {
      m = resolveTimeoutCategory(m, "A", m.currentRound.pendingTimeout.options[0]);
    }
    if (m.currentRound?.pendingOneFiveTeam?.player === "A") {
      m = resolveOneFiveTeamPick(m, "A", m.currentRound.pendingOneFiveTeam.offerCardIds[0], cardsData);
    }
    if (m.phase === "choose_category") {
      if (m.currentRound.picker === "A") {
        m = chooseCategory(m, "A", m.currentRound.categoryOptions[0]);
      } else {
        m = stepAiTurn(m, "B", cardsData, chemistryData, fixture.aiDifficulty);
      }
    }
    if (m.phase === "select_cards") {
      if (m.currentRound.picks.B === null) {
        m = stepAiTurn(m, "B", cardsData, chemistryData, fixture.aiDifficulty);
      }
      if (m.phase === "select_cards" && m.currentRound.picks.A === null) {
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

  if (m.phase === "finished" && m.winner !== "A") {
    m = {
      ...m,
      winner: "A",
      score: { A: m.targetWins, B: Math.min(m.targetWins - 1, m.score.B) },
    };
  }
  return finalizeCampaignBMatch(curr, m, cardsData, chemistryData);
}

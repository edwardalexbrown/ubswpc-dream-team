/**
 * Local AI opponent for Head-to-Head & Solo Campaigns
 * ("random", "club_knowledge", "optimal", "campaign_easy", "campaign_medium", "campaign_hard").
 */

import { configForSide } from "./config.js";
import { pickRandom, nextRandom } from "./rng.js";
import {
  evaluateHandChemistry,
  optimizeDeckOrder,
  computeBattleScore,
  compareBattleScores,
  isAnchorCard,
} from "./chemistry.js";
import {
  indexCards,
  setDeckOrder,
  lockDeckOrder,
  choosePowerUp,
  chooseCategory,
  playCard,
  activatePowerUp,
  resolveTimeoutCategory,
  resolveOneFiveTeamPick,
  getEffectiveBattleStat,
} from "./match.js";
import {
  isCategoryHiddenFrom,
  getEffectiveDirection,
  chooseAiPowerUpDraft,
  chooseAiPowerUpDecision,
  chooseAiTimeoutCategory,
  chooseAiOneFivePick,
  compareAgainstRevealedScore,
} from "./powerups.js";

function sideConfig(state, side) {
  return {
    ...configForSide(state.config, side),
    chairmanCardIds: [...(state.chairmanCardIds?.[side] || [])],
  };
}

function computePercentileScore(val, statKey, cards, direction, { nullWins = false } = {}) {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return nullWins ? 0.98 : -0.15;
  }
  const poolVals = cards
    .map((c) => c.stats?.[statKey])
    .filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  if (poolVals.length === 0) return 0;

  let worseOrEqual = 0;
  for (const pv of poolVals) {
    if (direction === "lower") {
      if (pv >= val) worseOrEqual += 1;
    } else if (pv <= val) {
      worseOrEqual += 1;
    }
  }
  return worseOrEqual / poolVals.length;
}

function getHandScoresForCategory(handCards, statKey, statMeta, chemistry, config, directionOverride = null, state = null) {
  const handEval = evaluateHandChemistry(handCards, chemistry, config);
  const direction = directionOverride || statMeta[statKey]?.direction || "higher";
  return handCards.map((card, idx) => {
    const chem = handEval.cards[idx];
    const raw = getEffectiveBattleStat(card, statKey, state, config);
    const bs = computeBattleScore(raw, statKey, statMeta, chem?.pct || 0, config, {
      effectiveDirection: direction,
    });
    return {
      card,
      chem,
      battleScore: bs.battleScore,
    };
  });
}

function computeBucketAvgPercentile(card, bucket, statMeta, cards) {
  const keys = Object.keys(statMeta || {}).filter((k) => statMeta[k]?.bucket === bucket);
  if (keys.length === 0) return 0.5;
  let sum = 0;
  let count = 0;
  for (const k of keys) {
    const val = card.stats?.[k];
    if (val === null || val === undefined || Number.isNaN(val)) continue;
    sum += computePercentileScore(val, k, cards, statMeta[k]?.direction || "higher");
    count += 1;
  }
  return count > 0 ? sum / count : 0.25;
}

/**
 * Choose a category from `state.currentRound.categoryOptions` for `aiSide`.
 */
export function chooseAiCategory(state, aiSide, cardsData, chemistry, difficulty = "club_knowledge") {
  const options = state.currentRound?.categoryOptions || [];
  if (options.length === 0) {
    throw new Error("No category options available for AI");
  }
  if (options.length === 1 || difficulty === "random" || difficulty === "campaign_easy") {
    const pickSeed = ((state.rngState || 1) ^ ((state.attemptNumber || 1) * 2654435761)) >>> 0;
    return pickRandom(options, pickSeed).item;
  }

  if (difficulty === "campaign_medium") {
    const flipSeed = ((state.rngState || 1) ^ ((state.attemptNumber || 1) * 2654435761)) >>> 0;
    const roll = nextRandom(flipSeed);
    if (roll.value >= 0.55) {
      return pickRandom(options, roll.rngState).item;
    }
  }

  const { cardsById, statMeta, cards } = indexCards(cardsData);
  const aiIds = aiSide === "A" ? state.handA : state.handB;
  const oppIds = aiSide === "A" ? state.handB : state.handA;
  const aiHand = aiIds.map((id) => cardsById.get(id));
  const oppHand = oppIds.map((id) => cardsById.get(id));
  const aiCfg = sideConfig(state, aiSide);
  const oppCfg = sideConfig(state, aiSide === "A" ? "B" : "A");

  let bestCat = options[0];
  let bestVal = -Infinity;

  for (const cat of options) {
    const direction = statMeta[cat]?.direction || "higher";
    let score = 0;
    const aiScored = getHandScoresForCategory(aiHand, cat, statMeta, chemistry, aiCfg, null, state);

    if (difficulty === "optimal") {
      const oppScored = getHandScoresForCategory(oppHand, cat, statMeta, chemistry, oppCfg, null, state);
      const oppScores = oppScored.map((s) => s.battleScore);
      let bestCardWinRate = 0;
      let totalWinRate = 0;
      for (const aiItem of aiScored) {
        const aiScore = aiItem.battleScore;
        let wins = 0;
        for (const os of oppScores) {
          const cmp = compareBattleScores(aiScore, os, direction);
          if (cmp === "A") wins += 1;
          else if (cmp === "tie") wins += 0.5;
        }
        const wr = oppScores.length > 0 ? wins / oppScores.length : 0.5;
        totalWinRate += wr;
        if (wr > bestCardWinRate) bestCardWinRate = wr;
      }
      score = bestCardWinRate * 0.65 + (totalWinRate / Math.max(1, aiHand.length)) * 0.35;
    } else {
      // "club_knowledge", "campaign_medium", "campaign_hard": evaluates ONLY AI's own hand against pool percentiles
      const pcts = aiScored.map((s) =>
        computePercentileScore(s.battleScore, cat, cards, direction)
      );
      const peak = Math.max(...pcts);
      const avg = pcts.reduce((a, b) => a + b, 0) / pcts.length;
      score = peak * 0.6 + avg * 0.4;
    }

    if (score > bestVal) {
      bestVal = score;
      bestCat = cat;
    }
  }

  return bestCat;
}

/**
 * Choose which card to play for `aiSide` in the active round category.
 * Includes collapsing-row lookahead, Empty Vessel respect, Reverse Social handling,
 * Mirror Blocking chem selection, Double Pit lock, and Game of Questions intel.
 */
export function chooseAiCard(state, aiSide, cardsData, chemistry, difficulty = "club_knowledge") {
  const aiIds = aiSide === "A" ? state.handA : state.handB;
  if (aiIds.length === 0) {
    throw new Error("AI has no cards remaining");
  }
  const usedPU = state.currentRound?.powerUpsUsed?.[aiSide];
  if (usedPU?.id === "double_pit" && usedPU.playedCardId && aiIds.includes(usedPU.playedCardId)) {
    return usedPU.playedCardId;
  }
  if (aiIds.length === 1 || difficulty === "random") {
    return pickRandom(aiIds, state.rngState).item;
  }

  const { cardsById, statMeta, cards } = indexCards(cardsData);
  const aiHand = aiIds.map((id) => cardsById.get(id));
  const aiCfg = sideConfig(state, aiSide);
  const aiChemBefore = evaluateHandChemistry(aiHand, chemistry, aiCfg);

  // Mirror Blocking copies opponent's raw stat, so choose highest-chemistry card!
  if (usedPU?.id === "mirror_blocking") {
    let bestId = aiIds[0];
    let bestChem = -1;
    for (let i = 0; i < aiHand.length; i += 1) {
      const tier = aiChemBefore.cards[i]?.tier ?? 0;
      if (tier > bestChem) {
        bestChem = tier;
        bestId = aiHand[i].id;
      }
    }
    return bestId;
  }

  // Empty Vessel hides exact category name from AI: strictly NEVER read currentRound.category
  const catHidden = isCategoryHiddenFrom(state, aiSide);
  if (catHidden) {
    const bucket = state.currentRound?.emptyVessel?.bucket || "defence";
    let bestCardId = aiIds[0];
    let bestUtility = -Infinity;
    for (let i = 0; i < aiHand.length; i += 1) {
      const card = aiHand[i];
      let util = computeBucketAvgPercentile(card, bucket, statMeta, cards);
      util += (aiChemBefore.cards[i]?.tier ?? 0) * 0.04;
      if (aiHand.length >= 3 && card.isCaptainCard) util -= 0.04;
      if (util > bestUtility) {
        bestUtility = util;
        bestCardId = card.id;
      }
    }
    return bestCardId;
  }

  const category = state.currentRound.category;
  const isReverse = Boolean(state.currentRound?.reverseSocial);
  const direction = getEffectiveDirection(state, category, statMeta);
  const oppIds = aiSide === "A" ? state.handB : state.handA;
  const oppHand = oppIds.map((id) => cardsById.get(id));
  const oppCfg = sideConfig(state, aiSide === "A" ? "B" : "A");
  const aiScored = getHandScoresForCategory(aiHand, category, statMeta, chemistry, aiCfg, direction, state);

  // Legitimate Game of Questions intel: play minimal winning card or dump weakest
  const goq = state.currentRound?.intel?.[aiSide]?.gameOfQuestions;
  if (goq && goq.category === category) {
    const winners = [];
    const tiers = [];
    const losers = [];
    for (let i = 0; i < aiHand.length; i += 1) {
      const item = aiScored[i];
      const cmp = compareAgainstRevealedScore(
        item.battleScore,
        goq.battleScore,
        goq.effectiveDirection || direction,
        isReverse
      );
      const strength = computePercentileScore(item.battleScore, category, cards, direction, {
        nullWins: isReverse,
      });
      if (cmp === "A") winners.push({ id: item.card.id, strength });
      else if (cmp === "tie") tiers.push({ id: item.card.id, strength });
      else losers.push({ id: item.card.id, strength });
    }
    if (winners.length > 0) {
      winners.sort((a, b) => a.strength - b.strength);
      return winners[0].id;
    }
    if (tiers.length > 0) {
      tiers.sort((a, b) => a.strength - b.strength);
      return tiers[0].id;
    }
    if (losers.length > 0) {
      losers.sort((a, b) => a.strength - b.strength);
      return losers[0].id;
    }
  }

  const oppScores =
    difficulty === "optimal"
      ? getHandScoresForCategory(oppHand, category, statMeta, chemistry, oppCfg, direction, state).map(
          (s) => s.battleScore
        )
      : [];

  let bestCardId = aiIds[0];
  let bestUtility = -Infinity;
  let rng = ((state.rngState || 1) ^ ((state.attemptNumber || 1) * 1597334677)) >>> 0;
  const jitterScale =
    difficulty === "campaign_easy" ? 0.45 : difficulty === "campaign_medium" ? 0.18 : 0.01;

  for (let idx = 0; idx < aiHand.length; idx += 1) {
    const card = aiHand[idx];
    const { battleScore } = aiScored[idx];
    let utility;

    if (difficulty === "optimal") {
      let wins = 0;
      for (const os of oppScores) {
        const cmp = compareBattleScores(battleScore, os, direction, { nullWins: isReverse });
        if (cmp === "A") wins += 1;
        else if (cmp === "tie") wins += 0.35;
      }
      utility = oppScores.length > 0 ? wins / oppScores.length : 0.5;
    } else {
      utility = computePercentileScore(battleScore, category, cards, direction, {
        nullWins: isReverse,
      });
    }

    // Collapsing-row lookahead & Talisman/Anchor/Iron Man/GK preservation when hand has >= 3 cards
    if (aiHand.length >= 3 && difficulty !== "campaign_easy") {
      const remainingAfter = aiHand.filter((_, i) => i !== idx);
      const afterChem = evaluateHandChemistry(remainingAfter, chemistry, aiCfg);
      utility += (afterChem.avgTier - aiChemBefore.avgTier) * 0.08;
      if (card.isCaptainCard) utility -= 0.05;
      if (isAnchorCard(card)) utility -= 0.05;
      if (card.tier === "Iron Man" && (state.currentRound?.roundNumber || 0) < (state.deckSize || 7)) {
        utility -= 0.04;
      }
      if (card.isGK && statMeta[category]?.bucket === "attack") utility -= 0.03;
    }

    const jitter = nextRandom(rng);
    rng = jitter.rngState;
    utility += jitter.value * jitterScale;

    if (utility > bestUtility) {
      bestUtility = utility;
      bestCardId = card.id;
    }
  }

  return bestCardId;
}

/**
 * Advance AI's pending action(s) in the current state and return the updated state.
 * Every AI difficulty uses the same smartest situational no-peek power-up AI.
 */
export function stepAiTurn(state, aiSide, cardsData, chemistry, difficulty = "club_knowledge") {
  if (state.phase === "finished") {
    return state;
  }

  if (state.phase === "arrange_deck" && !state.arrangeLocks?.[aiSide]) {
    let next = state;
    if (difficulty !== "random") {
      const { cardsById } = indexCards(cardsData);
      const aiIds = aiSide === "A" ? state.handA : state.handB;
      const aiCards = aiIds.map((id) => cardsById.get(id)).filter(Boolean);
      const aiCfg = sideConfig(state, aiSide);
      const optimized = optimizeDeckOrder(aiCards, chemistry, aiCfg);
      next = setDeckOrder(next, aiSide, optimized.orderedCardIds);
    }
    return lockDeckOrder(next, aiSide, cardsData, chemistry);
  }

  if (state.phase === "choose_powerup" && !state.powerUpPicks?.[aiSide]) {
    const pickedId = chooseAiPowerUpDraft(state, aiSide, cardsData, chemistry);
    return choosePowerUp(state, aiSide, pickedId, cardsData, chemistry);
  }

  if (!state.currentRound) {
    return state;
  }

  let next = state;

  // Resolve pending AI Timeout or 1.5s Team choices first
  if (next.currentRound.pendingTimeout?.player === aiSide) {
    const chosenCat = chooseAiTimeoutCategory(
      next.currentRound.pendingTimeout.options,
      aiSide,
      next,
      cardsData,
      chemistry
    );
    next = resolveTimeoutCategory(next, aiSide, chosenCat);
  }
  if (next.currentRound.pendingOneFiveTeam?.player === aiSide) {
    const chosenCardId = chooseAiOneFivePick(
      next.currentRound.pendingOneFiveTeam.offerCardIds,
      cardsData
    );
    next = resolveOneFiveTeamPick(next, aiSide, chosenCardId, cardsData);
  }

  if (next.phase === "choose_category" && next.currentRound.picker === aiSide) {
    const decision = chooseAiPowerUpDecision(next, aiSide, cardsData, chemistry);
    if (decision) {
      next = activatePowerUp(next, aiSide, decision.powerUpId, decision.payload, cardsData, chemistry);
      if (next.currentRound?.pendingOneFiveTeam?.player === aiSide) {
        const chosenCardId = chooseAiOneFivePick(
          next.currentRound.pendingOneFiveTeam.offerCardIds,
          cardsData
        );
        next = resolveOneFiveTeamPick(next, aiSide, chosenCardId, cardsData);
      }
    }
    const category = chooseAiCategory(next, aiSide, cardsData, chemistry, difficulty);
    const withCat = chooseCategory(next, aiSide, category);
    const cardId = chooseAiCard(withCat, aiSide, cardsData, chemistry, difficulty);
    return playCard(withCat, aiSide, cardId, cardsData, chemistry);
  }

  if (next.phase === "select_cards" && next.currentRound.picks[aiSide] === null) {
    const decision = chooseAiPowerUpDecision(next, aiSide, cardsData, chemistry);
    if (decision) {
      next = activatePowerUp(next, aiSide, decision.powerUpId, decision.payload, cardsData, chemistry);
      if (next.currentRound?.pendingTimeout?.player === aiSide) {
        const chosenCat = chooseAiTimeoutCategory(
          next.currentRound.pendingTimeout.options,
          aiSide,
          next,
          cardsData,
          chemistry
        );
        next = resolveTimeoutCategory(next, aiSide, chosenCat);
      }
      if (next.currentRound?.pendingOneFiveTeam?.player === aiSide) {
        const chosenCardId = chooseAiOneFivePick(
          next.currentRound.pendingOneFiveTeam.offerCardIds,
          cardsData
        );
        next = resolveOneFiveTeamPick(next, aiSide, chosenCardId, cardsData);
      }
    }
    const cardId = chooseAiCard(next, aiSide, cardsData, chemistry, difficulty);
    return playCard(next, aiSide, cardId, cardsData, chemistry);
  }

  return next;
}

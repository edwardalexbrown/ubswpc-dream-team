/**
 * Local AI opponent for Head-to-Head & Solo Campaigns
 * ("random", "club_knowledge", "optimal", "campaign_easy", "campaign_medium", "campaign_hard").
 */

import { configForSide } from "./config.js";
import { pickRandom, nextRandom } from "./rng.js";
import { getBestCardChemistry, computeBattleScore, compareBattleScores } from "./chemistry.js";
import { indexCards, chooseCategory, playCard } from "./match.js";

function computePercentileScore(val, statKey, cards, direction) {
  if (val === null || val === undefined || Number.isNaN(val)) return -0.15;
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

function getCardRoundScore(card, handCards, statKey, statMeta, chemistry, config) {
  const chem = getBestCardChemistry(card, handCards, statKey, statMeta, chemistry, config);
  const bs = computeBattleScore(card.stats?.[statKey], statKey, statMeta, chem.pct, config);
  return {
    chem,
    battleScore: bs.battleScore,
  };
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
  const aiCfg = configForSide(state.config, aiSide);
  const oppCfg = configForSide(state.config, aiSide === "A" ? "B" : "A");

  let bestCat = options[0];
  let bestVal = -Infinity;

  for (const cat of options) {
    const direction = statMeta[cat]?.direction || "higher";
    let score = 0;

    if (difficulty === "optimal") {
      const oppScores = oppHand.map(
        (c) => getCardRoundScore(c, oppHand, cat, statMeta, chemistry, oppCfg).battleScore
      );
      let bestCardWinRate = 0;
      let totalWinRate = 0;
      for (const aiCard of aiHand) {
        const aiScore = getCardRoundScore(aiCard, aiHand, cat, statMeta, chemistry, aiCfg).battleScore;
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
      const pcts = aiHand.map((c) => {
        const { battleScore } = getCardRoundScore(c, aiHand, cat, statMeta, chemistry, aiCfg);
        return computePercentileScore(battleScore, cat, cards, direction);
      });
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
 */
export function chooseAiCard(state, aiSide, cardsData, chemistry, difficulty = "club_knowledge") {
  const aiIds = aiSide === "A" ? state.handA : state.handB;
  if (aiIds.length === 0) {
    throw new Error("AI has no cards remaining");
  }
  if (aiIds.length === 1 || difficulty === "random") {
    return pickRandom(aiIds, state.rngState).item;
  }

  const { cardsById, statMeta, cards } = indexCards(cardsData);
  const category = state.currentRound.category;
  const direction = statMeta[category]?.direction || "higher";
  const aiHand = aiIds.map((id) => cardsById.get(id));
  const oppIds = aiSide === "A" ? state.handB : state.handA;
  const oppHand = oppIds.map((id) => cardsById.get(id));
  const aiCfg = configForSide(state.config, aiSide);
  const oppCfg = configForSide(state.config, aiSide === "A" ? "B" : "A");

  let bestCardId = aiIds[0];
  let bestUtility = -Infinity;
  let rng = ((state.rngState || 1) ^ ((state.attemptNumber || 1) * 1597334677)) >>> 0;
  const jitterScale =
    difficulty === "campaign_easy" ? 0.45 : difficulty === "campaign_medium" ? 0.18 : 0.01;

  for (const card of aiHand) {
    const { battleScore } = getCardRoundScore(card, aiHand, category, statMeta, chemistry, aiCfg);
    let utility;

    if (difficulty === "optimal") {
      const oppScores = oppHand.map(
        (c) => getCardRoundScore(c, oppHand, category, statMeta, chemistry, oppCfg).battleScore
      );
      let wins = 0;
      for (const os of oppScores) {
        const cmp = compareBattleScores(battleScore, os, direction);
        if (cmp === "A") wins += 1;
        else if (cmp === "tie") wins += 0.35;
      }
      utility = oppScores.length > 0 ? wins / oppScores.length : 0.5;
    } else {
      utility = computePercentileScore(battleScore, category, cards, direction);
    }

    // Slight preservation bias for Captains & GKs when hand still has >= 3 cards
    if (aiHand.length >= 3 && difficulty !== "campaign_easy") {
      if (card.isCaptainCard) utility -= 0.06;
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
 */
export function stepAiTurn(state, aiSide, cardsData, chemistry, difficulty = "club_knowledge") {
  if (state.phase === "finished" || !state.currentRound) {
    return state;
  }

  if (state.phase === "choose_category" && state.currentRound.picker === aiSide) {
    const category = chooseAiCategory(state, aiSide, cardsData, chemistry, difficulty);
    const withCat = chooseCategory(state, aiSide, category);
    const cardId = chooseAiCard(withCat, aiSide, cardsData, chemistry, difficulty);
    return playCard(withCat, aiSide, cardId, cardsData, chemistry);
  }

  if (state.phase === "select_cards" && state.currentRound.picks[aiSide] === null) {
    const cardId = chooseAiCard(state, aiSide, cardsData, chemistry, difficulty);
    return playCard(state, aiSide, cardId, cardsData, chemistry);
  }

  return state;
}

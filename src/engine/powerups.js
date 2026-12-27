/**
 * Finalised 15-Power-Up catalog, timing/eligibility validators, clash helpers,
 * and smartest situational no-peek AI.
 * Pure JS with zero DOM or network dependencies.
 */

import { mergeConfig, configForSide } from "./config.js";
import { normalizeSeed, nextRandom, shuffleArray } from "./rng.js";
import {
  round2,
  evaluateHandChemistry,
  computeBattleScore,
  compareBattleScores,
} from "./chemistry.js";

export const POWERUP_CATALOG = Object.freeze([
  Object.freeze({
    id: "bucs_play_app",
    name: "BUCS Play App",
    turnScope: "all",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Reveals the active round's exact raw stat on your own remaining hand for 1 round.",
  }),
  Object.freeze({
    id: "score_sheet",
    name: "Score Sheet",
    turnScope: "own_pick",
    categoryPhase: "all",
    requiresTarget: false,
    description:
      "Reveals the opponent's remaining card names and tiers (no stats) for 1 round; usable before or after picking category.",
  }),
  Object.freeze({
    id: "vuvuzela",
    name: "Vuvuzela",
    turnScope: "all",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Sets the opponent's chemistry boost to 0% for this clash.",
  }),
  Object.freeze({
    id: "timeout",
    name: "Timeout",
    turnScope: "opp_pick",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Opponent's locked card stays locked face-down; scraps their chosen category; deals a fresh cross-bucket 1-of-2 pair excluding the scrapped category; user picks the new category and locks their card. No counter-veto.",
  }),
  Object.freeze({
    id: "vk",
    name: "VK",
    turnScope: "all",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "50/50 coin flip on user's post-chemistry Battle Score (×2 or ÷2, respecting effective win direction, signed goalDiffPerGame, and 100% cap on winRate/awayWinRate; 0 stays 0).",
  }),
  Object.freeze({
    id: "bomb_squad",
    name: "Bomb Squad",
    turnScope: "all",
    categoryPhase: "all",
    requiresTarget: true,
    description:
      "Requires ≥1 lost played card. Swaps 1 card from a lost round back into a chosen slot in your remaining hand (updates straight-row chemistry & Talisman aura immediately; match-only).",
  }),
  Object.freeze({
    id: "reverse_social",
    name: "Reverse Social",
    turnScope: "own_pick",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Visible before opponent locks. Flips the active stat's win direction (higher ↔ lower). null (N/A) wins against any numeric value (and ties another null); 0 already beats >0 when flipped to lower. Chemistry boosts toward the flipped winning direction.",
  }),
  Object.freeze({
    id: "one_five_team",
    name: "1.5s Team",
    turnScope: "all",
    categoryPhase: "all",
    requiresTarget: true,
    description:
      "Replaces 1 chosen card in your hand with a fresh 1-of-2 blind draft from the club pool (no duplicate playerId) in that exact slot.",
  }),
  Object.freeze({
    id: "one_team_one_dream",
    name: "1 Team 1 Dream",
    turnScope: "all",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Replaces your played card's raw stat with the arithmetic mean of the rest of your full match deck (all other cards in hand + discard, excluding nulls) before chemistry applies; played card is still discarded on decisive rounds.",
  }),
  Object.freeze({
    id: "exchange_student",
    name: "Exchange Student",
    turnScope: "own_pick",
    categoryPhase: "all",
    requiresTarget: true,
    description:
      "Swaps one of your edge cards (first or last slot in hand) with 1 random card from the opponent's remaining hand into each other's exact row slot.",
  }),
  Object.freeze({
    id: "double_pit",
    name: "Double Pit",
    turnScope: "all",
    categoryPhase: "after_category",
    requiresTarget: true,
    description:
      "Requires ≥2 cards in hand. Play and discard a card while borrowing an adjacent neighbour's raw stat for the clash (neighbour stays in hand; chemistry uses the played card's slot).",
  }),
  Object.freeze({
    id: "mirror_blocking",
    name: "Mirror Blocking",
    turnScope: "all",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Copies the opponent's played card's raw stat for this clash, deciding the round by chemistry (+ VK if played).",
  }),
  Object.freeze({
    id: "empty_vessel",
    name: "Empty Vessel",
    turnScope: "own_pick",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Hides the exact stat name from the opponent until reveal; opponent only sees the bucket (Attack or Defence).",
  }),
  Object.freeze({
    id: "chairman",
    name: "Chairman",
    turnScope: "all",
    categoryPhase: "all",
    requiresTarget: true,
    description:
      "Designates 1 card in your hand as a temporary Talisman for the rest of the match (+1 chemistry to every teammate in hand sharing ≥1 Career season until played).",
  }),
  Object.freeze({
    id: "game_of_questions",
    name: "Game of Questions",
    turnScope: "opp_pick",
    categoryPhase: "after_category",
    requiresTarget: false,
    description:
      "Reveals the exact active Battle Score (and chemistry tier) of the opponent's locked face-down card before you pick yours.",
  }),
]);

export const POWERUP_IDS = Object.freeze(POWERUP_CATALOG.map((p) => p.id));

export const POWERUP_BY_ID = Object.freeze(
  POWERUP_CATALOG.reduce((acc, def) => {
    acc[def.id] = def;
    return acc;
  }, {})
);

export const POWERUP_RESOLUTION_ORDER = Object.freeze([
  "category_phase",
  "timeout_and_game_of_questions",
  "pre_lock_hand_and_info",
  "mirror_blocking",
  "vuvuzela",
  "chemistry_boost",
  "vk_flip",
  "compare",
]);

/**
 * Look up a power-up definition by ID.
 */
export function getPowerUpDef(powerUpId) {
  return POWERUP_BY_ID[powerUpId] || null;
}

/**
 * Deal `offerSize` distinct random power-up IDs independently to Player A and Player B
 * for the pre-game 1-of-2 power-up draft.
 */
export function dealPowerUpOffers({ offerSize = 2, rngState = 1 } = {}) {
  const count = Math.max(0, Math.min(POWERUP_IDS.length, Math.floor(Number(offerSize) || 0)));
  if (count === 0) {
    return {
      offers: { A: [], B: [] },
      rngState: normalizeSeed(rngState),
    };
  }
  const shuffleA = shuffleArray(POWERUP_IDS, rngState);
  const shuffleB = shuffleArray(POWERUP_IDS, shuffleA.rngState);
  return {
    offers: {
      A: shuffleA.items.slice(0, count),
      B: shuffleB.items.slice(0, count),
    },
    rngState: shuffleB.rngState,
  };
}

/**
 * Deal `loadoutSize` distinct random power-up IDs independently to Player A and Player B.
 */
export function dealMatchPowerUps({ loadoutSize = 1, rngState = 1 } = {}) {
  const count = Math.max(0, Math.min(POWERUP_IDS.length, Math.floor(Number(loadoutSize) || 0)));
  if (count === 0) {
    return {
      powerUps: { A: [], B: [] },
      rngState: normalizeSeed(rngState),
    };
  }
  const shuffleA = shuffleArray(POWERUP_IDS, rngState);
  const shuffleB = shuffleArray(POWERUP_IDS, shuffleA.rngState);
  return {
    powerUps: {
      A: shuffleA.items.slice(0, count),
      B: shuffleB.items.slice(0, count),
    },
    rngState: shuffleB.rngState,
  };
}

/**
 * Return true if the opponent has played Empty Vessel to hide the exact category from `viewer`.
 */
export function isCategoryHiddenFrom(state, viewer) {
  if (!state?.currentRound?.emptyVessel) return false;
  const opp = viewer === "A" ? "B" : "A";
  return state.currentRound.emptyVessel.by === opp;
}

/**
 * Return the effective win direction ("higher" | "lower") for a stat in the current round.
 */
export function getEffectiveDirection(state, statKey, statMeta) {
  const baseDir = statMeta?.[statKey]?.direction || "higher";
  if (state?.currentRound?.reverseSocial) {
    return baseDir === "lower" ? "higher" : "lower";
  }
  return baseDir;
}

/**
 * Apply the 50/50 VK coin flip (×2 or ÷2) to a post-chemistry Battle Score.
 * - `null` stays `null`
 * - `0` stays `0`
 * - `signedStats` (e.g. goalDiffPerGame) multiply/divide directly
 * - `percentCappedStats` (winRate, awayWinRate) are clamped to [0, 100]
 */
export function applyVkFlip(battleScore, statKey, effectiveDirection, rawConfig, rngState) {
  const config = mergeConfig(rawConfig);
  const roll = nextRandom(rngState);
  const multUp = config.powerUps?.vkMultiplier ?? 2;
  const divDown = config.powerUps?.vkDivisor ?? 2;
  const isUp = roll.value < 0.5;
  const multiplier = isUp ? multUp : 1 / divDown;

  if (battleScore === null || battleScore === undefined || Number.isNaN(battleScore)) {
    return {
      before: null,
      battleScore: null,
      multiplier,
      label: isUp ? `×${multUp}` : `÷${divDown}`,
      favorable: null,
      rngState: roll.rngState,
    };
  }

  let next = battleScore === 0 ? 0 : battleScore * multiplier;
  if (config.percentCappedStats.includes(statKey)) {
    next = Math.min(100, Math.max(0, next));
  }
  next = round2(next);

  const favorable =
    battleScore === 0
      ? null
      : effectiveDirection === "lower"
        ? next < battleScore
        : next > battleScore;

  return {
    before: battleScore,
    battleScore: next,
    multiplier,
    label: isUp ? `×${multUp}` : `÷${divDown}`,
    favorable,
    rngState: roll.rngState,
  };
}

function getCardList(cardsData) {
  if (!cardsData) return [];
  return Array.isArray(cardsData) ? cardsData : cardsData.cards || [];
}

function buildCardsMap(cardsData) {
  const map = new Map();
  for (const c of getCardList(cardsData)) {
    map.set(c.id, c);
  }
  return map;
}

/**
 * Compute eligible club-pool cards for `1.5s Team` (excluding any playerId already in player's match deck/discard/bench).
 */
export function getOneFiveEligiblePool(state, player, cardsData) {
  const allCards = getCardList(cardsData);
  if (allCards.length === 0) return [];
  const cardsById = buildCardsMap(cardsData);
  const pool = state.pool || "Mixed";

  const usedIds = [
    ...(player === "A" ? state.handA || [] : state.handB || []),
    ...(player === "A" ? state.discardA || [] : state.discardB || []),
    ...(player === "A" ? state.benchA || [] : []),
  ];
  const excludedPlayerIds = new Set(
    usedIds.map((id) => cardsById.get(id)?.playerId).filter(Boolean)
  );

  return allCards.filter((card) => {
    if (pool !== "Mixed" && card.gender !== pool) return false;
    return !excludedPlayerIds.has(card.playerId);
  });
}

function getPlayerSideConfig(state, side) {
  return {
    ...configForSide(state.config, side),
    chairmanCardIds: [...(state.chairmanCardIds?.[side] || [])],
  };
}

/**
 * Validate whether `player` may activate `powerUpId` right now with optional `payload`.
 * Returns `{ ok: boolean, reason: string | null }`.
 */
export function canActivatePowerUp(state, player, powerUpId, payload = {}, cardsData = null) {
  if (player !== "A" && player !== "B") {
    return { ok: false, reason: `Invalid player "${player}"` };
  }
  const def = getPowerUpDef(powerUpId);
  if (!def) {
    return { ok: false, reason: `Unknown power-up "${powerUpId}"` };
  }
  if (!state || (state.phase !== "choose_category" && state.phase !== "select_cards") || !state.currentRound) {
    return { ok: false, reason: `Cannot activate power-up in phase "${state?.phase}"` };
  }
  if (state.currentRound.pendingTimeout) {
    return { ok: false, reason: "Resolve pending Timeout category first" };
  }
  if (state.currentRound.pendingOneFiveTeam) {
    return { ok: false, reason: "Resolve pending 1.5s Team pick first" };
  }
  const loadout = state.powerUps?.[player] || [];
  if (!loadout.includes(powerUpId)) {
    return { ok: false, reason: `Power-up "${def.name}" is not in Player ${player}'s loadout` };
  }
  if (state.currentRound.powerUpsUsed?.[player]) {
    return { ok: false, reason: "Max 1 power-up per player per round" };
  }
  if (state.currentRound.picks?.[player] !== null) {
    return { ok: false, reason: "Cannot activate power-up after locking your card" };
  }

  const opp = player === "A" ? "B" : "A";
  const picker = state.currentRound.picker;
  if (def.turnScope === "own_pick" && picker !== player) {
    return { ok: false, reason: `"${def.name}" can only be used on your own category pick turn` };
  }
  if (def.turnScope === "opp_pick" && picker !== opp) {
    return { ok: false, reason: `"${def.name}" can only be used on the opponent's category pick turn` };
  }

  if (def.categoryPhase === "before_category" && state.phase !== "choose_category") {
    return { ok: false, reason: `"${def.name}" must be used before a category is chosen` };
  }
  if (def.categoryPhase === "after_category" && state.phase !== "select_cards") {
    return { ok: false, reason: `"${def.name}" must be used after the category is set` };
  }

  const ownHand = player === "A" ? state.handA || [] : state.handB || [];
  const oppHand = player === "A" ? state.handB || [] : state.handA || [];
  const lostCards = state.lostCards?.[player] || [];
  const opts = payload && typeof payload === "object" ? payload : {};

  switch (powerUpId) {
    case "timeout": {
      if (state.currentRound.picks?.[opp] === null) {
        return { ok: false, reason: "Timeout requires the opponent to have locked a card face-down" };
      }
      if (state.currentRound.timeoutUsed) {
        return { ok: false, reason: "Timeout has already been used this round (no counter-veto)" };
      }
      return { ok: true, reason: null };
    }
    case "game_of_questions": {
      if (state.currentRound.picks?.[opp] === null) {
        return { ok: false, reason: "Game of Questions requires the opponent to have locked a card" };
      }
      return { ok: true, reason: null };
    }
    case "reverse_social": {
      if (state.currentRound.picks?.[opp] !== null) {
        return { ok: false, reason: "Reverse Social must be played before the opponent locks their card" };
      }
      if (state.currentRound.reverseSocial) {
        return { ok: false, reason: "Reverse Social is already active this round" };
      }
      return { ok: true, reason: null };
    }
    case "empty_vessel": {
      if (state.currentRound.picks?.[opp] !== null) {
        return { ok: false, reason: "Empty Vessel must be played before the opponent locks their card" };
      }
      if (state.currentRound.emptyVessel) {
        return { ok: false, reason: "Empty Vessel is already active this round" };
      }
      return { ok: true, reason: null };
    }
    case "bomb_squad": {
      if (lostCards.length < 1) {
        return { ok: false, reason: "Bomb Squad requires at least 1 lost played card" };
      }
      if (ownHand.length < 1) {
        return { ok: false, reason: "No card in hand to replace" };
      }
      if (opts.lostCardId !== undefined && !lostCards.includes(opts.lostCardId)) {
        return { ok: false, reason: `Card ${opts.lostCardId} is not in Player ${player}'s lost cards` };
      }
      if (opts.targetCardId !== undefined && !ownHand.includes(opts.targetCardId)) {
        return { ok: false, reason: `Card ${opts.targetCardId} is not in Player ${player}'s remaining hand` };
      }
      return { ok: true, reason: null };
    }
    case "double_pit": {
      if (ownHand.length < 2) {
        return { ok: false, reason: "Double Pit requires at least 2 cards in hand" };
      }
      if (opts.playedCardId !== undefined && !ownHand.includes(opts.playedCardId)) {
        return { ok: false, reason: `Played card ${opts.playedCardId} is not in hand` };
      }
      if (opts.donorCardId !== undefined && !ownHand.includes(opts.donorCardId)) {
        return { ok: false, reason: `Donor card ${opts.donorCardId} is not in hand` };
      }
      if (opts.playedCardId !== undefined && opts.donorCardId !== undefined) {
        const pIdx = ownHand.indexOf(opts.playedCardId);
        const dIdx = ownHand.indexOf(opts.donorCardId);
        if (Math.abs(pIdx - dIdx) !== 1) {
          return { ok: false, reason: "Double Pit donor must be immediately adjacent to the played card" };
        }
      }
      return { ok: true, reason: null };
    }
    case "exchange_student": {
      if (state.currentRound.picks?.[opp] !== null) {
        return { ok: false, reason: "Exchange Student must be played before the opponent locks their card" };
      }
      if (ownHand.length < 1 || oppHand.length < 1) {
        return { ok: false, reason: "Both players must have cards in hand" };
      }
      if (opts.edge !== undefined && opts.edge !== "first" && opts.edge !== "last") {
        return { ok: false, reason: 'Exchange Student edge must be "first" or "last"' };
      }
      if (opts.targetCardId !== undefined) {
        const idx = ownHand.indexOf(opts.targetCardId);
        if (idx !== 0 && idx !== ownHand.length - 1) {
          return { ok: false, reason: "Exchange Student can only swap an edge card (first or last slot)" };
        }
      }
      return { ok: true, reason: null };
    }
    case "one_five_team": {
      if (ownHand.length < 1) {
        return { ok: false, reason: "No card in hand to replace" };
      }
      if (opts.targetCardId !== undefined && !ownHand.includes(opts.targetCardId)) {
        return { ok: false, reason: `Card ${opts.targetCardId} is not in hand` };
      }
      if (cardsData) {
        const eligiblePool = getOneFiveEligiblePool(state, player, cardsData);
        if (eligiblePool.length < 1) {
          return { ok: false, reason: "No eligible replacement cards left in the club pool" };
        }
      }
      return { ok: true, reason: null };
    }
    case "chairman": {
      if (ownHand.length < 1) {
        return { ok: false, reason: "No card in hand to designate as Chairman" };
      }
      if (opts.targetCardId !== undefined && !ownHand.includes(opts.targetCardId)) {
        return { ok: false, reason: `Card ${opts.targetCardId} is not in hand` };
      }
      return { ok: true, reason: null };
    }
    default:
      return { ok: true, reason: null };
  }
}

/**
 * Return all currently eligible power-up IDs from `player`'s remaining loadout.
 */
export function getEligiblePowerUps(state, player, cardsData = null) {
  const loadout = state?.powerUps?.[player] || [];
  return loadout.filter((id) => canActivatePowerUp(state, player, id, {}, cardsData).ok);
}

// ---------- Smartest Situational No-Peek AI ----------

function computePoolPercentile(val, statKey, allCards, direction) {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return -0.15;
  }
  let worseOrEqual = 0;
  let total = 0;
  for (let i = 0; i < allCards.length; i += 1) {
    const pv = allCards[i]?.stats?.[statKey];
    if (pv === null || pv === undefined || Number.isNaN(pv)) continue;
    total += 1;
    if (direction === "lower") {
      if (pv >= val) worseOrEqual += 1;
    } else if (pv <= val) {
      worseOrEqual += 1;
    }
  }
  return total > 0 ? worseOrEqual / total : 0.5;
}

function computeAvgCardPercentile(card, statMeta, allCards) {
  const keys = Object.keys(statMeta || {});
  if (keys.length === 0) return 0.5;
  let sum = 0;
  let count = 0;
  for (const key of keys) {
    const val = card?.stats?.[key];
    if (val === null || val === undefined || Number.isNaN(val)) continue;
    sum += computePoolPercentile(val, key, allCards, statMeta[key]?.direction || "higher");
    count += 1;
  }
  return count > 0 ? sum / count : 0.25;
}

function getOwnCardScoredList(handCards, statKey, statMeta, chemistry, sideCfg, directionOverride = null) {
  const evalChem = evaluateHandChemistry(handCards, chemistry, sideCfg);
  const direction = directionOverride || statMeta?.[statKey]?.direction || "higher";
  return handCards.map((card, idx) => {
    const chem = evalChem.cards[idx];
    const bs = computeBattleScore(
      card?.stats?.[statKey],
      statKey,
      statMeta,
      chem?.pct || 0,
      sideCfg,
      { effectiveDirection: direction }
    );
    return { card, idx, chem, battleScore: bs.battleScore, raw: bs.raw };
  });
}

function evaluateOwnHandForCategory(handCards, statKey, statMeta, allCards, chemistry, sideCfg, { reverse = false } = {}) {
  const baseDir = statMeta?.[statKey]?.direction || "higher";
  const effDir = reverse ? (baseDir === "lower" ? "higher" : "lower") : baseDir;
  const scored = getOwnCardScoredList(handCards, statKey, statMeta, chemistry, sideCfg, effDir);
  const pcts = scored.map((s) => {
    if (s.battleScore === null || s.battleScore === undefined || Number.isNaN(s.battleScore)) {
      return reverse ? 0.98 : -0.15;
    }
    return computePoolPercentile(s.battleScore, statKey, allCards, effDir);
  });
  const peak = pcts.length > 0 ? Math.max(...pcts) : 0;
  const avg = pcts.length > 0 ? pcts.reduce((a, b) => a + b, 0) / pcts.length : 0;
  let bestIdx = 0;
  for (let i = 1; i < pcts.length; i += 1) {
    if (pcts[i] > pcts[bestIdx]) bestIdx = i;
  }
  return { scored, pcts, peak, avg, bestIdx, effDir, score: peak * 0.6 + avg * 0.4 };
}

/**
 * Pick the best Timeout replacement category using ONLY AI's own hand (strictly no-peek).
 */
export function chooseAiTimeoutCategory(options, aiSide, state, cardsData, chemistry) {
  if (!Array.isArray(options) || options.length === 0) {
    throw new Error("No Timeout category options available for AI");
  }
  if (options.length === 1) return options[0];

  const allCards = getCardList(cardsData);
  const cardsById = buildCardsMap(cardsData);
  const statMeta = Array.isArray(cardsData) ? {} : cardsData?.statMeta || {};
  const ownIds = aiSide === "A" ? state.handA || [] : state.handB || [];
  const ownHand = ownIds.map((id) => cardsById.get(id)).filter(Boolean);
  const sideCfg = getPlayerSideConfig(state, aiSide);

  let bestCat = options[0];
  let bestScore = -Infinity;
  for (const cat of options) {
    const ev = evaluateOwnHandForCategory(ownHand, cat, statMeta, allCards, chemistry, sideCfg);
    if (ev.score > bestScore) {
      bestScore = ev.score;
      bestCat = cat;
    }
  }
  return bestCat;
}

/**
 * Pick the stronger replacement card offered by `1.5s Team` using pool percentiles.
 */
export function chooseAiOneFivePick(offerCardIds, cardsData) {
  if (!Array.isArray(offerCardIds) || offerCardIds.length === 0) {
    throw new Error("No 1.5s Team offer cards available for AI");
  }
  if (offerCardIds.length === 1) return offerCardIds[0];

  const allCards = getCardList(cardsData);
  const cardsById = buildCardsMap(cardsData);
  const statMeta = Array.isArray(cardsData) ? {} : cardsData?.statMeta || {};

  let bestId = offerCardIds[0];
  let bestAvg = -Infinity;
  for (const cid of offerCardIds) {
    const card = cardsById.get(cid);
    const avg = computeAvgCardPercentile(card, statMeta, allCards);
    if (avg > bestAvg) {
      bestAvg = avg;
      bestId = cid;
    }
  }
  return bestId;
}

/**
 * Score a single offered power-up for the pre-game 1-of-2 draft using ONLY AI's own arranged hand.
 * Strictly no-peek: never inspects opponent hand, picks, or offers.
 */
function scoreDraftPowerUpOffer(powerUpId, ownHand, statMeta, allCards, chemistry, sideCfg) {
  const evalChem = evaluateHandChemistry(ownHand, chemistry, sideCfg);
  const avgChemTier = evalChem.avgTier || 0;
  const maxChemTier = evalChem.cards.reduce((m, c) => Math.max(m, c?.tier || 0), 0);
  const cardAvgs = ownHand.map((c) => computeAvgCardPercentile(c, statMeta, allCards));
  const weakestCard = cardAvgs.length > 0 ? Math.min(...cardAvgs) : 0.5;
  const edgeWeakest =
    ownHand.length >= 2
      ? Math.min(
          ownHand[0].isCaptainCard ? 1 : cardAvgs[0],
          ownHand[ownHand.length - 1].isCaptainCard ? 1 : cardAvgs[ownHand.length - 1]
        )
      : weakestCard;

  switch (powerUpId) {
    case "chairman": {
      let bestGain = 0;
      for (const card of ownHand) {
        if (card.isCaptainCard || sideCfg.chairmanCardIds.includes(card.id)) continue;
        const testCfg = {
          ...sideCfg,
          chairmanCardIds: [...sideCfg.chairmanCardIds, card.id],
        };
        const afterChem = evaluateHandChemistry(ownHand, chemistry, testCfg);
        const gain = afterChem.totalTier - evalChem.totalTier;
        if (gain > bestGain) bestGain = gain;
      }
      return bestGain >= 3 ? 0.92 : bestGain === 2 ? 0.78 : bestGain === 1 ? 0.56 : 0.34;
    }
    case "mirror_blocking":
      return avgChemTier >= 1.5 || maxChemTier >= 3 ? 0.8 : maxChemTier >= 2 ? 0.66 : 0.44;
    case "one_five_team":
      return weakestCard < 0.28 ? 0.82 : weakestCard < 0.38 ? 0.68 : 0.48;
    case "exchange_student":
      return edgeWeakest < 0.28 ? 0.76 : edgeWeakest < 0.4 ? 0.6 : 0.42;
    case "double_pit": {
      const statKeys = Object.keys(statMeta || {});
      let maxSpread = 0;
      for (const key of statKeys) {
        const dir = statMeta[key]?.direction || "higher";
        for (let i = 0; i < ownHand.length - 1; i += 1) {
          const p0 = computePoolPercentile(ownHand[i]?.stats?.[key], key, allCards, dir);
          const p1 = computePoolPercentile(ownHand[i + 1]?.stats?.[key], key, allCards, dir);
          const spread = Math.abs(p0 - p1);
          if (spread > maxSpread) maxSpread = spread;
        }
      }
      return maxSpread >= 0.55 ? 0.76 : 0.6;
    }
    case "reverse_social": {
      const statKeys = Object.keys(statMeta || {});
      let hasNull = false;
      let hasLowOutlier = false;
      for (const card of ownHand) {
        for (const key of statKeys) {
          const v = card?.stats?.[key];
          if (v === null || v === undefined || Number.isNaN(v)) {
            hasNull = true;
          } else {
            const p = computePoolPercentile(v, key, allCards, statMeta[key]?.direction || "higher");
            if (p <= 0.12) hasLowOutlier = true;
          }
        }
      }
      return hasNull ? 0.81 : hasLowOutlier ? 0.67 : 0.5;
    }
    case "one_team_one_dream": {
      if (cardAvgs.length < 2) return 0.4;
      const mean = cardAvgs.reduce((a, b) => a + b, 0) / cardAvgs.length;
      const variance = cardAvgs.reduce((a, b) => a + (b - mean) ** 2, 0) / cardAvgs.length;
      const stdDev = Math.sqrt(variance);
      return stdDev >= 0.18 ? 0.71 : 0.54;
    }
    case "game_of_questions":
      return 0.84;
    case "timeout":
      return 0.74;
    case "vuvuzela":
      return 0.64;
    case "empty_vessel":
      return 0.61;
    case "score_sheet":
      return 0.58;
    case "bomb_squad":
      return cardAvgs.some((a) => a >= 0.65) ? 0.63 : 0.5;
    case "vk":
      return avgChemTier < 0.8 && cardAvgs.reduce((a, b) => a + b, 0) / Math.max(1, cardAvgs.length) < 0.45
        ? 0.62
        : 0.46;
    case "bucs_play_app":
      return 0.52;
    default:
      return 0.5;
  }
}

/**
 * Choose 1 of the offered pre-game power-ups for AI using ONLY its own arranged hand (strictly no-peek).
 */
export function chooseAiPowerUpDraft(state, aiSide, cardsData, chemistry) {
  const offers = state?.powerUpOffers?.[aiSide] || [];
  if (offers.length === 0) {
    throw new Error(`No power-up offers available for Player ${aiSide}`);
  }
  if (offers.length === 1) return offers[0];

  const allCards = getCardList(cardsData);
  const cardsById = buildCardsMap(cardsData);
  const statMeta = Array.isArray(cardsData) ? {} : cardsData?.statMeta || {};
  const ownIds = aiSide === "A" ? state.handA || [] : state.handB || [];
  const ownHand = ownIds.map((id) => cardsById.get(id)).filter(Boolean);
  const sideCfg = getPlayerSideConfig(state, aiSide);

  let bestId = offers[0];
  let bestScore = -Infinity;
  for (const id of offers) {
    const score = scoreDraftPowerUpOffer(id, ownHand, statMeta, allCards, chemistry, sideCfg);
    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }
  return bestId;
}

/**
 * Smartest situational no-peek power-up decision for AI.
 * Strictly NEVER inspects hidden opponent cards, opponent picks, or an Empty-Vessel-hidden category.
 * Returns `{ powerUpId, payload, reason }` or `null`.
 */
export function chooseAiPowerUpDecision(state, aiSide, cardsData, chemistry) {
  const eligible = getEligiblePowerUps(state, aiSide, cardsData);
  if (eligible.length === 0) return null;

  const oppSide = aiSide === "A" ? "B" : "A";
  const allCards = getCardList(cardsData);
  const cardsById = buildCardsMap(cardsData);
  const statMeta = Array.isArray(cardsData) ? {} : cardsData?.statMeta || {};

  const ownIds = aiSide === "A" ? state.handA || [] : state.handB || [];
  const ownDiscardIds = aiSide === "A" ? state.discardA || [] : state.discardB || [];
  const ownLostIds = state.lostCards?.[aiSide] || [];
  const ownHand = ownIds.map((id) => cardsById.get(id)).filter(Boolean);
  const sideCfg = getPlayerSideConfig(state, aiSide);

  const catHidden = isCategoryHiddenFrom(state, aiSide);
  const visibleCategory =
    state.phase === "select_cards" && !catHidden ? state.currentRound?.category || null : null;
  const isReverse = Boolean(state.currentRound?.reverseSocial);
  const oppScore = state.score?.[oppSide] || 0;
  const ownScore = state.score?.[aiSide] || 0;
  const targetWins = state.targetWins || 3;
  const facingMatchPoint = oppScore >= targetWins - 1;
  const onMatchPoint = ownScore >= targetWins - 1;
  const isLateMatch = ownHand.length <= 3 || facingMatchPoint || onMatchPoint;
  const oppLocked = state.currentRound?.picks?.[oppSide] !== null;

  const currentEval = visibleCategory
    ? evaluateOwnHandForCategory(ownHand, visibleCategory, statMeta, allCards, chemistry, sideCfg, {
        reverse: isReverse,
      })
    : null;
  const bestPct = currentEval ? currentEval.peak : 0.5;
  const ownEvalChem = evaluateHandChemistry(ownHand, chemistry, sideCfg);

  const has = (id) => eligible.includes(id);

  // 1. Game of Questions: high-value info before picking on opponent's turn
  if (has("game_of_questions") && oppLocked && ownHand.length >= 2) {
    return { powerUpId: "game_of_questions", payload: {}, reason: "Reveal locked opponent Battle Score" };
  }

  // 2. Timeout: scrap opponent's chosen category when our hand looks weak
  if (has("timeout") && oppLocked && visibleCategory && bestPct < 0.42) {
    return { powerUpId: "timeout", payload: {}, reason: "Scrap weak category after opponent lock" };
  }

  // 3. Reverse Social: flip when inverted best percentile beats normal by >= 0.20 (null counts as 0.98)
  if (has("reverse_social") && visibleCategory && !isReverse) {
    const revEval = evaluateOwnHandForCategory(ownHand, visibleCategory, statMeta, allCards, chemistry, sideCfg, {
      reverse: true,
    });
    if (revEval.peak - bestPct >= 0.2) {
      return { powerUpId: "reverse_social", payload: {}, reason: "Reverse Social turns category in AI's favour" };
    }
  }

  // 4. Chairman: designate a teammate that unlocks >= +2 total chemistry across hand
  if (has("chairman") && ownHand.length >= 3) {
    let bestTarget = null;
    let bestGain = 0;
    for (const card of ownHand) {
      if (card.isCaptainCard || sideCfg.chairmanCardIds.includes(card.id)) continue;
      const testCfg = {
        ...sideCfg,
        chairmanCardIds: [...sideCfg.chairmanCardIds, card.id],
      };
      const afterChem = evaluateHandChemistry(ownHand, chemistry, testCfg);
      const gain = afterChem.totalTier - ownEvalChem.totalTier;
      if (gain > bestGain) {
        bestGain = gain;
        bestTarget = card.id;
      }
    }
    if (bestTarget && bestGain >= 2) {
      return {
        powerUpId: "chairman",
        payload: { targetCardId: bestTarget },
        reason: `Chairman adds +${bestGain} chemistry tier`,
      };
    }
  }

  // 5. Bomb Squad: pull back a lost card if it significantly improves current stat or overall quality
  if (has("bomb_squad") && ownLostIds.length >= 1 && ownHand.length >= 1) {
    const lostCards = ownLostIds.map((id) => cardsById.get(id)).filter(Boolean);
    let bestSwap = null;
    let bestGain = 0;

    if (visibleCategory) {
      const effDir = isReverse
        ? (statMeta[visibleCategory]?.direction || "higher") === "lower"
          ? "higher"
          : "lower"
        : statMeta[visibleCategory]?.direction || "higher";
      for (const lc of lostCards) {
        const lVal = lc.stats?.[visibleCategory];
        const lPct =
          lVal === null || lVal === undefined || Number.isNaN(lVal)
            ? isReverse
              ? 0.98
              : -0.15
            : computePoolPercentile(lVal, visibleCategory, allCards, effDir);
        for (let i = 0; i < ownHand.length; i += 1) {
          const handCard = ownHand[i];
          const hPct = currentEval?.pcts[i] ?? 0;
          const gain = lPct - Math.max(bestPct, hPct);
          if (gain > bestGain) {
            bestGain = gain;
            bestSwap = { lostCardId: lc.id, targetCardId: handCard.id };
          }
        }
      }
      if (bestSwap && bestGain >= 0.2) {
        return {
          powerUpId: "bomb_squad",
          payload: bestSwap,
          reason: "Recover stronger lost card for active category",
        };
      }
    } else {
      const weakest = ownHand
        .map((c) => ({ id: c.id, avg: computeAvgCardPercentile(c, statMeta, allCards), isCap: Boolean(c.isCaptainCard) }))
        .sort((a, b) => a.avg - b.avg)[0];
      const strongestLost = lostCards
        .map((c) => ({ id: c.id, avg: computeAvgCardPercentile(c, statMeta, allCards) }))
        .sort((a, b) => b.avg - a.avg)[0];
      if (weakest && strongestLost && !weakest.isCap && strongestLost.avg - weakest.avg >= 0.18) {
        return {
          powerUpId: "bomb_squad",
          payload: { lostCardId: strongestLost.id, targetCardId: weakest.id },
          reason: "Recover stronger lost card over weakest hand card",
        };
      }
    }
  }

  // 6. Score Sheet: use on own pick before choosing category when options are close
  if (has("score_sheet") && state.phase === "choose_category" && ownHand.length >= 2) {
    const opts = state.currentRound?.categoryOptions || [];
    if (opts.length >= 2) {
      const s0 = evaluateOwnHandForCategory(ownHand, opts[0], statMeta, allCards, chemistry, sideCfg).score;
      const s1 = evaluateOwnHandForCategory(ownHand, opts[1], statMeta, allCards, chemistry, sideCfg).score;
      if (Math.abs(s0 - s1) < 0.15 || facingMatchPoint) {
        return { powerUpId: "score_sheet", payload: {}, reason: "Scout opponent names & tiers before pick" };
      }
    }
  }

  // 7. Double Pit: borrow adjacent neighbour's stronger raw stat onto a better chemistry/weaker card
  if (has("double_pit") && visibleCategory && ownHand.length >= 2 && currentEval) {
    let bestPair = null;
    let bestGain = 0;
    const effDir = currentEval.effDir;
    for (let i = 0; i < ownHand.length; i += 1) {
      const playedCard = ownHand[i];
      const playedChem = ownEvalChem.cards[i];
      const neighbors = [i - 1, i + 1].filter((n) => n >= 0 && n < ownHand.length);
      for (const j of neighbors) {
        const donorCard = ownHand[j];
        const borrowedScore = computeBattleScore(
          donorCard?.stats?.[visibleCategory],
          visibleCategory,
          statMeta,
          playedChem?.pct || 0,
          sideCfg,
          { effectiveDirection: effDir }
        ).battleScore;
        const borrowedPct =
          borrowedScore === null || borrowedScore === undefined || Number.isNaN(borrowedScore)
            ? isReverse
              ? 0.98
              : -0.15
            : computePoolPercentile(borrowedScore, visibleCategory, allCards, effDir);
        const gain = borrowedPct - bestPct;
        const preservesBetterCard = j === currentEval.bestIdx && i !== currentEval.bestIdx && borrowedPct >= bestPct - 0.02;
        if (gain >= 0.08 && gain > bestGain) {
          bestGain = gain;
          bestPair = { playedCardId: playedCard.id, donorCardId: donorCard.id };
        } else if (!bestPair && preservesBetterCard) {
          bestPair = { playedCardId: playedCard.id, donorCardId: donorCard.id };
          bestGain = 0.01;
        }
      }
    }
    if (bestPair && (bestGain >= 0.08 || (isLateMatch && bestGain > 0))) {
      return {
        powerUpId: "double_pit",
        payload: bestPair,
        reason: "Borrow adjacent neighbour stat while preserving hand",
      };
    }
  }

  // 8. 1 Team 1 Dream: use rest-of-deck mean when it beats best card by >= 0.12
  if (has("one_team_one_dream") && visibleCategory && currentEval) {
    const allDeckCards = [...ownIds, ...ownDiscardIds].map((id) => cardsById.get(id)).filter(Boolean);
    const effDir = currentEval.effDir;
    let bestDreamGain = 0;
    for (let i = 0; i < ownHand.length; i += 1) {
      const card = ownHand[i];
      const others = allDeckCards.filter((c) => c.id !== card.id);
      const validVals = others
        .map((c) => c.stats?.[visibleCategory])
        .filter((v) => v !== null && v !== undefined && !Number.isNaN(v))
        .map(Number);
      if (validVals.length === 0) continue;
      const mean = validVals.reduce((a, b) => a + b, 0) / validVals.length;
      const chemPct = ownEvalChem.cards[i]?.pct || 0;
      const bs = computeBattleScore(mean, visibleCategory, statMeta, chemPct, sideCfg, {
        effectiveDirection: effDir,
      }).battleScore;
      const pct = computePoolPercentile(bs, visibleCategory, allCards, effDir);
      const gain = pct - bestPct;
      if (gain > bestDreamGain) bestDreamGain = gain;
    }
    if (bestDreamGain >= 0.12) {
      return { powerUpId: "one_team_one_dream", payload: {}, reason: "Team mean boosts active Battle Score" };
    }
  }

  // 9. Mirror Blocking: equalize raw stat when weak but holding a high-chemistry card (>= Tier 2)
  if (has("mirror_blocking") && visibleCategory && bestPct < 0.45) {
    const maxChemTier = ownEvalChem.cards.reduce((m, c) => Math.max(m, c?.tier || 0), 0);
    if (maxChemTier >= 2) {
      return {
        powerUpId: "mirror_blocking",
        payload: {},
        reason: "Mirror raw stat and win on chemistry tier",
      };
    }
  }

  // 10. 1.5s Team: replace a very weak card (avg percentile < 0.30, not an active Talisman)
  if (has("one_five_team") && ownHand.length >= 1) {
    const weak = ownHand
      .map((c) => ({
        id: c.id,
        avg: computeAvgCardPercentile(c, statMeta, allCards),
        isCap: Boolean(c.isCaptainCard),
      }))
      .filter((x) => !x.isCap)
      .sort((a, b) => a.avg - b.avg)[0];
    if (weak && weak.avg < 0.3) {
      return {
        powerUpId: "one_five_team",
        payload: { targetCardId: weak.id },
        reason: "Upgrade weak card with 1.5s Team draft",
      };
    }
  }

  // 11. Exchange Student: swap a very weak edge card (< 0.28) on own pick
  if (has("exchange_student") && ownHand.length >= 1 && !oppLocked) {
    const first = ownHand[0];
    const last = ownHand[ownHand.length - 1];
    const firstAvg = computeAvgCardPercentile(first, statMeta, allCards);
    const lastAvg = computeAvgCardPercentile(last, statMeta, allCards);
    const candidate =
      !first.isCaptainCard && (firstAvg <= lastAvg || last.isCaptainCard)
        ? { edge: "first", avg: firstAvg }
        : !last.isCaptainCard
          ? { edge: "last", avg: lastAvg }
          : null;
    if (candidate && candidate.avg < 0.28) {
      return {
        powerUpId: "exchange_student",
        payload: { edge: candidate.edge },
        reason: "Trade weak edge card via Exchange Student",
      };
    }
  }

  // 12. Empty Vessel: hide category name when holding a strong specialist (>= 0.72)
  if (has("empty_vessel") && visibleCategory && !oppLocked && bestPct >= 0.72) {
    return {
      powerUpId: "empty_vessel",
      payload: {},
      reason: "Conceal strong specialist category pick",
    };
  }

  // 13. Vuvuzela: strip opponent chemistry on competitive pivotal rounds
  if (has("vuvuzela") && visibleCategory && bestPct >= 0.5 && isLateMatch) {
    return {
      powerUpId: "vuvuzela",
      payload: {},
      reason: "Neutralise opponent chemistry on pivotal round",
    };
  }

  // 14. VK: high-variance underdog flip
  if (has("vk") && visibleCategory && (bestPct < 0.35 || (facingMatchPoint && bestPct < 0.5))) {
    return {
      powerUpId: "vk",
      payload: {},
      reason: "Underdog VK coin flip",
    };
  }

  // 15. BUCS Play App: safe fallback late in match (never peeks at opponent)
  if (has("bucs_play_app") && visibleCategory && ownHand.length <= 2) {
    return {
      powerUpId: "bucs_play_app",
      payload: {},
      reason: "Confirm exact raw stat in endgame",
    };
  }

  return null;
}

/**
 * Helper to resolve a tie/win check for revealed Game of Questions Battle Score.
 */
export function compareAgainstRevealedScore(ownScore, revealedOppScore, direction, nullWins = false) {
  return compareBattleScores(ownScore, revealedOppScore, direction, { nullWins });
}

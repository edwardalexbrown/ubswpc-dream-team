/**
 * Straight-row adjacency hand chemistry, Talisman aura, deck ordering optimizer, and battle score math.
 */

import { mergeConfig } from "./config.js";

/**
 * Round a finite number to 2 decimal places.
 */
export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Return lexicographically sorted pair key for chemistry.json lookup.
 */
export function getPairKey(playerIdA, playerIdB) {
  return playerIdA < playerIdB
    ? `${playerIdA}|${playerIdB}`
    : `${playerIdB}|${playerIdA}`;
}

/**
 * Look up shared match/season/team data between two distinct players.
 */
export function getPairData(chemistry, playerIdA, playerIdB) {
  if (!playerIdA || !playerIdB || playerIdA === playerIdB) {
    return null;
  }
  const key = getPairKey(playerIdA, playerIdB);
  return chemistry?.pairs?.[key] || null;
}

/**
 * Return all constituent playerIds for a card (length 2 for Duo cards, length 1 for solo cards).
 */
export function getCardPlayerIds(card) {
  if (Array.isArray(card?.playerIds) && card.playerIds.length > 0) {
    return card.playerIds.filter(Boolean);
  }
  return card?.playerId ? [card.playerId] : [];
}

/**
 * Return true if two cards share any constituent playerId.
 */
export function cardsSharePlayer(cardA, cardB) {
  const idsA = getCardPlayerIds(cardA);
  const idsB = new Set(getCardPlayerIds(cardB));
  return idsA.some((id) => idsB.has(id));
}

/**
 * Return the list of active seasons a card participates in for chemistry scoping.
 */
export function getActiveSeasons(card) {
  if (Array.isArray(card?.seasons) && card.seasons.length > 0) {
    return card.seasons;
  }
  if (card?.season && card.season !== "Career" && card.season !== "All") {
    return [card.season];
  }
  return [];
}

const playerHistoryCache = new WeakMap();

/**
 * Build (and cache per chemistry object) each player's full Career season & team-season history
 * from `chemistry.pairs`.
 */
function getPlayerHistoryIndex(chemistry) {
  if (!chemistry || typeof chemistry !== "object") {
    return {
      seasonsByPlayer: new Map(),
      teamSeasonsByPlayer: new Map(),
    };
  }
  const cached = playerHistoryCache.get(chemistry);
  if (cached) return cached;

  const seasonsByPlayer = new Map();
  const teamSeasonsByPlayer = new Map();

  const addSeason = (pid, season) => {
    if (!pid || !season) return;
    let set = seasonsByPlayer.get(pid);
    if (!set) {
      set = new Set();
      seasonsByPlayer.set(pid, set);
    }
    set.add(season);
  };

  const addTeamSeason = (pid, season, team) => {
    if (!pid || !season || !team) return;
    let set = teamSeasonsByPlayer.get(pid);
    if (!set) {
      set = new Set();
      teamSeasonsByPlayer.set(pid, set);
    }
    set.add(`${season}|${team}`);
  };

  const pairs = chemistry.pairs || {};
  for (const [pairKey, pair] of Object.entries(pairs)) {
    const [pidA, pidB] = pairKey.split("|");
    if (!pidA || !pidB || !pair) continue;
    if (pair.bySeason && typeof pair.bySeason === "object") {
      for (const [sk, entry] of Object.entries(pair.bySeason)) {
        addSeason(pidA, sk);
        addSeason(pidB, sk);
        if ((entry?.m || 0) >= 1 && Array.isArray(entry.t)) {
          for (const team of entry.t) {
            addTeamSeason(pidA, sk, team);
            addTeamSeason(pidB, sk, team);
          }
        }
      }
    } else if (Array.isArray(pair.s)) {
      for (const sk of pair.s) {
        addSeason(pidA, sk);
        addSeason(pidB, sk);
        if ((pair.m || 0) >= 1 && Array.isArray(pair.t)) {
          for (const team of pair.t) {
            addTeamSeason(pidA, sk, team);
            addTeamSeason(pidB, sk, team);
          }
        }
      }
    }
  }

  const index = { seasonsByPlayer, teamSeasonsByPlayer };
  playerHistoryCache.set(chemistry, index);
  return index;
}

/**
 * Return a player's full Career season list for Battle Mode links across all card types
 * (for Duo cards, returns the union of both players' Career seasons).
 */
function getCareerSeasonsForCard(card, chemistry) {
  const result = new Set(getActiveSeasons(card));
  const { seasonsByPlayer } = getPlayerHistoryIndex(chemistry);
  for (const pid of getCardPlayerIds(card)) {
    const hist = seasonsByPlayer.get(pid);
    if (hist) {
      for (const s of hist) {
        result.add(s);
      }
    }
  }
  return [...result];
}

function getCareerSeasonsForPlayerId(pid, fallbackCard, chemistry) {
  const result = new Set(getActiveSeasons(fallbackCard));
  const { seasonsByPlayer } = getPlayerHistoryIndex(chemistry);
  const hist = pid ? seasonsByPlayer.get(pid) : null;
  if (hist) {
    for (const s of hist) {
      result.add(s);
    }
  }
  return [...result];
}

function evaluateSinglePairBattleEdge(pidA, cardA, pidB, cardB, chemistry, config) {
  const pair = getPairData(chemistry, pidA, pidB);
  const seasonsA = getCareerSeasonsForPlayerId(pidA, cardA, chemistry);
  const seasonsBSet = new Set(getCareerSeasonsForPlayerId(pidB, cardB, chemistry));
  const overlapSeasons = seasonsA.filter((s) => seasonsBSet.has(s));

  let m = 0;
  let bothScoredGames = 0;
  const sharedTeamsSet = new Set();

  if (overlapSeasons.length > 0 && pair) {
    if (pair.bySeason && typeof pair.bySeason === "object") {
      for (const sk of overlapSeasons) {
        const entry = pair.bySeason[sk];
        if (!entry) continue;
        m += entry.m || 0;
        bothScoredGames += entry.g || 0;
        for (const tk of entry.t || []) {
          sharedTeamsSet.add(tk);
        }
      }
    } else {
      const pairSeasons = Array.isArray(pair.s)
        ? pair.s.filter((s) => overlapSeasons.includes(s))
        : [];
      if (pairSeasons.length > 0) {
        m = pair.m || 0;
        bothScoredGames = pair.g || 0;
        for (const tk of pair.t || []) {
          sharedTeamsSet.add(tk);
        }
      }
    }
  }

  const sharedTeams = [...sharedTeamsSet].sort();
  const pairKey = getPairKey(pidA, pidB);
  const drillVal = config.runLinks?.[pairKey] || chemistry?.runLinks?.[pairKey] || 0;
  const isChemDrill = Boolean(drillVal > 0);
  const isGkBonus = Boolean((cardA.isGK === true || cardB.isGK === true) && m >= 1);

  let pts = 0;
  let tier = "none";
  if (isChemDrill || bothScoredGames >= 1 || isGkBonus) {
    pts = 2;
    tier = "strong";
  } else if (overlapSeasons.length >= 1) {
    pts = 1;
    tier = "era";
  }

  const reasonParts = [];
  if (isChemDrill) reasonParts.push("Chemistry Drill (+2)");
  if (bothScoredGames >= 1) {
    reasonParts.push(`Both scored (${bothScoredGames}g, ${overlapSeasons.join(", ")})`);
  } else if (isGkBonus) {
    reasonParts.push(`GK shared match (${m}m, ${overlapSeasons.join(", ")})`);
  } else if (pts === 1) {
    reasonParts.push(`Shared season (${overlapSeasons.join(", ")})`);
  } else if (!isChemDrill) {
    reasonParts.push("Different era (0 overlapping seasons)");
  }

  return {
    pts,
    tier,
    sharedMatches: m,
    bothScoredGames,
    overlappingSeasons: overlapSeasons,
    sharedTeams,
    isGkBonus,
    isChemDrill,
    reason: reasonParts.join(" · "),
  };
}

/**
 * Evaluate the Battle Mode straight-row adjacency edge between two cards.
 * Every card type forms adjacent links using each player's full Career season/match history:
 * - +0: zero overlapping Career seasons
 * - +1: 1+ overlapping Career seasons (works across 1s/2s and Men's/Women's in Mixed mode)
 * - +2: 1+ shared game where both scored (bySeason[sk].g >= 1) OR either card is GK (isGK === true)
 *       with 1+ shared match (bySeason[sk].m >= 1) OR an active Campaign A run-only Chemistry Drill link.
 * For Duo cards, evaluates against each constituent player and takes the single best edge (never stacking points).
 */
export function evaluateBattleEdge(cardA, cardB, chemistry, rawConfig) {
  const zeroResult = {
    pts: 0,
    tier: "none",
    sharedMatches: 0,
    bothScoredGames: 0,
    overlappingSeasons: [],
    sharedTeams: [],
    isGkBonus: false,
    isChemDrill: false,
    reason: "No link",
  };

  if (!cardA || !cardB || cardA.id === cardB.id || cardsSharePlayer(cardA, cardB)) {
    return zeroResult;
  }

  const config = mergeConfig(rawConfig);
  const pidsA = getCardPlayerIds(cardA);
  const pidsB = getCardPlayerIds(cardB);
  let best = null;

  for (const pidA of pidsA) {
    for (const pidB of pidsB) {
      const cand = evaluateSinglePairBattleEdge(pidA, cardA, pidB, cardB, chemistry, config);
      if (
        !best ||
        cand.pts > best.pts ||
        (cand.pts === best.pts && cand.bothScoredGames > best.bothScoredGames) ||
        (cand.pts === best.pts && cand.bothScoredGames === best.bothScoredGames && cand.sharedMatches > best.sharedMatches) ||
        (cand.pts === best.pts && cand.bothScoredGames === best.bothScoredGames && cand.sharedMatches === best.sharedMatches && cand.overlappingSeasons.length > best.overlappingSeasons.length)
      ) {
        best = cand;
      }
    }
  }

  return best || zeroResult;
}

/**
 * Evaluate Talisman across-deck boost for `card` from all other remaining cards in `remainingHand`.
 * While a Talisman (`isCaptainCard`) remains in hand, any teammate in the deck/hand who appeared
 * in that captain's team during the season they were captain (evaluated against the teammate's
 * player history, regardless of card type/season version or position) gains +1 chemistry point
 * (configurable via `captainAuraBonusTiers`).
 */
export function evaluateTalismanAura(card, remainingHand, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const bonusPerTalisman = config.captainAuraBonusTiers ?? 1;
  if (!card || !Array.isArray(remainingHand) || bonusPerTalisman <= 0) {
    return { talismanBonusPts: 0, talismanSources: [] };
  }

  const { seasonsByPlayer, teamSeasonsByPlayer } = getPlayerHistoryIndex(chemistry);
  const chairmanIds = new Set(Array.isArray(config.chairmanCardIds) ? config.chairmanCardIds : []);
  const cardCareerSeasons = chairmanIds.size > 0
    ? new Set(getCareerSeasonsForCard(card, chemistry))
    : null;
  const talismanSources = [];
  let talismanBonusPts = 0;

  const cardPids = getCardPlayerIds(card);
  for (let i = 0; i < remainingHand.length; i += 1) {
    const other = remainingHand[i];
    if (!other || other.id === card.id || cardsSharePlayer(card, other)) {
      continue;
    }

    let countedAsRealTalisman = false;
    if (other.isCaptainCard && other.season) {
      const matched = other.team
        ? cardPids.some((pid) => Boolean(teamSeasonsByPlayer.get(pid)?.has(`${other.season}|${other.team}`)))
        : cardPids.some((pid) => Boolean(seasonsByPlayer.get(pid)?.has(other.season)));

      if (matched) {
        countedAsRealTalisman = true;
        talismanBonusPts += bonusPerTalisman;
        talismanSources.push({
          id: other.id,
          playerId: other.playerId,
          name: other.name,
          season: other.season,
          team: other.team,
        });
      }
    }

    if (!countedAsRealTalisman && chairmanIds.has(other.id) && cardCareerSeasons) {
      const otherCareerSeasons = getCareerSeasonsForCard(other, chemistry);
      const sharesSeason = otherCareerSeasons.some((s) => cardCareerSeasons.has(s));
      if (sharesSeason) {
        talismanBonusPts += bonusPerTalisman;
        talismanSources.push({
          id: other.id,
          playerId: other.playerId,
          name: other.name,
          season: other.season,
          team: other.team,
          isChairman: true,
        });
      }
    }
  }

  return { talismanBonusPts, talismanSources };
}

/**
 * Return true if the card is an Anchor special card (puts self and immediate Battle Mode neighbours on 3/3 full chemistry while in hand).
 */
export function isAnchorCard(card) {
  return Boolean(card && (card.tier === "Anchor" || card.type === "anchor"));
}

/**
 * Evaluate straight-row adjacency chemistry + Talisman aura + Anchor aura across the ordered `remainingHand`.
 */
export function evaluateHandChemistry(remainingHand, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const hand = Array.isArray(remainingHand) ? remainingHand : [];
  const edges = [];

  for (let i = 0; i < hand.length - 1; i += 1) {
    const leftCard = hand[i];
    const rightCard = hand[i + 1];
    const edge = evaluateBattleEdge(leftCard, rightCard, chemistry, config);
    edges.push({
      index: i,
      leftId: leftCard?.id || null,
      rightId: rightCard?.id || null,
      leftName: leftCard?.name || null,
      rightName: rightCard?.name || null,
      ...edge,
    });
  }

  const cards = [];
  const byCardId = {};
  const chairmanIds = new Set(Array.isArray(config.chairmanCardIds) ? config.chairmanCardIds : []);
  let totalTier = 0;
  let totalRawPts = 0;

  for (let i = 0; i < hand.length; i += 1) {
    const card = hand[i];
    const leftEdge = i > 0 ? edges[i - 1] : null;
    const rightEdge = i < hand.length - 1 ? edges[i] : null;
    const leftPts = leftEdge?.pts || 0;
    const rightPts = rightEdge?.pts || 0;
    const { talismanBonusPts, talismanSources } = evaluateTalismanAura(card, hand, chemistry, config);
    const runBonusPts = Math.max(0, Number(config.runPlayerChemBonus?.[card?.playerId] || 0));

    const selfIsAnchor = isAnchorCard(card);
    const anchorSources = [];
    if (selfIsAnchor) {
      anchorSources.push({ id: card?.id || null, playerId: card?.playerId || null, name: card?.name || "Anchor", isSelf: true });
    }
    if (i > 0 && isAnchorCard(hand[i - 1])) {
      anchorSources.push({ id: hand[i - 1]?.id || null, playerId: hand[i - 1]?.playerId || null, name: hand[i - 1]?.name || "Anchor", isSelf: false });
    }
    if (i < hand.length - 1 && isAnchorCard(hand[i + 1])) {
      anchorSources.push({ id: hand[i + 1]?.id || null, playerId: hand[i + 1]?.playerId || null, name: hand[i + 1]?.name || "Anchor", isSelf: false });
    }
    const anchorAuraActive = anchorSources.length > 0;

    const rawPts = leftPts + rightPts + talismanBonusPts + runBonusPts;
    const tier = anchorAuraActive ? 3 : Math.min(3, rawPts);
    const pct = config.chemTierBoosts[tier] ?? 0;

    const contribNames = [];
    const reasonParts = [];
    if (anchorAuraActive) {
      const adjAnchors = anchorSources.filter((s) => !s.isSelf);
      for (const src of adjAnchors) {
        if (src.name && !contribNames.includes(src.name)) contribNames.push(src.name);
      }
      if (selfIsAnchor) {
        reasonParts.push("Anchor Aura (Full Chem 3/3)");
      } else {
        reasonParts.push(`Anchor Aura from ${adjAnchors.map((s) => s.name).join(", ")} (Full Chem 3/3)`);
      }
    }
    if (leftPts > 0 && hand[i - 1]?.name) {
      if (!contribNames.includes(hand[i - 1].name)) contribNames.push(hand[i - 1].name);
      reasonParts.push(`Left ${hand[i - 1].name} (+${leftPts})`);
    }
    if (rightPts > 0 && hand[i + 1]?.name) {
      if (!contribNames.includes(hand[i + 1].name)) contribNames.push(hand[i + 1].name);
      reasonParts.push(`Right ${hand[i + 1].name} (+${rightPts})`);
    }
    if (talismanBonusPts > 0) {
      for (const src of talismanSources) {
        if (!contribNames.includes(src.name)) contribNames.push(src.name);
      }
      const srcNames = talismanSources.map((s) => s.name).join(", ");
      reasonParts.push(`Talisman Aura +${talismanBonusPts} (${srcNames})`);
    }
    if (runBonusPts > 0) {
      reasonParts.push(`Pre-training Balloon Bar (+${runBonusPts})`);
    }

    const primaryPartner =
      rightPts >= leftPts && rightPts > 0
        ? hand[i + 1]
        : leftPts > 0
          ? hand[i - 1]
          : talismanSources[0] || anchorSources.find((s) => !s.isSelf) || null;

    const cardChem = {
      cardId: card?.id || null,
      handIndex: i,
      tier,
      maxTier: tier,
      pct,
      rawPts,
      leftPts,
      rightPts,
      leftEdge,
      rightEdge,
      talismanBonusPts,
      talismanSources,
      runBonusPts,
      isTalisman: Boolean(card?.isCaptainCard),
      isChairman: chairmanIds.has(card?.id),
      isAnchor: selfIsAnchor,
      anchorAuraActive,
      anchorSources,
      partnerId: primaryPartner?.id || null,
      partnerPlayerId: primaryPartner?.playerId || null,
      partnerName: contribNames.length > 0 ? contribNames.join(" + ") : null,
      reason: reasonParts.length > 0 ? reasonParts.join(" · ") : "No active link in hand",
    };

    cards.push(cardChem);
    if (card?.id) {
      byCardId[card.id] = cardChem;
    }
    totalTier += tier;
    totalRawPts += rawPts;
  }

  return {
    edges,
    cards,
    byCardId,
    totalTier,
    totalRawPts,
    avgTier: hand.length > 0 ? round2(totalTier / hand.length) : 0,
  };
}

/**
 * Return unified adjacency chemistry for a specific card or hand index inside `remainingHand`.
 */
export function getCardAdjacencyChemistry(cardOrIndex, remainingHand, chemistry, rawConfig) {
  const hand = Array.isArray(remainingHand) ? remainingHand : [];
  const evaluation = evaluateHandChemistry(hand, chemistry, rawConfig);
  if (typeof cardOrIndex === "number") {
    return evaluation.cards[cardOrIndex] || null;
  }
  if (cardOrIndex?.id && evaluation.byCardId[cardOrIndex.id]) {
    return evaluation.byCardId[cardOrIndex.id];
  }
  const idx = hand.findIndex((c) => c && cardOrIndex && (c.id === cardOrIndex.id || c.playerId === cardOrIndex.playerId));
  if (idx >= 0) {
    return evaluation.cards[idx];
  }
  const config = mergeConfig(rawConfig);
  return {
    cardId: cardOrIndex?.id || null,
    handIndex: -1,
    tier: 0,
    maxTier: 0,
    pct: config.chemTierBoosts[0] || 0,
    rawPts: 0,
    leftPts: 0,
    rightPts: 0,
    leftEdge: null,
    rightEdge: null,
    talismanBonusPts: 0,
    talismanSources: [],
    isTalisman: Boolean(cardOrIndex?.isCaptainCard),
    partnerId: null,
    partnerPlayerId: null,
    partnerName: null,
    reason: "No active link in hand",
  };
}

/**
 * Compatibility wrapper for Battle Mode pair inspection (returns unified edge evaluation).
 */
export function evaluatePairLink(card, partner, _bucket, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const edge = evaluateBattleEdge(card, partner, chemistry, config);
  const roleTags = [];
  if (edge.isChemDrill) roleTags.push("chemistry_drill");
  if (edge.isGkBonus) roleTags.push("gk_synergy");
  if (edge.bothScoredGames >= 1) roleTags.push("both_scored");

  return {
    pts: edge.pts,
    tier: edge.pts,
    edgeTier: edge.tier,
    pct: config.chemTierBoosts[edge.pts] ?? 0,
    partnerId: partner?.id || null,
    partnerPlayerId: partner?.playerId || null,
    partnerName: partner?.name || null,
    partnerIsGK: Boolean(partner?.isGK),
    partnerIsCaptain: Boolean(partner?.isCaptainCard),
    sharedMatches: edge.sharedMatches,
    bothScoredGames: edge.bothScoredGames,
    sharedSeasons: edge.overlappingSeasons.length,
    sharedTeams: edge.sharedTeams,
    overlappingSeasons: edge.overlappingSeasons,
    isGkBonus: edge.isGkBonus,
    isChemDrill: edge.isChemDrill,
    roleBonus: roleTags.length > 0 ? roleTags.join("+") : null,
    reason: edge.reason,
  };
}

/**
 * Return unified adjacency chemistry for `card` in `remainingHand` (stat-bucket agnostic).
 */
export function getBestCardChemistry(card, remainingHand, _statKeyOrBucket, _statMeta, chemistry, rawConfig) {
  return getCardAdjacencyChemistry(card, remainingHand, chemistry, rawConfig);
}

/**
 * Return unified adjacency chemistry overview for UI display.
 */
export function getCardChemistryOverview(card, remainingHand, _statMeta, chemistry, rawConfig) {
  return getCardAdjacencyChemistry(card, remainingHand, chemistry, rawConfig);
}

/**
 * Find the optimal straight-row deck ordering maximizing total capped chemistry tier
 * (tie-broken by total raw edge sum and minimum individual card tier).
 * Exact permutation search for n <= 8 (5! = 120, 7! = 5,040); greedy + 2-opt fallback for n > 8.
 */
export function optimizeDeckOrder(cards, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  const n = list.length;

  if (n <= 1) {
    const evaluation = evaluateHandChemistry(list, chemistry, config);
    return {
      orderedCards: [...list],
      orderedCardIds: list.map((c) => c.id),
      totalTier: evaluation.totalTier,
      totalRawPts: evaluation.totalRawPts,
      evaluation,
    };
  }

  const edgePts = Array.from({ length: n }, () => new Array(n).fill(0));
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const pts = evaluateBattleEdge(list[i], list[j], chemistry, config).pts;
      edgePts[i][j] = pts;
      edgePts[j][i] = pts;
    }
  }

  const talismanPts = list.map(
    (c) => evaluateTalismanAura(c, list, chemistry, config).talismanBonusPts
  );
  const isAnchor = list.map((c) => isAnchorCard(c));

  const scoreOrder = (order) => {
    let totalTier = 0;
    let edgeSum = 0;
    let minTier = 3;
    for (let k = 0; k < n; k += 1) {
      const idx = order[k];
      const left = k > 0 ? edgePts[order[k - 1]][idx] : 0;
      const right = k < n - 1 ? edgePts[idx][order[k + 1]] : 0;
      if (k < n - 1) edgeSum += right;
      const anchorBoost =
        isAnchor[idx] ||
        (k > 0 && isAnchor[order[k - 1]]) ||
        (k < n - 1 && isAnchor[order[k + 1]]);
      const t = anchorBoost ? 3 : Math.min(3, left + right + talismanPts[idx]);
      totalTier += t;
      if (t < minTier) minTier = t;
    }
    return { totalTier, edgeSum, minTier };
  };

  const isBetterScore = (a, b) => {
    if (!b) return true;
    if (a.totalTier !== b.totalTier) return a.totalTier > b.totalTier;
    if (a.edgeSum !== b.edgeSum) return a.edgeSum > b.edgeSum;
    return a.minTier > b.minTier;
  };

  let bestOrder = list.map((_, idx) => idx);
  let bestScore = null;

  if (n <= 8) {
    const current = new Array(n);
    const used = new Array(n).fill(false);

    const search = (pos) => {
      if (pos === n) {
        const sc = scoreOrder(current);
        if (isBetterScore(sc, bestScore)) {
          bestScore = sc;
          bestOrder = [...current];
        }
        return;
      }
      for (let i = 0; i < n; i += 1) {
        if (used[i]) continue;
        used[i] = true;
        current[pos] = i;
        search(pos + 1);
        used[i] = false;
      }
    };
    search(0);
  } else {
    for (let start = 0; start < n; start += 1) {
      const used = new Array(n).fill(false);
      const order = [start];
      used[start] = true;
      while (order.length < n) {
        const prev = order[order.length - 1];
        let bestNext = -1;
        let bestEdge = -1;
        for (let i = 0; i < n; i += 1) {
          if (used[i]) continue;
          if (edgePts[prev][i] > bestEdge) {
            bestEdge = edgePts[prev][i];
            bestNext = i;
          }
        }
        order.push(bestNext);
        used[bestNext] = true;
      }
      let improved = true;
      let currSc = scoreOrder(order);
      while (improved) {
        improved = false;
        for (let i = 0; i < n - 1; i += 1) {
          for (let j = i + 1; j < n; j += 1) {
            const tmp = order[i];
            order[i] = order[j];
            order[j] = tmp;
            const nextSc = scoreOrder(order);
            if (isBetterScore(nextSc, currSc)) {
              currSc = nextSc;
              improved = true;
            } else {
              order[j] = order[i];
              order[i] = tmp;
            }
          }
        }
      }
      if (isBetterScore(currSc, bestScore)) {
        bestScore = currSc;
        bestOrder = [...order];
      }
    }
  }

  const orderedCards = bestOrder.map((idx) => list[idx]);
  const evaluation = evaluateHandChemistry(orderedCards, chemistry, config);
  return {
    orderedCards,
    orderedCardIds: orderedCards.map((c) => c.id),
    totalTier: evaluation.totalTier,
    totalRawPts: evaluation.totalRawPts,
    evaluation,
  };
}

/**
 * Apply uniform percentage chemistry boost to a raw BUCS stat without mutating raw stats.
 */
export function computeBattleScore(rawValue, statKey, statMeta, chemPct, rawConfig, options = {}) {
  if (rawValue === null || rawValue === undefined || Number.isNaN(rawValue)) {
    return { raw: null, chemPct, battleScore: null };
  }

  const config = mergeConfig(rawConfig);
  const direction = options?.effectiveDirection || statMeta?.[statKey]?.direction || "higher";
  const isSigned = config.signedStats.includes(statKey);
  const isPctCapped = config.percentCappedStats.includes(statKey);

  let val;
  if (direction === "lower") {
    if (isSigned) {
      val = rawValue - Math.abs(rawValue) * chemPct;
    } else {
      val = rawValue * (1 - chemPct);
    }
  } else if (isSigned) {
    val = rawValue + Math.abs(rawValue) * chemPct;
  } else if (isPctCapped) {
    val = rawValue === 0 ? 0 : rawValue + (100 - rawValue) * chemPct;
  } else {
    val = rawValue * (1 + chemPct);
  }

  if (isPctCapped) {
    val = Math.min(100, Math.max(0, val));
  }

  return {
    raw: rawValue,
    chemPct,
    battleScore: round2(val),
  };
}

/**
 * Compare two chemistry-adjusted battle scores given stat direction.
 * Returns "A", "B", or "tie".
 */
export function compareBattleScores(scoreA, scoreB, direction = "higher", options = {}) {
  const nullWins = Boolean(options?.nullWins);
  const aNull = scoreA === null || scoreA === undefined || Number.isNaN(scoreA);
  const bNull = scoreB === null || scoreB === undefined || Number.isNaN(scoreB);

  if (aNull && bNull) return "tie";
  if (aNull) return nullWins ? "A" : "B";
  if (bNull) return nullWins ? "B" : "A";
  if (scoreA === scoreB) return "tie";

  if (direction === "lower") {
    return scoreA < scoreB ? "A" : "B";
  }
  return scoreA > scoreB ? "A" : "B";
}

export const STARTING7_LINKS = {
  gk: ["cb", "lw", "rw"],
  cb: ["gk", "ld", "rd"],
  lw: ["gk", "ld", "pit"],
  rw: ["gk", "rd", "pit"],
  ld: ["cb", "lw", "rd", "pit"],
  rd: ["cb", "rw", "ld", "pit"],
  pit: ["lw", "rw", "ld", "rd"],
};

export function evaluateStarting7Edge(slotA, cardA, slotB, cardB, chemistryData) {
  if (!cardA || !cardB) {
    return {
      pts: 0,
      tier: "dead",
      sharedMatches: 0,
      overlappingSeasons: [],
      sharedTeams: [],
      reason: "Empty slot",
    };
  }
  if (cardA.isDuo || cardB.isDuo) {
    return {
      pts: 0,
      tier: "dead",
      sharedMatches: 0,
      overlappingSeasons: [],
      sharedTeams: [],
      reason: "Duo cards cannot be used in Starting 7",
    };
  }
  if (cardsSharePlayer(cardA, cardB)) {
    return {
      pts: 0,
      tier: "dead",
      sharedMatches: 0,
      overlappingSeasons: [],
      sharedTeams: [],
      reason: "Duplicate playerId",
    };
  }

  const seasonsA = getActiveSeasons(cardA);
  const seasonsB = new Set(getActiveSeasons(cardB));
  const overlapSeasons = seasonsA.filter((s) => seasonsB.has(s));

  if (overlapSeasons.length === 0) {
    return {
      pts: 0,
      tier: "dead",
      sharedMatches: 0,
      overlappingSeasons: [],
      sharedTeams: [],
      reason: "Different era (0 overlapping seasons)",
    };
  }

  const pairData = getPairData(chemistryData, cardA.playerId, cardB.playerId);
  const bySeason = pairData?.bySeason || {};

  let m = 0;
  let bothScored = 0;
  const sharedTeamsSet = new Set();

  for (const sk of overlapSeasons) {
    const sData = bySeason[sk];
    if (!sData) continue;
    m += sData.m || 0;
    bothScored += sData.g || 0;
    for (const tk of sData.t || []) {
      sharedTeamsSet.add(tk);
    }
  }

  const sharedTeams = [...sharedTeamsSet].sort();
  const touchesGkSlot = slotA === "gk" || slotB === "gk";
  const isPrimeCard = (c) => c?.type === "prime" || c?.tier === "Prime";
  const hasPrime = isPrimeCard(cardA) || isPrimeCard(cardB);

  if (hasPrime) {
    if (m >= 1) {
      if (touchesGkSlot) {
        return {
          pts: 2,
          tier: "green",
          sharedMatches: m,
          overlappingSeasons: overlapSeasons,
          sharedTeams,
          reason: `Green Link (GK slot cap): Prime shared match (${m}m in ${overlapSeasons.join(", ")})`,
        };
      }
      return {
        pts: 3,
        tier: "perfect",
        sharedMatches: m,
        overlappingSeasons: overlapSeasons,
        sharedTeams,
        reason: `Perfect Link (Prime): ${m} shared match${m === 1 ? "" : "es"} in ${overlapSeasons.join(", ")}`,
      };
    }

    return {
      pts: 2,
      tier: "green",
      sharedMatches: m,
      overlappingSeasons: overlapSeasons,
      sharedTeams,
      reason: `Green Link (Prime era): shared season (${overlapSeasons.join(", ")})`,
    };
  }

  if (bothScored >= 1 && !touchesGkSlot) {
    return {
      pts: 3,
      tier: "perfect",
      sharedMatches: m,
      overlappingSeasons: overlapSeasons,
      sharedTeams,
      reason: `Perfect Link: both scored in shared match (${overlapSeasons.join(", ")})`,
    };
  }

  if (m >= 1) {
    return {
      pts: 2,
      tier: "green",
      sharedMatches: m,
      overlappingSeasons: overlapSeasons,
      sharedTeams,
      reason:
        bothScored >= 1 && touchesGkSlot
          ? `Green Link (GK slot cap): ${m} shared match${m === 1 ? "" : "es"} (${overlapSeasons.join(", ")})`
          : `Green Link: ${m} shared match${m === 1 ? "" : "es"} (${overlapSeasons.join(", ")})`,
    };
  }

  return {
    pts: 1,
    tier: "orange",
    sharedMatches: m,
    overlappingSeasons: overlapSeasons,
    sharedTeams,
    reason: `Orange Link: shared season${overlapSeasons.length === 1 ? "" : "s"} (${overlapSeasons.join(", ")})`,
  };
}

/**
 * Evaluate a Starting 7 lineup against the water polo link map and chemistry.json.
 */
export function evaluateStarting7(slots, chemistryData) {
  const slotIds = Object.keys(STARTING7_LINKS);
  const seenPlayers = new Set();
  const duplicatePlayerIds = [];
  const duoSlotIds = [];

  for (const id of slotIds) {
    const card = slots?.[id];
    if (card?.isDuo) {
      duoSlotIds.push(id);
    }
    for (const pid of getCardPlayerIds(card)) {
      if (seenPlayers.has(pid)) {
        if (!duplicatePlayerIds.includes(pid)) {
          duplicatePlayerIds.push(pid);
        }
      } else {
        seenPlayers.add(pid);
      }
    }
  }

  const edges = {};
  for (let i = 0; i < slotIds.length; i++) {
    const a = slotIds[i];
    for (const b of STARTING7_LINKS[a]) {
      if (a < b) {
        const key = `${a}|${b}`;
        edges[key] = {
          a,
          b,
          ...evaluateStarting7Edge(a, slots?.[a], b, slots?.[b], chemistryData),
        };
      }
    }
  }

  const slotScores = {};
  let totalChemistry = 0;
  const gkCard = slots?.gk || null;
  const gkOutOfPosition = Boolean(gkCard && !gkCard.isGK);

  for (const id of slotIds) {
    const neighbors = STARTING7_LINKS[id];
    const maxChem = neighbors.length;
    const card = slots?.[id] || null;
    if (!card) {
      slotScores[id] = { chem: 0, maxChem, rawPts: 0 };
      continue;
    }
    let rawPts = 0;
    for (const n of neighbors) {
      const key = id < n ? `${id}|${n}` : `${n}|${id}`;
      rawPts += edges[key]?.pts || 0;
    }
    const chem = (id === "gk" && gkOutOfPosition) || card.isDuo ? 0 : Math.min(maxChem, rawPts);
    slotScores[id] = { chem, maxChem, rawPts };
    totalChemistry += chem;
  }

  return {
    totalChemistry,
    maxTotalChemistry: 24,
    slotScores,
    edges,
    gkOutOfPosition,
    duplicatePlayerIds,
    duoSlotIds,
    // Outfielders in GK are allowed (penalised via 0 chem + 0-share squad stats); duplicates and Duo cards invalidate.
    valid: duplicatePlayerIds.length === 0 && duoSlotIds.length === 0,
  };
}

/**
 * Chemistry-scaled Starting 7 squad stats.
 *
 * Each filled slot contributes its stats scaled by its chemistry share (`chem / maxChem`, 0..1):
 *   - Higher-is-better (`gpg`, `winRate`): `stat * share`  (e.g. 3.0 GPG at 2/4 chem -> 1.5).
 *   - Lower-is-better (`concededPerGame`): `stat * (2 - share)` (0 chem doubles conceded; full chem = real stat).
 * An outfielder in the GK slot has 0 chem, so contributes 0 GPG, 0% win rate, and double conceded.
 *
 * Team totals: Win Rate = mean, Goals/game = sum (also rounded), Conceded/game = mean.
 * Null stats are skipped (mean over non-null; sum treats null as 0).
 */
export function computeStarting7SquadStats(slots, evaluation) {
  const slotIds = Object.keys(STARTING7_LINKS);
  const perSlot = {};
  let gpgRaw = 0;
  let gpgScaled = 0;
  const wrRaw = [];
  const wrScaled = [];
  const concRaw = [];
  const concScaled = [];

  for (const id of slotIds) {
    const card = slots?.[id] || null;
    if (!card) continue;
    const score = evaluation?.slotScores?.[id] || { chem: 0, maxChem: STARTING7_LINKS[id].length };
    const share = score.maxChem > 0 ? Math.max(0, Math.min(1, score.chem / score.maxChem)) : 0;
    const st = card.stats || {};
    const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : null);
    const gpg = num(st.gpg);
    const wr = num(st.winRate);
    const conc = num(st.concededPerGame);

    const row = {
      share,
      outOfPosition: id === "gk" && !card.isGK,
      gpg: gpg === null ? null : gpg * share,
      winRate: wr === null ? null : wr * share,
      concededPerGame: conc === null ? null : conc * (2 - share),
    };
    perSlot[id] = row;

    if (gpg !== null) {
      gpgRaw += gpg;
      gpgScaled += row.gpg;
    }
    if (wr !== null) {
      wrRaw.push(wr);
      wrScaled.push(row.winRate);
    }
    if (conc !== null) {
      concRaw.push(conc);
      concScaled.push(row.concededPerGame);
    }
  }

  const mean = (arr) => (arr.length ? arr.reduce((a, b) => a + b, 0) / arr.length : null);
  return {
    perSlot,
    raw: {
      winRate: mean(wrRaw),
      goalsPerGame: gpgRaw,
      goalsPerGameRounded: Math.round(gpgRaw),
      concededPerGame: mean(concRaw),
    },
    scaled: {
      winRate: mean(wrScaled),
      goalsPerGame: gpgScaled,
      goalsPerGameRounded: Math.round(gpgScaled),
      concededPerGame: mean(concScaled),
    },
  };
}

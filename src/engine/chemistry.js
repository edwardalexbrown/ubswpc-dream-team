/**
 * Dynamic 3-tier hand chemistry, GK/Captain role bonuses, and battle score math.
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

function buildLinkReason(tier, m, sCount, isGkBonus, isGkPerfect, isCaptainAura, isCaptainSquad) {
  const parts = [];
  if (isGkPerfect) {
    parts.push(`GK Perfect Link (${m} shared matches, Defence)`);
  } else if (isGkBonus) {
    parts.push(m > 0 ? `GK Synergy (${m} matches, Defence)` : "GK Defence Unit");
  }
  if (isCaptainSquad) {
    parts.push("Captain Squadmate Link");
  } else if (isCaptainAura) {
    parts.push("Captain Aura (+1 tier)");
  }
  if (parts.length === 0) {
    if (tier === 3) {
      parts.push(`Tier 3 Link (${m} matches, ${sCount} seasons)`);
    } else if (tier === 2) {
      parts.push(`Tier 2 Link (${m} matches, ${sCount} seasons)`);
    } else if (tier === 1) {
      parts.push(`Tier 1 Link (${m} matches)`);
    } else {
      parts.push("No shared link");
    }
  } else if (m > 0 && !isGkPerfect) {
    parts.push(`${m}m/${sCount}s`);
  }
  return parts.join(" · ");
}

/**
 * Evaluate the chemistry link from `partner` onto `card` for a given stat bucket.
 */
export function evaluatePairLink(card, partner, bucket, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const zeroResult = {
    tier: 0,
    pct: config.chemTierBoosts[0] || 0,
    partnerId: null,
    partnerPlayerId: null,
    partnerName: null,
    partnerIsGK: false,
    partnerIsCaptain: false,
    sharedMatches: 0,
    sharedSeasons: 0,
    sharedTeams: [],
    roleBonus: null,
    reason: "No active link in hand",
  };

  if (!card || !partner || card.id === partner.id || card.playerId === partner.playerId) {
    return zeroResult;
  }

  const th = config.chemThresholds;
  const pair = getPairData(chemistry, card.playerId, partner.playerId);
  const m = pair?.m || 0;
  const sList = Array.isArray(pair?.s) ? pair.s : [];
  const sCount = sList.length;
  const tList = Array.isArray(pair?.t) ? pair.t : [];

  let tier = 0;
  if (m >= th.tier3Matches || sCount >= th.tier3Seasons || (m >= 10 && sCount >= 2)) {
    tier = 3;
  } else if (m >= th.tier2Matches || sCount >= th.tier2Seasons) {
    tier = 2;
  } else if (m >= th.tier1Matches) {
    tier = 1;
  }

  const roleTags = [];
  let isGkBonus = false;
  let isGkPerfect = false;
  let isCaptainAura = false;
  let isCaptainSquad = false;

  if (bucket === "defence" && (card.isGK || partner.isGK)) {
    if (m >= th.gkPerfectMatches) {
      tier = 3;
      isGkPerfect = true;
      roleTags.push("gk_perfect");
    } else if (m >= 1) {
      tier = Math.min(3, tier + 1);
      isGkBonus = true;
      roleTags.push("gk_synergy");
    } else if (config.gkDefenceMinTier > 0 && (card.gender === partner.gender || partner.isGK)) {
      tier = Math.max(tier, config.gkDefenceMinTier);
      isGkBonus = true;
      roleTags.push("gk_unit");
    }
  }

  if (partner.isCaptainCard) {
    const aura = config.captainAuraBonusTiers ?? 1;
    tier = Math.min(3, Math.max(1, tier + aura));
    isCaptainAura = true;
    roleTags.push("captain_aura");

    if (pair && sList.includes(partner.season) && tList.includes(partner.team)) {
      tier = Math.max(tier, 3);
      isCaptainSquad = true;
      roleTags.push("captain_squadmate");
    }
  }

  return {
    tier,
    pct: config.chemTierBoosts[tier] ?? 0,
    partnerId: partner.id,
    partnerPlayerId: partner.playerId,
    partnerName: partner.name,
    partnerIsGK: Boolean(partner.isGK),
    partnerIsCaptain: Boolean(partner.isCaptainCard),
    sharedMatches: m,
    sharedSeasons: sCount,
    sharedTeams: tList,
    roleBonus: roleTags.length > 0 ? roleTags.join("+") : null,
    reason: buildLinkReason(tier, m, sCount, isGkBonus, isGkPerfect, isCaptainAura, isCaptainSquad),
  };
}

function isBetterLink(candidate, currentBest) {
  if (!currentBest) return true;
  if (candidate.tier !== currentBest.tier) return candidate.tier > currentBest.tier;
  if (candidate.sharedMatches !== currentBest.sharedMatches) {
    return candidate.sharedMatches > currentBest.sharedMatches;
  }
  if (candidate.sharedSeasons !== currentBest.sharedSeasons) {
    return candidate.sharedSeasons > currentBest.sharedSeasons;
  }
  if (candidate.partnerIsCaptain !== currentBest.partnerIsCaptain) {
    return candidate.partnerIsCaptain;
  }
  if (candidate.partnerIsGK !== currentBest.partnerIsGK) {
    return candidate.partnerIsGK;
  }
  return (candidate.partnerName || "").localeCompare(currentBest.partnerName || "") < 0;
}

/**
 * Pick the strongest chemistry link available for `card` from `remainingHand`
 * for either a specific `statKey` or a bucket name ("attack" / "defence").
 */
export function getBestCardChemistry(card, remainingHand, statKeyOrBucket, statMeta, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const bucket = statMeta?.[statKeyOrBucket]?.bucket || statKeyOrBucket || "defence";

  let best = {
    tier: 0,
    pct: config.chemTierBoosts[0] || 0,
    partnerId: null,
    partnerPlayerId: null,
    partnerName: null,
    partnerIsGK: false,
    partnerIsCaptain: false,
    sharedMatches: 0,
    sharedSeasons: 0,
    sharedTeams: [],
    roleBonus: null,
    reason: "No active link in hand",
  };

  for (const partner of remainingHand || []) {
    if (!partner || partner.id === card.id || partner.playerId === card.playerId) {
      continue;
    }
    const candidate = evaluatePairLink(card, partner, bucket, chemistry, config);
    if (candidate.tier > 0 && (best.tier === 0 || isBetterLink(candidate, best))) {
      best = candidate;
    }
  }

  return best;
}

/**
 * Compute live Attack and Defence chemistry summaries for UI display.
 */
export function getCardChemistryOverview(card, remainingHand, statMeta, chemistry, rawConfig) {
  const attack = getBestCardChemistry(card, remainingHand, "attack", statMeta, chemistry, rawConfig);
  const defence = getBestCardChemistry(card, remainingHand, "defence", statMeta, chemistry, rawConfig);
  return {
    attack,
    defence,
    maxTier: Math.max(attack.tier, defence.tier),
  };
}

/**
 * Apply uniform percentage chemistry boost to a raw BUCS stat without mutating raw stats.
 */
export function computeBattleScore(rawValue, statKey, statMeta, chemPct, rawConfig) {
  if (rawValue === null || rawValue === undefined || Number.isNaN(rawValue)) {
    return { raw: null, chemPct, battleScore: null };
  }

  const config = mergeConfig(rawConfig);
  const direction = statMeta?.[statKey]?.direction || "higher";
  const isSigned = config.signedStats.includes(statKey);
  const isPctCapped = config.percentCappedStats.includes(statKey);

  let val;
  if (direction === "lower") {
    val = rawValue * (1 - chemPct);
  } else if (isSigned) {
    val = rawValue + Math.abs(rawValue) * chemPct;
  } else {
    val = rawValue * (1 + chemPct);
  }

  if (isPctCapped) {
    val = Math.min(100, val);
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
export function compareBattleScores(scoreA, scoreB, direction = "higher") {
  const aNull = scoreA === null || scoreA === undefined || Number.isNaN(scoreA);
  const bNull = scoreB === null || scoreB === undefined || Number.isNaN(scoreB);

  if (aNull && bNull) return "tie";
  if (aNull) return "B";
  if (bNull) return "A";
  if (scoreA === scoreB) return "tie";

  if (direction === "lower") {
    return scoreA < scoreB ? "A" : "B";
  }
  return scoreA > scoreB ? "A" : "B";
}

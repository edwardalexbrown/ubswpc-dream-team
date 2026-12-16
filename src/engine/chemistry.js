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

function buildLinkReason(
  tier,
  m,
  sCount,
  overlapSeasons,
  isGkBonus,
  isGkPerfect,
  isCaptainAura,
  isCaptainSquad,
  isChemDrill = false
) {
  const parts = [];
  if (isChemDrill) {
    parts.push("Chemistry Drill (Run Link)");
  }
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
    if (overlapSeasons.length === 0) {
      parts.push("Different era (0 overlapping seasons)");
    } else if (tier === 3) {
      parts.push(
        overlapSeasons.length === 1
          ? `Tier 3 Link (${m} matches in ${overlapSeasons[0]})`
          : `Tier 3 Link (${m} matches, ${sCount} seasons)`
      );
    } else if (tier === 2) {
      parts.push(
        overlapSeasons.length === 1
          ? `Tier 2 Link (${m} matches in ${overlapSeasons[0]})`
          : `Tier 2 Link (${m} matches, ${sCount} seasons)`
      );
    } else if (tier === 1) {
      parts.push(
        overlapSeasons.length === 1
          ? `Tier 1 Link (${m} matches in ${overlapSeasons[0]})`
          : `Tier 1 Link (${m} matches)`
      );
    } else {
      parts.push("No shared link");
    }
  } else if (m > 0 && !isGkPerfect) {
    parts.push(overlapSeasons.length === 1 ? `${m}m in ${overlapSeasons[0]}` : `${m}m/${sCount}s`);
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
    overlappingSeasons: [],
    roleBonus: null,
    reason: "No active link in hand",
  };

  if (!card || !partner || card.id === partner.id || card.playerId === partner.playerId) {
    return zeroResult;
  }

  const th = config.chemThresholds;
  const pair = getPairData(chemistry, card.playerId, partner.playerId);

  const cardSeasons = getActiveSeasons(card);
  const partnerSeasonSet = new Set(getActiveSeasons(partner));
  const overlapSeasons = cardSeasons.filter((s) => partnerSeasonSet.has(s));

  let m = 0;
  const sharedSeasonList = [];
  const sharedTeamsSet = new Set();

  if (overlapSeasons.length > 0 && pair) {
    if (pair.bySeason && typeof pair.bySeason === "object") {
      for (const sk of overlapSeasons) {
        const entry = pair.bySeason[sk];
        if (entry && entry.m > 0) {
          m += entry.m;
          sharedSeasonList.push(sk);
          for (const tk of entry.t || []) {
            sharedTeamsSet.add(tk);
          }
        }
      }
    } else {
      const pairSeasons = Array.isArray(pair.s)
        ? pair.s.filter((s) => overlapSeasons.includes(s))
        : [];
      if (pairSeasons.length > 0) {
        m = pair.m || 0;
        sharedSeasonList.push(...pairSeasons);
        for (const tk of pair.t || []) {
          sharedTeamsSet.add(tk);
        }
      }
    }
  }

  const sCount = sharedSeasonList.length;
  const tList = [...sharedTeamsSet].sort();

  let tier = 0;
  if (overlapSeasons.length > 0) {
    const isMultiSeasonScope = overlapSeasons.length >= 2;
    if (!isMultiSeasonScope) {
      if (m >= (th.sameSeasonTier3Matches ?? 8)) {
        tier = 3;
      } else if (m >= (th.sameSeasonTier2Matches ?? 4)) {
        tier = 2;
      } else if (m >= (th.sameSeasonTier1Matches ?? 1)) {
        tier = 1;
      }
    } else {
      const comboMatches = th.tier3ComboMatches ?? 10;
      const comboSeasons = th.tier3ComboSeasons ?? 2;
      if (m >= th.tier3Matches || sCount >= th.tier3Seasons || (m >= comboMatches && sCount >= comboSeasons)) {
        tier = 3;
      } else if (m >= th.tier2Matches || sCount >= th.tier2Seasons) {
        tier = 2;
      } else if (m >= th.tier1Matches) {
        tier = 1;
      }
    }
  }

  const roleTags = [];
  let isGkBonus = false;
  let isGkPerfect = false;
  let isCaptainAura = false;
  let isCaptainSquad = false;
  let isChemDrill = false;

  const pairKey = getPairKey(card.playerId, partner.playerId);
  const drillTier = config.runLinks?.[pairKey] || chemistry?.runLinks?.[pairKey] || 0;
  if (drillTier > 0) {
    tier = Math.max(tier, Math.min(3, drillTier));
    isChemDrill = true;
    roleTags.push("chemistry_drill");
  }

  if (overlapSeasons.length > 0 && bucket === "defence" && (card.isGK || partner.isGK)) {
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
    if (aura > 0) {
      tier = Math.min(3, tier + aura);
      isCaptainAura = true;
      roleTags.push("captain_aura");
    }

    const capSeasonEntry = pair?.bySeason?.[partner.season];
    const isSameSeasonSquadmate = capSeasonEntry
      ? overlapSeasons.includes(partner.season) &&
        capSeasonEntry.m >= 1 &&
        Array.isArray(capSeasonEntry.t) &&
        capSeasonEntry.t.includes(partner.team)
      : Boolean(
          pair &&
            overlapSeasons.includes(partner.season) &&
            Array.isArray(pair.s) &&
            pair.s.includes(partner.season) &&
            Array.isArray(pair.t) &&
            pair.t.includes(partner.team)
        );
    if (isSameSeasonSquadmate) {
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
    overlappingSeasons: overlapSeasons,
    roleBonus: roleTags.length > 0 ? roleTags.join("+") : null,
    reason: buildLinkReason(
      tier,
      m,
      sCount,
      overlapSeasons,
      isGkBonus,
      isGkPerfect,
      isCaptainAura,
      isCaptainSquad,
      isChemDrill
    ),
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
  if (cardA.playerId === cardB.playerId) {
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

  for (const id of slotIds) {
    const card = slots?.[id];
    if (card?.playerId) {
      if (seenPlayers.has(card.playerId)) {
        if (!duplicatePlayerIds.includes(card.playerId)) {
          duplicatePlayerIds.push(card.playerId);
        }
      } else {
        seenPlayers.add(card.playerId);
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
    const chem = id === "gk" && gkOutOfPosition ? 0 : Math.min(maxChem, rawPts);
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
    // Outfielders in GK are allowed (penalised via 0 chem + 0-share squad stats), so only duplicates invalidate.
    valid: duplicatePlayerIds.length === 0,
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

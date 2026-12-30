/**
 * Real historic Bristol match-sheet ladders, rotating Daily Challenge games, and Scouting Forecast math.
 * Pure JS with zero DOM or network dependencies.
 */

import { mergeConfig } from "./config.js";
import { normalizeSeed, nextRandom, shuffleArray, pickRandom } from "./rng.js";
import { evaluateHandChemistry, round2 } from "./chemistry.js";
import { indexCards } from "./match.js";

export const DAILY_POOL_SIZE = 14;

/**
 * Format a real BUCS/EUSA match fixture title (e.g. "24-25 Men's 1s vs Bath Open 1").
 */
export function formatMatchFixtureTitle(m) {
  if (!m) return "Historic Bristol Match";
  if (m.season === "EUSA 2023") {
    return `EUSA 2023 Squad vs ${m.opponent}`;
  }
  return `${m.season} ${m.teamLabel} vs ${m.opponent}`;
}

/**
 * Format a real match subtitle with scoreline, venue, competition, and sheet count.
 */
export function formatMatchFixtureSubtitle(m) {
  if (!m) return "";
  const parts = [`Bristol ${m.bristolScore}–${m.oppScore} ${m.opponent}`];
  parts.push(m.isHome ? "Home" : "Away");
  if (m.isCup) parts.push("Cup");
  if (m.comp) parts.push(m.comp);
  parts.push(`${(m.playerIds || []).length} on sheet`);
  return parts.join(" · ");
}

function getSurnameSortToken(name) {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  return parts.length > 0 ? parts[parts.length - 1].toLowerCase() : "";
}

/**
 * Sort a historic match-sheet squad with the goalkeeper first (pure GK preferred,
 * else hybrid GK), followed by captain(s), then the rest of the squad in alphabetical surname order.
 */
export function sortMatchSquadForBlackboard(squad) {
  if (!Array.isArray(squad)) return [];
  const hasPureGk = squad.some((e) => Boolean(e?.isPureGk));
  const rankOf = (e) => {
    const isLeadGk = hasPureGk ? Boolean(e?.isPureGk) : Boolean(e?.isGk);
    if (isLeadGk) return 0;
    if (e?.isCaptain) return 1;
    return 2;
  };
  return [...squad].sort((a, b) => {
    const ra = rankOf(a);
    const rb = rankOf(b);
    if (ra !== rb) return ra - rb;
    const surCmp = getSurnameSortToken(a?.name).localeCompare(getSurnameSortToken(b?.name));
    if (surCmp !== 0) return surCmp;
    return String(a?.name || "").localeCompare(String(b?.name || ""));
  });
}

/**
 * Format a single blackboard squad line, e.g. "Edward Brown (c) x2" or "Sacha Sebbagh (gk)".
 */
export function formatBlackboardSquadLine(entry, opts = {}) {
  if (!entry) return "";
  const name = String(entry.name || "").trim();
  const gk = opts.isLeadGk ? " (gk)" : "";
  const cap = entry.isCaptain ? " (c)" : "";
  const goals = Number(entry.goals) > 0 ? ` x${Number(entry.goals)}` : "";
  return `${name}${gk}${cap}${goals}`;
}

/**
 * Compute team aggregate stats, live hand chemistry average, and difficulty rating (0-100)
 * for pre-match Scouting Forecast and post-match squad comparison.
 */
export function computeSquadForecast(cardIds, cardsData, chemistryData, rawConfig) {
  const config = mergeConfig(rawConfig);
  const { cardsById, statMeta } = indexCards(cardsData);
  const squad = (cardIds || []).map((id) => cardsById.get(id)).filter(Boolean);
  if (squad.length === 0) {
    return {
      size: 0,
      avgGpg: 0,
      totalGpg: 0,
      avgWinRate: 0,
      avgConceded: 0,
      avgGoalDiff: 0,
      avgApps: 0,
      gkCount: 0,
      captainCount: 0,
      eliteCount: 0,
      chemAvgTier: 0,
      difficultyRating: 0,
      strengthTags: [],
    };
  }

  const avgOf = (key, fallback = 0) => {
    const vals = squad
      .map((c) => c.stats?.[key])
      .filter((v) => typeof v === "number" && Number.isFinite(v));
    if (vals.length === 0) return fallback;
    return vals.reduce((a, b) => a + b, 0) / vals.length;
  };

  const gpgVals = squad
    .map((c) => c.stats?.gpg)
    .filter((v) => typeof v === "number" && Number.isFinite(v));
  const totalGpg = gpgVals.reduce((a, b) => a + b, 0);
  const avgGpg = gpgVals.length > 0 ? totalGpg / gpgVals.length : 0;
  const avgWinRate = avgOf("winRate", 45);
  const avgConceded = avgOf("concededPerGame", 13);
  const avgGoalDiff = avgOf("goalDiffPerGame", 0);
  const avgApps = avgOf("appearances", 8);
  const gkCount = squad.filter((c) => c.isGK).length;
  const captainCount = squad.filter((c) => c.isCaptainCard).length;
  const eliteCount = squad.filter((c) =>
    ["Prime", "EUSA", "Talisman", "Immortal"].includes(c.tier)
  ).length;

  const squadEval = evaluateHandChemistry(squad, chemistryData, config);
  const chemAvgTier = squadEval.avgTier;

  // Deterministic 0..100 rating blending attack, win rate, defensive control, and chemistry
  const rawRating =
    avgGpg * 14 +
    avgWinRate * 0.42 +
    Math.max(0, 18 - avgConceded) * 2.1 +
    chemAvgTier * 4.5 +
    eliteCount * 2.2;
  const difficultyRating = Math.max(10, Math.min(99, Math.round(rawRating)));

  const strengthTags = [];
  if (avgGpg >= 1.8) strengthTags.push("High Scoring");
  if (avgWinRate >= 68) strengthTags.push("Winning Pedigree");
  if (avgConceded <= 10.5) strengthTags.push("Tight Defence");
  if (chemAvgTier >= 2.2) strengthTags.push("High Chemistry");
  if (gkCount >= 1) strengthTags.push(`${gkCount} GK`);
  if (captainCount >= 1) strengthTags.push(`${captainCount} Talisman`);
  if (strengthTags.length === 0) strengthTags.push("Balanced Squad");

  return {
    size: squad.length,
    avgGpg: round2(avgGpg),
    totalGpg: round2(totalGpg),
    avgWinRate: round2(avgWinRate),
    avgConceded: round2(avgConceded),
    avgGoalDiff: round2(avgGoalDiff),
    avgApps: round2(avgApps),
    gkCount,
    captainCount,
    eliteCount,
    chemAvgTier: round2(chemAvgTier),
    difficultyRating,
    strengthTags,
  };
}

/**
 * Compare player vs opponent Scouting Forecasts for pre-match & post-match summaries.
 */
export function compareSquadForecasts(playerForecast, oppForecast) {
  return {
    player: playerForecast,
    opponent: oppForecast,
    deltas: {
      difficultyRating: round2((playerForecast?.difficultyRating || 0) - (oppForecast?.difficultyRating || 0)),
      avgGpg: round2((playerForecast?.avgGpg || 0) - (oppForecast?.avgGpg || 0)),
      avgWinRate: round2((playerForecast?.avgWinRate || 0) - (oppForecast?.avgWinRate || 0)),
      avgConceded: round2((playerForecast?.avgConceded || 0) - (oppForecast?.avgConceded || 0)),
      chemAvgTier: round2((playerForecast?.chemAvgTier || 0) - (oppForecast?.chemAvgTier || 0)),
    },
  };
}

function indexCardsByPlayer(cards) {
  const byPlayer = new Map();
  for (const c of cards || []) {
    if (!byPlayer.has(c.playerId)) byPlayer.set(c.playerId, []);
    byPlayer.get(c.playerId).push(c);
  }
  return byPlayer;
}

export function selectEditionForMatch(playerCards, matchSeason, preferredTiers) {
  for (const tier of preferredTiers) {
    if (tier === "Career") {
      const career = playerCards.find((c) => c.tier === "Career");
      if (career) return career;
      continue;
    }
    const eraMatch = playerCards.find(
      (c) =>
        c.tier === tier &&
        (c.season === matchSeason || (Array.isArray(c.seasons) && c.seasons.includes(matchSeason)))
    );
    if (eraMatch) return eraMatch;
  }
  return playerCards.find((c) => c.tier === "Career") || playerCards[0];
}

/**
 * Pick `deckSize` random unique players from an exact historic match sheet,
 * resolving card editions according to `preferredTiers`.
 * When `requireGk` is true, places 1 GK (preferring Pure GK, else Hybrid GK) in slot 0.
 */
export function pickCardsFromMatchSheet({
  match,
  deckSize,
  preferredTiers = ["Career"],
  cardsData,
  rngState,
  requireGk = false,
}) {
  const { cards } = indexCards(cardsData);
  const byPlayer = indexCardsByPlayer(cards);
  const eligiblePids = (match?.playerIds || []).filter((pid) => byPlayer.has(pid));
  let state = normalizeSeed(rngState);
  let chosenPids;

  if (requireGk) {
    const isPureGkPid = (pid) =>
      byPlayer.get(pid).some((c) => c.isGK && !c.isHybridGK);
    const isHybridGkPid = (pid) =>
      byPlayer.get(pid).some((c) => c.isHybridGK);

    const pureGks = eligiblePids.filter(isPureGkPid);
    const hybridGks = eligiblePids.filter((pid) => !isPureGkPid(pid) && isHybridGkPid(pid));
    const gkPool = pureGks.length > 0 ? pureGks : hybridGks;

    if (gkPool.length > 0) {
      const gkPick = pickRandom(gkPool, state);
      state = gkPick.rngState;
      const gkPid = gkPick.item;
      const nonPureRest = eligiblePids.filter((pid) => pid !== gkPid && !isPureGkPid(pid));
      const pureRest = eligiblePids.filter((pid) => pid !== gkPid && isPureGkPid(pid));
      const shufOut = shuffleArray(nonPureRest, state);
      const shufPure = shuffleArray(pureRest, shufOut.rngState);
      state = shufPure.rngState;
      const outfieldPids = [...shufOut.items, ...shufPure.items].slice(0, deckSize - 1);
      chosenPids = [gkPid, ...outfieldPids];
    } else {
      const shuffled = shuffleArray(eligiblePids, state);
      state = shuffled.rngState;
      chosenPids = shuffled.items.slice(0, deckSize);
    }
  } else {
    const shuffled = shuffleArray(eligiblePids, state);
    state = shuffled.rngState;
    chosenPids = shuffled.items.slice(0, deckSize);
  }

  const deckIds = chosenPids.map((pid) => {
    const pCards = byPlayer.get(pid);
    return selectEditionForMatch(pCards, match.season, preferredTiers).id;
  });

  return {
    deckIds,
    rngState: state,
  };
}

function solveCrossEraStages(buckets, requireMixedBalance) {
  const picked = new Array(6).fill(null);
  const usedSeasons = new Set();

  function backtrack(stageIdx, openCount, femCount) {
    if (stageIdx === 6) {
      if (requireMixedBalance && (openCount < 2 || femCount < 2)) return false;
      return true;
    }
    const remainingAfter = 5 - stageIdx;
    const bucket = buckets[stageIdx];
    for (const m of bucket) {
      if (usedSeasons.has(m.season)) continue;
      const nextOpen = openCount + (m.gender === "Open" ? 1 : 0);
      const nextFem = femCount + (m.gender === "Female" ? 1 : 0);
      if (requireMixedBalance) {
        if (nextOpen + remainingAfter < 2) continue;
        if (nextFem + remainingAfter < 2) continue;
      }
      usedSeasons.add(m.season);
      picked[stageIdx] = m;
      if (backtrack(stageIdx + 1, nextOpen, nextFem)) return true;
      usedSeasons.delete(m.season);
    }
    return false;
  }

  return backtrack(0, 0, 0) ? picked : null;
}

/**
 * Build a dynamic 6-match cross-era Bristol ladder (5-card or 7-card)
 * drawn from specific real historic match sheets across 6 distinct seasons.
 */
export function buildHistoricLadder({
  pool = "Mixed",
  deckSize = 7,
  cardsData,
  chemistryData,
  seed = 2026,
  config: rawConfig,
  requireGk = false,
}) {
  const config = mergeConfig(rawConfig);
  const allMatches = cardsData?.campaignMatches || [];
  const gkPidSet = requireGk
    ? new Set((cardsData?.cards || []).filter((c) => c.isGK).map((c) => c.playerId))
    : null;

  const eligible = allMatches
    .filter((m) => {
      if (pool !== "Mixed" && m.gender !== pool) return false;
      if ((m.playerIds || []).length < deckSize) return false;
      if (gkPidSet && !(m.playerIds || []).some((pid) => gkPidSet.has(pid))) return false;
      return true;
    })
    .sort((a, b) => a.careerPower - b.careerPower || a.id.localeCompare(b.id));

  if (eligible.length < 6) {
    throw new Error(`Not enough real historic matches in ${pool} pool (${eligible.length}) for a 6-match ladder`);
  }

  let rng = normalizeSeed(seed);
  const n = eligible.length;
  const buckets = [];
  for (let i = 0; i < 6; i += 1) {
    const lo = Math.floor((i * n) / 6);
    const hi = Math.floor(((i + 1) * n) / 6);
    const slice = eligible.slice(lo, Math.max(lo + 1, hi));
    const shuf = shuffleArray(slice, rng);
    rng = shuf.rngState;
    buckets.push(shuf.items);
  }

  let selectedMatches =
    pool === "Mixed" ? solveCrossEraStages(buckets, true) : solveCrossEraStages(buckets, false);
  if (!selectedMatches && pool === "Mixed") {
    selectedMatches = solveCrossEraStages(buckets, false);
  }
  if (!selectedMatches) {
    // Fallback over whole pool if quantile slices somehow prevented 6 distinct seasons
    const allShuffled = shuffleArray(eligible, rng);
    rng = allShuffled.rngState;
    const seenS = new Set();
    const fallback = [];
    for (const m of allShuffled.items) {
      if (seenS.has(m.season)) continue;
      seenS.add(m.season);
      fallback.push(m);
      if (fallback.length === 6) break;
    }
    fallback.sort((a, b) => a.careerPower - b.careerPower || a.id.localeCompare(b.id));
    selectedMatches = fallback;
  }

  const fixtures = [];
  for (let s = 0; s < selectedMatches.length; s += 1) {
    const m = selectedMatches[s];
    const aiDifficulty =
      s <= 1 ? "campaign_easy" : s <= 3 ? "campaign_medium" : "campaign_hard";
    const preferredTiers =
      s <= 1
        ? ["Career"]
        : s <= 3
          ? ["Prime", "Career"]
          : ["EUSA", "Talisman", "Prime", "Career"];

    const picked = pickCardsFromMatchSheet({
      match: m,
      deckSize,
      preferredTiers,
      cardsData,
      rngState: rng,
      requireGk,
    });
    rng = picked.rngState;

    const forecast = computeSquadForecast(picked.deckIds, cardsData, chemistryData, config);
    fixtures.push({
      matchNumber: s + 1,
      stageNumber: s + 1,
      id: m.id,
      matchId: m.id,
      name: formatMatchFixtureTitle(m),
      subtitle: formatMatchFixtureSubtitle(m),
      season: m.season,
      team: m.team,
      teamLabel: m.teamLabel,
      matchGender: m.gender,
      opponent: m.opponent,
      oppClub: m.oppClub,
      bristolScore: m.bristolScore,
      oppScore: m.oppScore,
      isHome: m.isHome,
      isCup: m.isCup,
      date: m.date,
      comp: m.comp,
      sheetSize: m.playerIds.length,
      careerPower: m.careerPower,
      pool,
      deckSize,
      aiDifficulty,
      preferredTiers,
      deckIds: picked.deckIds,
      rosterPlayerIds: [...(m.playerIds || [])],
      hasScorers: Boolean(m.hasScorers),
      squad: sortMatchSquadForBlackboard(m.squad || []),
      forecast,
    });
  }

  return fixtures;
}

function selectIconicMatchesForGender(matches, count) {
  // Deterministic selection maximizing distinct seasons + clubs, favouring iconic high-power & cup/EUSA matches
  const ranked = [...matches].sort((a, b) => {
    const score = (m) => {
      let val = m.careerPower;
      if (m.season === "EUSA 2023") val += 18;
      if (m.isCup) val += 5;
      if (m.bristolScore >= m.oppScore) val += 6;
      if (["Bath", "Cardiff", "Oxford", "Exeter", "Cambridge", "Edinburgh", "Birmingham"].includes(m.oppClub)) {
        val += 4;
      }
      return val;
    };
    return score(b) - score(a) || a.id.localeCompare(b.id);
  });

  const picked = [];
  const usedIds = new Set();
  const usedSeasons = new Set();
  const usedClubs = new Set();

  // Pass 1: unique season + unique opponent club
  for (const m of ranked) {
    if (picked.length >= count) break;
    if (usedSeasons.has(m.season) || usedClubs.has(m.oppClub)) continue;
    picked.push(m);
    usedIds.add(m.id);
    usedSeasons.add(m.season);
    usedClubs.add(m.oppClub);
  }

  // Pass 2: unique season
  for (const m of ranked) {
    if (picked.length >= count) break;
    if (usedIds.has(m.id) || usedSeasons.has(m.season)) continue;
    picked.push(m);
    usedIds.add(m.id);
    usedSeasons.add(m.season);
    usedClubs.add(m.oppClub);
  }

  // Pass 3: unique opponent club (if count > distinct seasons, e.g. 7 > 6)
  for (const m of ranked) {
    if (picked.length >= count) break;
    if (usedIds.has(m.id) || usedClubs.has(m.oppClub)) continue;
    picked.push(m);
    usedIds.add(m.id);
    usedClubs.add(m.oppClub);
  }

  // Pass 4: any remaining top match
  for (const m of ranked) {
    if (picked.length >= count) break;
    if (usedIds.has(m.id)) continue;
    picked.push(m);
    usedIds.add(m.id);
  }

  return picked;
}

/**
 * Return the rotating 14-match iconic real-game pool for Campaign C (7 Open + 7 Female, interleaved).
 */
export function getDailyMatchPool(cardsData) {
  const all = (cardsData?.campaignMatches || []).filter((m) => (m.playerIds || []).length >= 7);
  const openPicked = selectIconicMatchesForGender(
    all.filter((m) => m.gender === "Open"),
    7
  );
  const femalePicked = selectIconicMatchesForGender(
    all.filter((m) => m.gender === "Female"),
    7
  );

  const interleaved = [];
  const maxLen = Math.max(openPicked.length, femalePicked.length);
  for (let i = 0; i < maxLen; i += 1) {
    if (i < openPicked.length) interleaved.push(openPicked[i]);
    if (i < femalePicked.length) interleaved.push(femalePicked[i]);
  }
  return interleaved;
}

/**
 * Format a Date or string into canonical YYYY-MM-DD dayKey.
 */
export function formatDayKey(dateOrKey = new Date()) {
  if (typeof dateOrKey === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateOrKey)) {
    return dateOrKey;
  }
  const d = dateOrKey instanceof Date ? dateOrKey : new Date(dateOrKey);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Shift a YYYY-MM-DD dayKey by `deltaDays`.
 */
export function shiftDayKey(dayKey, deltaDays = 1) {
  const clean = formatDayKey(dayKey);
  const [y, m, d] = clean.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d + deltaDays);
  return formatDayKey(new Date(ms));
}

/**
 * Convert a YYYY-MM-DD dayKey into an integer day index for deterministic rotation.
 */
export function dayKeyToIndex(dayKey) {
  const clean = formatDayKey(dayKey);
  const [y, m, d] = clean.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

/**
 * Build today's featured Daily Challenge match + Scouting Forecast deterministically from `dayKey`.
 */
export function getDailyFeaturedSquad(dayKey, cardsData, chemistryData, rawConfig) {
  const config = mergeConfig(rawConfig);
  const cleanDay = formatDayKey(dayKey);
  const pool = getDailyMatchPool(cardsData);
  if (pool.length === 0) {
    throw new Error("No campaignMatches available in cardsData for Daily Challenge");
  }

  const dayIdx = dayKeyToIndex(cleanDay);
  const rotationIndex = ((dayIdx % pool.length) + pool.length) % pool.length;
  const match = pool[rotationIndex];
  const deckSize = config.campaign.campaignCDeckSize;
  const seed = normalizeSeed(`daily|${cleanDay}|${match.id}`);

  const picked = pickCardsFromMatchSheet({
    match,
    deckSize,
    preferredTiers: ["EUSA", "Talisman", "Prime", "Career"],
    cardsData,
    rngState: seed,
  });

  const aiDifficulty = match.careerPower >= 65 ? "campaign_hard" : "campaign_medium";

  return {
    dayKey: cleanDay,
    rotationIndex,
    totalThemedSquads: pool.length,
    id: match.id,
    matchId: match.id,
    name: formatMatchFixtureTitle(match),
    theme: formatMatchFixtureSubtitle(match),
    subtitle: formatMatchFixtureSubtitle(match),
    season: match.season,
    team: match.team,
    teamLabel: match.teamLabel,
    opponent: match.opponent,
    oppClub: match.oppClub,
    bristolScore: match.bristolScore,
    oppScore: match.oppScore,
    isHome: match.isHome,
    isCup: match.isCup,
    date: match.date,
    comp: match.comp,
    sheetSize: match.playerIds.length,
    pool: match.gender,
    matchGender: match.gender,
    deckSize,
    aiDifficulty,
    deckIds: picked.deckIds,
    hasScorers: Boolean(match.hasScorers),
    squad: sortMatchSquadForBlackboard(match.squad || []),
    seed,
    forecast: computeSquadForecast(picked.deckIds, cardsData, chemistryData, config),
  };
}

/**
 * Build a { [playerId]: "1s" | "2s" } map from campaignMatches appearances.
 * Falls back to "2s" for any player with more 2nd/w2nd games, else "1s".
 */
export function buildPlayerTeamTierMap(cardsData) {
  const counts = {};
  for (const m of cardsData?.campaignMatches || []) {
    const isFirst = m.team === "1st" || m.team === "w1st";
    for (const pid of m.playerIds || []) {
      if (!counts[pid]) counts[pid] = { first: 0, second: 0 };
      if (isFirst) counts[pid].first += 1;
      else counts[pid].second += 1;
    }
  }
  const map = {};
  for (const c of cardsData?.cards || []) {
    if (map[c.playerId]) continue;
    const rec = counts[c.playerId];
    if (!rec) {
      map[c.playerId] = c.team === "1st" || c.team === "w1st" ? "1s" : "2s";
    } else {
      map[c.playerId] = rec.first >= rec.second ? "1s" : "2s";
    }
  }
  return map;
}

/**
 * Draw `count` unique-player cards from `pool` excluding `excludePlayerIds`.
 * Optionally weights "1s" vs "2s" players when `firstTeamWeight` (0..1) and `playerTeamMap` are provided.
 */
export function drawRandomPoolCards({
  cards,
  pool = "Mixed",
  count = 1,
  excludePlayerIds = [],
  rarity = null,
  rngState,
  firstTeamWeight = null,
  playerTeamMap = null,
}) {
  if (count <= 0) {
    return {
      cardIds: [],
      playerIds: [],
      availablePlayerCount: 0,
      rngState: normalizeSeed(rngState),
    };
  }

  const excluded = new Set(excludePlayerIds || []);
  const matching = cards.filter((c) => {
    if (pool !== "Mixed" && c.gender !== pool) return false;
    if (excluded.has(c.playerId)) return false;
    if (rarity && c.tier !== rarity) return false;
    return true;
  });

  const byPlayer = new Map();
  for (const c of matching) {
    if (!byPlayer.has(c.playerId)) byPlayer.set(c.playerId, []);
    byPlayer.get(c.playerId).push(c);
  }

  let state = normalizeSeed(rngState);
  const pickedIds = [];
  const pickedPlayerIds = [];

  if (typeof firstTeamWeight === "number" && Number.isFinite(firstTeamWeight) && playerTeamMap) {
    const firstPids = [];
    const secondPids = [];
    for (const pid of byPlayer.keys()) {
      if (playerTeamMap[pid] === "1s") firstPids.push(pid);
      else secondPids.push(pid);
    }
    const shuf1 = shuffleArray(firstPids, state);
    const shuf2 = shuffleArray(secondPids, shuf1.rngState);
    state = shuf2.rngState;
    let i1 = 0;
    let i2 = 0;

    while (pickedIds.length < count && (i1 < shuf1.items.length || i2 < shuf2.items.length)) {
      const r = nextRandom(state);
      state = r.rngState;
      const wantFirst = r.value < firstTeamWeight;
      let chosenPid = null;
      if ((wantFirst && i1 < shuf1.items.length) || i2 >= shuf2.items.length) {
        chosenPid = shuf1.items[i1++];
      } else {
        chosenPid = shuf2.items[i2++];
      }
      const res = pickRandom(byPlayer.get(chosenPid), state);
      state = res.rngState;
      pickedIds.push(res.item.id);
      pickedPlayerIds.push(chosenPid);
    }
  } else {
    const shuffledPlayers = shuffleArray([...byPlayer.keys()], state);
    state = shuffledPlayers.rngState;

    for (const pid of shuffledPlayers.items) {
      if (pickedIds.length >= count) break;
      const res = pickRandom(byPlayer.get(pid), state);
      state = res.rngState;
      pickedIds.push(res.item.id);
      pickedPlayerIds.push(pid);
    }
  }

  return {
    cardIds: pickedIds,
    playerIds: pickedPlayerIds,
    availablePlayerCount: byPlayer.size,
    rngState: state,
  };
}

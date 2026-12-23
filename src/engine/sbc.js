/**
 * Pure-JS Squad Building Challenges (SBC) catalog, validator, completion, and auto-fill helpers.
 * Covers all 7 Stage 4 categories:
 * 1) Standard Bin (repeatable)
 * 2) Dedicated Key SBCs (anti-loop enforced: inputCount > reward.keys)
 * 3) Two 3-year Era Challenges (Early 21/22–23/24 no-GPG rule, Modern 24/25–26/27 full stats)
 * 4) Daily Single-Shot SBC (1/day lock)
 * 5) Mixed-Only GK & Captain SBCs
 * 6) SBC-Only Prime Upgrade SBCs (exact Career card + 4 era/club fodder -> Prime card)
 * 7) EUSA 2023 Top-Tier SBC
 * Zero DOM or network dependencies.
 */

import { indexCards } from "./match.js";
import { normalizeSeed, nextInt } from "./rng.js";
import { formatDayKey } from "./campaignData.js";
import {
  EARLY_ERA_SEASONS,
  MODERN_ERA_SEASONS,
  PACK_CATALOG,
} from "./economyConfig.js";
import {
  addCardsToInventory,
  addUnopenedPack,
  filterEconomyPool,
  grantKeys,
  removeCardsFromInventory,
} from "./economy.js";

const EARLY_ERA_SET = new Set(EARLY_ERA_SEASONS);
const MODERN_ERA_SET = new Set(MODERN_ERA_SEASONS);

function getCardSeasons(card) {
  if (Array.isArray(card?.seasons) && card.seasons.length > 0) {
    return card.seasons;
  }
  return card?.season ? [card.season] : [];
}

function getCardApps(card) {
  return Number(card?.stats?.appearances ?? card?.apps ?? 0) || 0;
}

function getCardGpg(card) {
  const v = card?.stats?.gpg;
  return v !== null && v !== undefined && !Number.isNaN(Number(v)) ? Number(v) : 0;
}

function getCardWinRate(card) {
  const v = card?.stats?.winRate;
  return v !== null && v !== undefined && !Number.isNaN(Number(v)) ? Number(v) : 0;
}

function buildPlayerFirstTeamSet(cardsData) {
  const set = new Set();
  for (const c of cardsData?.cards || []) {
    if (Array.isArray(c.teams) && c.teams.some((t) => t === "1st" || t === "w1st")) {
      set.add(c.playerId);
    } else if (c.team === "1st" || c.team === "w1st" || c.team === "1st/2nd" || c.team === "w1st/w2nd") {
      set.add(c.playerId);
    }
  }
  if (Array.isArray(cardsData?.binderRosters)) {
    for (const r of cardsData.binderRosters) {
      if (r.team !== "1st" && r.team !== "w1st") continue;
      for (const p of r.players || []) {
        const pid = typeof p === "string" ? p : p?.playerId;
        if (pid) set.add(pid);
      }
      for (const s of r.slots || []) {
        if (s?.playerId) set.add(s.playerId);
      }
    }
  }
  return set;
}

function hasFirstTeamExp(card, firstTeamSet) {
  return firstTeamSet.has(card.playerId);
}

function hasAnySeasonInSet(card, seasonSet) {
  return getCardSeasons(card).some((s) => seasonSet.has(s));
}

function getPrimeEraSet(primeCard) {
  const isModern = hasAnySeasonInSet(primeCard, MODERN_ERA_SET);
  return {
    eraLabel: isModern ? "Modern Era (24/25–26/27)" : "Early Era (21/22–23/24)",
    seasonSet: isModern ? MODERN_ERA_SET : EARLY_ERA_SET,
  };
}

/**
 * Verify Dedicated Key SBC anti-loop rule:
 * Cheapest Key purchase is 1 Key = 1 card (Player Pick 1/3), so input card count must strictly exceed Keys awarded.
 */
export function verifyKeySbcAntiLoop(sbc) {
  if (!sbc?.reward || sbc.reward.kind !== "keys") {
    return { ok: true, inputCount: sbc?.requiredCount || 0, maxOutputCards: 0 };
  }
  const inputCount = Number(sbc.requiredCount || 0);
  const maxOutputCards = Number(sbc.reward.keys || 0);
  return {
    ok: inputCount > maxOutputCards,
    inputCount,
    maxOutputCards,
  };
}

function buildDailySbc(dayKey) {
  const cleanDay = formatDayKey(dayKey);
  const templates = [
    {
      title: "Daily: 1s Squad Stalwarts",
      description: "Submit 3 players with at least 2 from 1st-team squads (min 5 apps each).",
      requiredCount: 3,
      reward: { kind: "pack", packId: "daily_targeted_pack", count: 1, label: "1x Daily Bonus Pack" },
      rules: { minFirstTeam: 2, minAppsEach: 5 },
    },
    {
      title: "Daily: Goal Machine Trio",
      description: "Submit 3 players including at least 1 with 1.50+ GPG.",
      requiredCount: 3,
      reward: { kind: "pack", packId: "daily_targeted_pack", count: 1, label: "1x Daily Bonus Pack" },
      rules: { minPlayersWithGpg: { count: 1, minGpg: 1.5 } },
    },
    {
      title: "Daily: Key Converter",
      description: "Submit 4 players with average Win Rate ≥ 45% for +1 Key (4 > 1 anti-loop).",
      requiredCount: 4,
      reward: { kind: "keys", keys: 1, label: "+1 Key" },
      rules: { minAvgWinRate: 45 },
    },
    {
      title: "Daily: Club Veterans",
      description: "Submit 3 players totalling at least 35 appearances.",
      requiredCount: 3,
      reward: { kind: "pack", packId: "daily_targeted_pack", count: 1, label: "1x Daily Bonus Pack" },
      rules: { minTotalApps: 35 },
    },
  ];
  const idx = nextInt(normalizeSeed(`daily-sbc|${cleanDay}`), templates.length).value;
  const tpl = templates[idx];
  return {
    id: `sbc_daily|${cleanDay}`,
    category: "daily",
    categoryLabel: "Daily SBC",
    title: tpl.title,
    description: tpl.description,
    repeatable: false,
    dayKey: cleanDay,
    lockedPool: null,
    requiredCount: tpl.requiredCount,
    reward: tpl.reward,
    rules: tpl.rules,
  };
}

/**
 * Build SBC-only Prime Upgrade challenges (1 per Prime card in the selected pool).
 */
export function getPrimeUpgradeSbcs(cardsData, pool = "Mixed") {
  const primeCards = filterEconomyPool(
    (cardsData?.cards || []).filter((c) => c.tier === "Prime"),
    pool
  ).sort((a, b) => a.name.localeCompare(b.name));

  return primeCards.map((prime) => {
    const careerId = `career|${prime.playerId}`;
    const { eraLabel, seasonSet } = getPrimeEraSet(prime);
    return {
      id: `sbc_prime|${prime.id}`,
      category: "prime_upgrade",
      categoryLabel: "Prime Upgrade (SBC-Only)",
      title: `Prime Upgrade: ${prime.name}`,
      description: `Submit ${prime.name}'s Career card + 4 fodder cards (min 5 apps each; at least 2 from ${eraLabel}).`,
      repeatable: false,
      lockedPool: null,
      requiredCount: 5,
      targetPrimeCardId: prime.id,
      targetPrimeCard: prime,
      reward: {
        kind: "card",
        cardId: prime.id,
        label: `${prime.name} (Prime)`,
      },
      rules: {
        exactRequiredCardIds: [careerId],
        fodderMinAppsEach: 5,
        fodderMinInEra: {
          count: 2,
          seasons: [...seasonSet],
          label: eraLabel,
        },
      },
    };
  });
}

/**
 * Return the full Stage 4 SBC catalog (core SBCs + Daily SBC + Prime Upgrades).
 */
export function getSbcCatalog(cardsData, dayKey, pool = "Mixed") {
  const core = [
    {
      id: "sbc_standard_bin",
      category: "standard_bin",
      categoryLabel: "Standard Bin",
      title: "Standard Bin",
      description: "Submit any 3 players (duplicates or non-duplicates) for 1 Regular Single Pack.",
      repeatable: true,
      lockedPool: null,
      requiredCount: 3,
      reward: { kind: "pack", packId: "regular_single", count: 1, label: "1x Regular Single Pack" },
      rules: {},
    },
    {
      id: "sbc_key_basic",
      category: "key_sbc",
      categoryLabel: "Key SBC",
      title: "Key Exchange (Basic)",
      description: "Submit 4 players (min 5 apps each) for +1 Key. Anti-loop: 4 cards in > 1 card out.",
      repeatable: true,
      lockedPool: null,
      requiredCount: 4,
      reward: { kind: "keys", keys: 1, label: "+1 Key" },
      rules: { minAppsEach: 5 },
    },
    {
      id: "sbc_key_hard",
      category: "key_sbc",
      categoryLabel: "Key SBC",
      title: "Key Exchange (Elite)",
      description: "Submit 6 players (3+ 1s experience, avg Win Rate ≥ 50%) for +2 Keys. Anti-loop: 6 > 2.",
      repeatable: false,
      lockedPool: null,
      requiredCount: 6,
      reward: { kind: "keys", keys: 2, label: "+2 Keys" },
      rules: { minFirstTeam: 3, minAvgWinRate: 50 },
    },
    {
      id: "sbc_era_early",
      category: "era",
      categoryLabel: "Era Challenge",
      title: "Early Era (2021/22–2023/24)",
      description: "Submit 5 Early Era players (min 5 apps each, 45+ total apps, avg Win Rate ≥ 45%). No GPG required.",
      repeatable: false,
      lockedPool: null,
      requiredCount: 5,
      reward: { kind: "pack", packId: "era_early_pack", count: 1, label: "1x Early Era Pack (SBC-Exclusive)" },
      rules: {
        allInEra: { seasons: [...EARLY_ERA_SEASONS], label: "Early Era (21/22–23/24)" },
        minAppsEach: 5,
        minTotalApps: 45,
        minAvgWinRate: 45,
      },
    },
    {
      id: "sbc_era_modern",
      category: "era",
      categoryLabel: "Era Challenge",
      title: "Modern Era (2024/25–2026/27)",
      description: "Submit 5 Modern Era players (1+ with ≥1.50 GPG, avg GPG ≥ 0.70, 35+ total apps).",
      repeatable: false,
      lockedPool: null,
      requiredCount: 5,
      reward: { kind: "pack", packId: "era_modern_pack", count: 1, label: "1x Modern Era Pack (SBC-Exclusive)" },
      rules: {
        allInEra: { seasons: [...MODERN_ERA_SEASONS], label: "Modern Era (24/25–26/27)" },
        minPlayersWithGpg: { count: 1, minGpg: 1.5 },
        minAvgGpg: 0.7,
        minTotalApps: 35,
      },
    },
    buildDailySbc(dayKey),
    {
      id: "sbc_mixed_gk",
      category: "mixed_special",
      categoryLabel: "Mixed GK / Captain",
      title: "Goalkeeper Union (Mixed Only)",
      description: "Submit 4 players (Mixed pool, 1+ Goalkeeper, 35+ total apps) for a Mixed Goalkeeper Pack.",
      repeatable: false,
      lockedPool: "Mixed",
      requiredCount: 4,
      reward: { kind: "pack", packId: "gk_pack", count: 1, label: "1x Goalkeeper Pack (Mixed)" },
      rules: { minGk: 1, minTotalApps: 35 },
    },
    {
      id: "sbc_mixed_captain",
      category: "mixed_special",
      categoryLabel: "Mixed GK / Captain",
      title: "Club Captains (Mixed Only)",
      description: "Submit 5 players (Mixed pool, 3+ 1s experience, avg Win Rate ≥ 55%, 55+ total apps) for a Mixed Captains Pack.",
      repeatable: false,
      lockedPool: "Mixed",
      requiredCount: 5,
      reward: { kind: "pack", packId: "captains_pack", count: 1, label: "1x Captains Pack (Mixed)" },
      rules: { minFirstTeam: 3, minAvgWinRate: 55, minTotalApps: 55 },
    },
    {
      id: "sbc_eusa_2023",
      category: "eusa",
      categoryLabel: "EUSA Elite",
      title: "EUSA 2023 Elite (Mixed Only)",
      description: "Submit 6 players (4+ 1s experience, 2+ with ≥1.50 GPG, avg Win Rate ≥ 55%, 80+ total apps).",
      repeatable: false,
      lockedPool: "Mixed",
      requiredCount: 6,
      reward: { kind: "pack", packId: "eusa_pack", count: 1, label: "1x EUSA 2023 Pack (SBC-Exclusive)" },
      rules: {
        minFirstTeam: 4,
        minPlayersWithGpg: { count: 2, minGpg: 1.5 },
        minAvgWinRate: 55,
        minTotalApps: 80,
      },
    },
  ];

  const primeUpgrades = getPrimeUpgradeSbcs(cardsData, pool);
  return [...core, ...primeUpgrades];
}

/**
 * Validate a candidate SBC submission against lock state, ownership counts (supporting duplicates), and all rules.
 */
export function validateSbcSubmission({ sbc, submittedCardIds = [], economyState, cardsData }) {
  if (!sbc) {
    return { ok: false, locked: false, checks: [], errors: ["Unknown SBC"] };
  }

  const locked = !sbc.repeatable && Boolean(economyState?.completedSbcs?.[sbc.id]);
  const { cardsById } = indexCards(cardsData);
  const firstTeamSet = buildPlayerFirstTeamSet(cardsData);
  const rules = sbc.rules || {};
  const checks = [];
  const errors = [];

  if (locked) {
    errors.push("This SBC is already completed and locked.");
  }

  // Exact count
  const countOk = submittedCardIds.length === sbc.requiredCount;
  checks.push({
    id: "count",
    label: `Exactly ${sbc.requiredCount} cards`,
    pass: countOk,
    detail: `${submittedCardIds.length} / ${sbc.requiredCount}`,
  });

  // Ownership (allowing duplicates up to owned count)
  const usedCounts = {};
  let missingOwnership = 0;
  const resolvedCards = [];
  for (const id of submittedCardIds) {
    usedCounts[id] = (usedCounts[id] || 0) + 1;
    const have = economyState?.ownedCounts?.[id] || 0;
    if (usedCounts[id] > have) missingOwnership += 1;
    const card = cardsById.get(id);
    if (card) resolvedCards.push(card);
    else missingOwnership += 1;
  }
  const ownOk = missingOwnership === 0 && resolvedCards.length === submittedCardIds.length;
  checks.push({
    id: "ownership",
    label: "All submitted copies owned",
    pass: ownOk,
    detail: ownOk ? "OK" : `${missingOwnership} unowned/missing`,
  });

  // Anti-loop check for Key SBCs
  if (sbc.reward?.kind === "keys") {
    const anti = verifyKeySbcAntiLoop(sbc);
    checks.push({
      id: "anti_loop",
      label: "Key SBC anti-loop (in > out)",
      pass: anti.ok,
      detail: `${anti.inputCount} in > ${anti.maxOutputCards} Key${anti.maxOutputCards === 1 ? "" : "s"} out`,
    });
  }

  // Exact required card IDs (e.g. Prime Upgrade target Career card)
  const requiredExact = Array.isArray(rules.exactRequiredCardIds) ? rules.exactRequiredCardIds : [];
  let fodderCards = resolvedCards;
  if (requiredExact.length > 0) {
    const remainingIds = [...submittedCardIds];
    const missingExact = [];
    for (const reqId of requiredExact) {
      const idx = remainingIds.indexOf(reqId);
      if (idx >= 0) remainingIds.splice(idx, 1);
      else missingExact.push(cardsById.get(reqId)?.name || reqId);
    }
    const exactOk = missingExact.length === 0;
    checks.push({
      id: "exact_cards",
      label: "Required base Career card included",
      pass: exactOk,
      detail: exactOk ? "Included" : `Missing: ${missingExact.join(", ")}`,
    });
    // Separate fodder cards for fodder-specific rules
    const reqUsed = {};
    for (const r of requiredExact) reqUsed[r] = (reqUsed[r] || 0) + 1;
    fodderCards = [];
    for (const c of resolvedCards) {
      if ((reqUsed[c.id] || 0) > 0) {
        reqUsed[c.id] -= 1;
      } else {
        fodderCards.push(c);
      }
    }
  }

  if (rules.minAppsEach) {
    const bad = resolvedCards.filter((c) => getCardApps(c) < rules.minAppsEach).length;
    const pass = resolvedCards.length > 0 && bad === 0;
    checks.push({
      id: "min_apps_each",
      label: `Min ${rules.minAppsEach} apps per card`,
      pass,
      detail: bad === 0 ? "All qualify" : `${bad} below ${rules.minAppsEach}`,
    });
  }

  if (rules.fodderMinAppsEach) {
    const bad = fodderCards.filter((c) => getCardApps(c) < rules.fodderMinAppsEach).length;
    const expectedFodder = Math.max(0, sbc.requiredCount - requiredExact.length);
    const pass = fodderCards.length === expectedFodder && bad === 0;
    checks.push({
      id: "fodder_min_apps",
      label: `Fodder: min ${rules.fodderMinAppsEach} apps each`,
      pass,
      detail:
        fodderCards.length < expectedFodder
          ? `${fodderCards.length}/${expectedFodder} fodder`
          : bad === 0
            ? "All fodder qualify"
            : `${bad} fodder below ${rules.fodderMinAppsEach}`,
    });
  }

  if (rules.fodderMinInEra) {
    const eraSet = new Set(rules.fodderMinInEra.seasons);
    const matchCount = fodderCards.filter((c) => hasAnySeasonInSet(c, eraSet)).length;
    const pass = matchCount >= rules.fodderMinInEra.count;
    checks.push({
      id: "fodder_era",
      label: `Fodder: ≥${rules.fodderMinInEra.count} from ${rules.fodderMinInEra.label}`,
      pass,
      detail: `${matchCount} / ${rules.fodderMinInEra.count}`,
    });
  }

  if (rules.allInEra) {
    const eraSet = new Set(rules.allInEra.seasons);
    const bad = resolvedCards.filter((c) => !hasAnySeasonInSet(c, eraSet)).length;
    const pass = resolvedCards.length > 0 && bad === 0;
    checks.push({
      id: "all_in_era",
      label: `All cards from ${rules.allInEra.label}`,
      pass,
      detail: bad === 0 && resolvedCards.length > 0 ? "All match" : `${bad} outside era`,
    });
  }

  if (rules.minFirstTeam) {
    const count = resolvedCards.filter((c) => hasFirstTeamExp(c, firstTeamSet)).length;
    checks.push({
      id: "min_1s",
      label: `At least ${rules.minFirstTeam} with 1s experience`,
      pass: count >= rules.minFirstTeam,
      detail: `${count} / ${rules.minFirstTeam}`,
    });
  }

  if (rules.minGk) {
    const count = resolvedCards.filter((c) => Boolean(c.isGK)).length;
    checks.push({
      id: "min_gk",
      label: `At least ${rules.minGk} Goalkeeper`,
      pass: count >= rules.minGk,
      detail: `${count} / ${rules.minGk}`,
    });
  }

  if (rules.minTotalApps) {
    const total = resolvedCards.reduce((sum, c) => sum + getCardApps(c), 0);
    checks.push({
      id: "total_apps",
      label: `Total appearances ≥ ${rules.minTotalApps}`,
      pass: total >= rules.minTotalApps,
      detail: `${total} / ${rules.minTotalApps}`,
    });
  }

  if (rules.minAvgWinRate) {
    const avg =
      resolvedCards.length > 0
        ? resolvedCards.reduce((sum, c) => sum + getCardWinRate(c), 0) / resolvedCards.length
        : 0;
    checks.push({
      id: "avg_wr",
      label: `Avg Win Rate ≥ ${rules.minAvgWinRate}%`,
      pass: resolvedCards.length > 0 && avg >= rules.minAvgWinRate,
      detail: `${avg.toFixed(1)}%`,
    });
  }

  if (rules.minPlayersWithGpg) {
    const { count: needed, minGpg } = rules.minPlayersWithGpg;
    const hit = resolvedCards.filter((c) => getCardGpg(c) >= minGpg).length;
    checks.push({
      id: "min_gpg_players",
      label: `≥${needed} player${needed === 1 ? "" : "s"} with ${minGpg.toFixed(2)}+ GPG`,
      pass: hit >= needed,
      detail: `${hit} / ${needed}`,
    });
  }

  if (rules.minAvgGpg) {
    const avg =
      resolvedCards.length > 0
        ? resolvedCards.reduce((sum, c) => sum + getCardGpg(c), 0) / resolvedCards.length
        : 0;
    checks.push({
      id: "avg_gpg",
      label: `Avg GPG ≥ ${rules.minAvgGpg.toFixed(2)}`,
      pass: resolvedCards.length > 0 && avg >= rules.minAvgGpg,
      detail: avg.toFixed(2),
    });
  }

  const failedChecks = checks.filter((ch) => !ch.pass);
  for (const ch of failedChecks) {
    errors.push(`${ch.label} (${ch.detail})`);
  }

  return {
    ok: !locked && failedChecks.length === 0,
    locked,
    checks,
    errors,
  };
}

/**
 * Complete an SBC: validate, remove fodder (including duplicates), grant reward, and lock non-repeatable SBCs.
 */
export function completeSbc({ sbc, submittedCardIds, economyState, cardsData, dayKey, pool = "Mixed" }) {
  const check = validateSbcSubmission({ sbc, submittedCardIds, economyState, cardsData });
  if (!check.ok) {
    throw new Error(`SBC "${sbc?.title || "Unknown"}" invalid: ${check.errors.join("; ")}`);
  }

  let nextState = removeCardsFromInventory(economyState, submittedCardIds);
  const reward = sbc.reward;

  if (reward.kind === "keys") {
    nextState = grantKeys(nextState, reward.keys);
  } else if (reward.kind === "pack") {
    const packPool = sbc.lockedPool || PACK_CATALOG[reward.packId]?.lockedPool || pool || "Mixed";
    for (let i = 0; i < (reward.count || 1); i += 1) {
      nextState = addUnopenedPack(nextState, reward.packId, packPool, sbc.title);
    }
  } else if (reward.kind === "card") {
    const added = addCardsToInventory(nextState, [reward.cardId]);
    nextState = added.state;
  }

  if (!sbc.repeatable) {
    nextState = {
      ...nextState,
      completedSbcs: {
        ...nextState.completedSbcs,
        [sbc.id]: dayKey ? formatDayKey(dayKey) : true,
      },
    };
  }

  return {
    economyState: nextState,
    reward,
    sbc,
    check,
  };
}

/**
 * Pure helper for Dev Sandbox "Auto-Fill Valid": greedily pick owned cards (preferring duplicates)
 * that satisfy an SBC's requirements. Returns card ID array or null if unsatisfiable.
 */
export function findAutoFillSbcCards({ sbc, economyState, cardsData }) {
  if (!sbc) return null;
  const { cardsById } = indexCards(cardsData);
  const firstTeamSet = buildPlayerFirstTeamSet(cardsData);
  const rules = sbc.rules || {};

  // Build available copy tokens (duplicates first!)
  const poolCopies = [];
  for (const [id, rawCount] of Object.entries(economyState?.ownedCounts || {})) {
    const count = Number(rawCount) || 0;
    const card = cardsById.get(id);
    if (!card || count <= 0) continue;
    for (let i = 0; i < count; i += 1) {
      poolCopies.push({ id, card, isDupCopy: i > 0 });
    }
  }

  const chosen = [];
  const used = new Set();

  const takeToken = (idx) => {
    used.add(idx);
    chosen.push(poolCopies[idx]);
  };

  // 1) Exact required cards
  for (const reqId of rules.exactRequiredCardIds || []) {
    const idx = poolCopies.findIndex((t, i) => !used.has(i) && t.id === reqId);
    if (idx < 0) return null;
    takeToken(idx);
  }

  const isFodderOk = (card) => {
    if (rules.minAppsEach && getCardApps(card) < rules.minAppsEach) return false;
    if (rules.fodderMinAppsEach && getCardApps(card) < rules.fodderMinAppsEach) return false;
    if (rules.allInEra) {
      const set = new Set(rules.allInEra.seasons);
      if (!hasAnySeasonInSet(card, set)) return false;
    }
    return true;
  };

  const candidatesIdx = poolCopies
    .map((t, i) => ({ t, i }))
    .filter(({ t, i }) => !used.has(i) && isFodderOk(t.card))
    .sort((a, b) => {
      if (a.t.isDupCopy !== b.t.isDupCopy) return a.t.isDupCopy ? -1 : 1;
      return getCardApps(b.t.card) - getCardApps(a.t.card);
    });

  // 2) Satisfy specific slot constraints first
  const pickWhere = (pred, need) => {
    let added = 0;
    for (const item of candidatesIdx) {
      if (added >= need || chosen.length >= sbc.requiredCount) break;
      if (used.has(item.i)) continue;
      if (pred(item.t.card)) {
        takeToken(item.i);
        added += 1;
      }
    }
  };

  if (rules.minGk) pickWhere((c) => Boolean(c.isGK), rules.minGk);
  if (rules.minPlayersWithGpg) {
    const { count, minGpg } = rules.minPlayersWithGpg;
    const have = chosen.filter((t) => getCardGpg(t.card) >= minGpg).length;
    pickWhere((c) => getCardGpg(c) >= minGpg, Math.max(0, count - have));
  }
  if (rules.fodderMinInEra) {
    const eraSet = new Set(rules.fodderMinInEra.seasons);
    pickWhere((c) => hasAnySeasonInSet(c, eraSet), rules.fodderMinInEra.count);
  }
  if (rules.minFirstTeam) {
    const have = chosen.filter((t) => hasFirstTeamExp(t.card, firstTeamSet)).length;
    pickWhere((c) => hasFirstTeamExp(c, firstTeamSet), Math.max(0, rules.minFirstTeam - have));
  }

  // 3) Fill remaining slots preferring high win-rate/GPG/apps (if constrained) else duplicates
  const wantsHighStats = Boolean(rules.minAvgWinRate || rules.minAvgGpg || rules.minTotalApps);
  const filler = candidatesIdx
    .filter(({ i }) => !used.has(i))
    .sort((a, b) => {
      if (!wantsHighStats && a.t.isDupCopy !== b.t.isDupCopy) {
        return a.t.isDupCopy ? -1 : 1;
      }
      const scoreA = getCardWinRate(a.t.card) + getCardGpg(a.t.card) * 20 + getCardApps(a.t.card) * 0.5;
      const scoreB = getCardWinRate(b.t.card) + getCardGpg(b.t.card) * 20 + getCardApps(b.t.card) * 0.5;
      return scoreB - scoreA;
    });

  for (const item of filler) {
    if (chosen.length >= sbc.requiredCount) break;
    takeToken(item.i);
  }

  const ids = chosen.map((t) => t.id);
  const check = validateSbcSubmission({
    sbc,
    submittedCardIds: ids,
    economyState: { ...economyState, completedSbcs: {} },
    cardsData,
  });
  return check.ok ? ids : null;
}

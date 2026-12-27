/**
 * Anti-dud category evaluation, cross-bucket 1-of-2 selection, and auto-draw rules.
 */

import { mergeConfig, configForSide } from "./config.js";
import { pickRandom } from "./rng.js";
import {
  evaluateHandChemistry,
  computeBattleScore,
  compareBattleScores,
} from "./chemistry.js";

/**
 * Evaluate how well a stat category differentiates two remaining hands,
 * including live hand chemistry.
 */
export function evaluateCategoryMatchup(statKey, handA, handB, statMeta, chemistry, rawConfig) {
  const config = mergeConfig(rawConfig);
  const cfgA = configForSide(config, "A");
  const cfgB = configForSide(config, "B");
  const meta = statMeta?.[statKey];
  if (!meta) {
    return {
      statKey,
      bucket: "defence",
      direction: "higher",
      nonNullA: 0,
      nonNullB: 0,
      totalPairs: 0,
      tiePairs: 0,
      decisivePairs: 0,
      tieRatio: 1,
      eligible: false,
      preferred: false,
      zeroTieGuaranteed: false,
    };
  }

  const evalA = evaluateHandChemistry(handA, chemistry, cfgA);
  const evalB = evaluateHandChemistry(handB, chemistry, cfgB);

  const scoresA = handA.map((card, idx) => {
    const chem = evalA.cards[idx];
    return computeBattleScore(card.stats?.[statKey], statKey, statMeta, chem?.pct || 0, cfgA).battleScore;
  });

  const scoresB = handB.map((card, idx) => {
    const chem = evalB.cards[idx];
    return computeBattleScore(card.stats?.[statKey], statKey, statMeta, chem?.pct || 0, cfgB).battleScore;
  });

  const nonNullA = scoresA.filter((s) => s !== null).length;
  const nonNullB = scoresB.filter((s) => s !== null).length;

  let tiePairs = 0;
  let decisivePairs = 0;
  for (const sA of scoresA) {
    for (const sB of scoresB) {
      if (compareBattleScores(sA, sB, meta.direction) === "tie") {
        tiePairs += 1;
      } else {
        decisivePairs += 1;
      }
    }
  }

  const totalPairs = scoresA.length * scoresB.length;
  const eligible = nonNullA >= 1 && nonNullB >= 1 && decisivePairs >= 1;
  const preferred =
    eligible &&
    nonNullA >= Math.ceil(handA.length / 2) &&
    nonNullB >= Math.ceil(handB.length / 2);
  const zeroTieGuaranteed = eligible && tiePairs === 0;

  return {
    statKey,
    bucket: meta.bucket,
    direction: meta.direction,
    nonNullA,
    nonNullB,
    totalPairs,
    tiePairs,
    decisivePairs,
    tieRatio: totalPairs > 0 ? tiePairs / totalPairs : 1,
    eligible,
    preferred,
    zeroTieGuaranteed,
  };
}

function selectRankedCandidate(evaluations, usedCategories, lastCategory, rngState) {
  const used = new Set(usedCategories || []);
  const tiers = [
    evaluations.filter((e) => e.preferred && !used.has(e.statKey) && e.statKey !== lastCategory),
    evaluations.filter((e) => e.eligible && !used.has(e.statKey) && e.statKey !== lastCategory),
    evaluations.filter((e) => e.preferred && e.statKey !== lastCategory),
    evaluations.filter((e) => e.eligible && e.statKey !== lastCategory),
    evaluations.filter((e) => e.eligible),
  ];

  for (const pool of tiers) {
    if (pool.length > 0) {
      const picked = pickRandom(pool, rngState);
      return { picked: picked.item, rngState: picked.rngState };
    }
  }
  return { picked: null, rngState };
}

/**
 * Draw 2 cross-bucket category options (1 Attack vs 1 Defence) that pass anti-dud checks.
 */
export function drawCrossBucketOptions(
  handA,
  handB,
  statMeta,
  chemistry,
  usedCategories,
  lastCategory,
  rngState,
  rawConfig,
  excludeCategories = []
) {
  const config = mergeConfig(rawConfig);
  const excluded = new Set(Array.isArray(excludeCategories) ? excludeCategories : []);
  const allKeys = Object.keys(statMeta || {}).filter((k) => !excluded.has(k));
  const allEvals = allKeys.map((key) =>
    evaluateCategoryMatchup(key, handA, handB, statMeta, chemistry, config)
  );

  const attackEvals = allEvals.filter((e) => e.bucket === "attack");
  const defenceEvals = allEvals.filter((e) => e.bucket === "defence");

  const attackPick = selectRankedCandidate(attackEvals, usedCategories, lastCategory, rngState);
  let nextRng = attackPick.rngState;
  const defencePick = selectRankedCandidate(defenceEvals, usedCategories, lastCategory, nextRng);
  nextRng = defencePick.rngState;

  if (attackPick.picked && defencePick.picked) {
    return {
      options: [attackPick.picked.statKey, defencePick.picked.statKey],
      crossBucketFallback: false,
      rngState: nextRng,
    };
  }

  // Fallback if one bucket has zero eligible stats (e.g. only 0-scorer cards left)
  const primary = attackPick.picked || defencePick.picked;
  const remainingEvals = allEvals.filter(
    (e) => e.eligible && (!primary || e.statKey !== primary.statKey)
  );
  const secondPick = selectRankedCandidate(remainingEvals, usedCategories, lastCategory, nextRng);
  nextRng = secondPick.rngState;

  if (primary && secondPick.picked) {
    return {
      options: [primary.statKey, secondPick.picked.statKey],
      crossBucketFallback: true,
      rngState: nextRng,
    };
  }

  // Absolute fallback if hands are completely identical
  const anyKeys = allKeys.filter((k) =>
    allEvals.find((e) => e.statKey === k && e.nonNullA > 0 && e.nonNullB > 0)
  );
  const fallbackOptions = anyKeys.slice(0, 2);
  return {
    options: fallbackOptions.length > 0 ? fallbackOptions : allKeys.slice(0, 2),
    crossBucketFallback: true,
    rngState: nextRng,
  };
}

/**
 * Draw an automatic category (final Snake round or tiebreaker).
 * When `requireGuaranteedWinner` is true (2 consecutive ties), prefers categories with zero tie pairs.
 */
export function drawAutoCategory(
  handA,
  handB,
  statMeta,
  chemistry,
  usedCategories,
  lastCategory,
  requireGuaranteedWinner,
  rngState,
  rawConfig
) {
  const config = mergeConfig(rawConfig);
  const used = new Set(usedCategories || []);
  const allEvals = Object.keys(statMeta || {}).map((key) =>
    evaluateCategoryMatchup(key, handA, handB, statMeta, chemistry, config)
  );

  if (requireGuaranteedWinner) {
    const guaranteedPools = [
      allEvals.filter((e) => e.zeroTieGuaranteed && !used.has(e.statKey) && e.statKey !== lastCategory),
      allEvals.filter((e) => e.zeroTieGuaranteed && e.statKey !== lastCategory),
      allEvals.filter((e) => e.zeroTieGuaranteed),
    ];

    for (const pool of guaranteedPools) {
      if (pool.length > 0) {
        const res = pickRandom(pool, rngState);
        return {
          category: res.item.statKey,
          strictGuaranteed: true,
          evaluation: res.item,
          rngState: res.rngState,
        };
      }
    }

    // Fallback when hands share heavy overlap: pick eligible stat with lowest tieRatio
    const eligible = allEvals.filter((e) => e.eligible && e.statKey !== lastCategory);
    const pool = eligible.length > 0 ? eligible : allEvals.filter((e) => e.eligible);
    if (pool.length > 0) {
      const minRatio = Math.min(...pool.map((e) => e.tieRatio));
      const bestPool = pool.filter((e) => e.tieRatio === minRatio);
      const res = pickRandom(bestPool, rngState);
      return {
        category: res.item.statKey,
        strictGuaranteed: false,
        evaluation: res.item,
        rngState: res.rngState,
      };
    }
  }

  const pick = selectRankedCandidate(allEvals, usedCategories, lastCategory, rngState);
  if (pick.picked) {
    return {
      category: pick.picked.statKey,
      strictGuaranteed: pick.picked.zeroTieGuaranteed,
      evaluation: pick.picked,
      rngState: pick.rngState,
    };
  }

  // Last-resort fallback if all categories tie identically
  const fallbackPool = allEvals.filter((e) => e.nonNullA > 0 && e.nonNullB > 0 && e.statKey !== lastCategory);
  const chosenPool = fallbackPool.length > 0 ? fallbackPool : allEvals;
  const res = pickRandom(chosenPool, pick.rngState);
  return {
    category: res.item.statKey,
    strictGuaranteed: false,
    evaluation: res.item,
    rngState: res.rngState,
  };
}

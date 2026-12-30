/**
 * Lightweight Mobile Battle UI (Option C + Uniform Equal-Width Hand Tabs).
 * Plain HTML/CSS only — no graphics, no CSS animations.
 * Used both in the standalone Battle UI (Mobile) tab and embedded inside Campaigns A/B/C.
 */

import {
  normalizeSeed,
  shuffleArray,
  filterPool,
  sanitizeCard,
  getCardChemistryOverview,
  evaluateHandChemistry,
  configForSide,
  createBlindDraftState,
  pickDraftCandidate,
  autoDraftDeck,
  createMatch,
  setDeckOrder,
  lockDeckOrder,
  choosePowerUp,
  swapArrangeBenchCard,
  chooseCategory,
  playCard,
  applyTacticalSub,
  getPublicMatchView,
  stepAiTurn,
  spinDeckReward,
  POWERUP_CATALOG,
  getPowerUpDef,
  canActivatePowerUp,
  getEligiblePowerUps,
  dealMatchPowerUps,
  activatePowerUp,
  resolveTimeoutCategory,
  resolveOneFiveTeamPick,
  createCampaignARun,
  setCampaignADeckOrder,
  lockCampaignADeckOrder,
  chooseCampaignAPowerUp,
  swapCampaignAArrangeBench,
  chooseCampaignACategory,
  playCampaignACard,
  useCampaignATacticalSub,
  useCampaignAPowerUp,
  resolveCampaignATimeout,
  resolveCampaignAOneFivePick,
  setCampaignBDeckOrder,
  lockCampaignBDeckOrder,
  chooseCampaignBPowerUp,
  chooseCampaignBCategory,
  playCampaignBCard,
  useCampaignBPowerUp,
  resolveCampaignBTimeout,
  resolveCampaignBOneFivePick,
  setDailyDeckOrder,
  lockDailyDeckOrder,
  chooseDailyPowerUp,
  chooseDailyCategory,
  playDailyCard,
  useDailyPowerUp,
  resolveDailyTimeout,
  resolveDailyOneFivePick,
} from "../engine/index.js";

import {
  preloadCardSilhouettes,
  renderCardHtml,
  renderClashCardHtml,
  renderMiniCardTopHtml,
} from "./card-renderer.js";
import {
  TIER_ORDER,
  getStyledCardsEnabled,
  setStyledCardsEnabled,
  getTierDesignCodes,
  hasCustomTierOverrides,
  applyTierDesignCodes,
  resetTierDesignCodes,
  getActiveSilhouetteGroup,
  getCardDesignOpts,
} from "./card-designs.js";

const scopeStates = new Map();

let globalPhaseGuardUntil = 0;

export function markMobilePhaseTransition(ms = 250) {
  globalPhaseGuardUntil = Math.max(globalPhaseGuardUntil, Date.now() + ms);
}

export function isMobilePhaseGuarded() {
  return Date.now() < globalPhaseGuardUntil;
}

const STORAGE_KEY_HAPTICS = "ubswpc_haptics_enabled_v1";
let hapticsEnabled = (() => {
  try {
    const saved = window.localStorage?.getItem(STORAGE_KEY_HAPTICS);
    if (saved === "0" || saved === "false") return false;
    return true;
  } catch {
    return true;
  }
})();

export function getHapticsEnabled() {
  return hapticsEnabled;
}

export function setHapticsEnabled(enabled) {
  hapticsEnabled = Boolean(enabled);
  try {
    window.localStorage?.setItem(STORAGE_KEY_HAPTICS, hapticsEnabled ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
  return hapticsEnabled;
}

export function triggerHaptic(pattern = 8) {
  if (!hapticsEnabled) return;
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(pattern);
    }
  } catch {
    // Safe no-op on unsupported browsers
  }
}

function clearScoreSheetZoomTimer(scope) {
  if (scope?.scoreSheetZoomTimer) {
    clearTimeout(scope.scoreSheetZoomTimer);
    scope.scoreSheetZoomTimer = null;
  }
}

const mobileTabState = {
  source: "standalone", // "standalone" | "play" | "campaign-a" | "campaign-b" | "campaign-c"
  standaloneMatch: null,
  standaloneDraft: null,
  standaloneAiDeckIds: [],
  standaloneDeckSize: 7,
  standaloneWithBench: false,
  standaloneOfferSize: 2, // 2 = 1 of 2, 3 = 1 of 3
  standaloneLabel: "Quick H2H Bo7",
  standalonePool: "Open",
  standaloneAi: "club_knowledge",
  standaloneSeed: Math.floor(Math.random() * 1e9),
  lockedPowerUpA: "",
  revealOwnStats: false,
  viewportPreset: "390x780",
  codesDrawerOpen: false,
  codesMessage: "",
  codesIsError: false,
};

const POWERUP_ICON_FILES = {
  bucs_play_app: "bucs-play-app.png",
  score_sheet: "score-sheet.png",
  vuvuzela: "vuvuzela.png",
  timeout: "timeout.png",
  vk: "vk.png",
  bomb_squad: "bomb-squad.png",
  reverse_social: "reverse-social.png",
  one_five_team: "1-5s-team.png",
  one_team_one_dream: "1-team-1-dream.png",
  exchange_student: "exchange-student.png",
  double_pit: "double-pit.png",
  mirror_blocking: "mirror-blocking.png",
  empty_vessel: "empty-vessel.png",
  chairman: "chairman.png",
  game_of_questions: "game-of-questions.png",
};

const preloadedPowerUpIds = new Set();
const preloadedPowerUpImgs = [];
let idlePowerUpPreloadStarted = false;

function preloadPowerUpIcons(ids = null, { highPriority = false } = {}) {
  if (typeof Image === "undefined") return;
  const targetIds = Array.isArray(ids) ? ids : [];
  for (const id of targetIds) {
    if (!id || preloadedPowerUpIds.has(id)) continue;
    const file = POWERUP_ICON_FILES[id];
    if (!file) continue;
    preloadedPowerUpIds.add(id);
    const img = new Image();
    img.decoding = "async";
    if (highPriority) {
      try { img.fetchPriority = "high"; } catch {}
    }
    img.src = new URL(`./assets/powerups/${file}`, import.meta.url).href;
    img.decode?.().catch(() => {});
    preloadedPowerUpImgs.push(img);
  }
}

export function preloadAllPowerUpIconsIdle() {
  if (idlePowerUpPreloadStarted || typeof Image === "undefined") return;
  idlePowerUpPreloadStarted = true;
  const ids = Object.keys(POWERUP_ICON_FILES).filter((id) => !preloadedPowerUpIds.has(id));
  if (ids.length === 0) return;
  const BATCH_SIZE = 3;
  let offset = 0;
  const schedule = (fn) => {
    if (typeof requestIdleCallback === "function") {
      requestIdleCallback(() => setTimeout(fn, 40), { timeout: 600 });
    } else {
      setTimeout(fn, 80);
    }
  };
  const nextBatch = () => {
    const batch = ids.slice(offset, offset + BATCH_SIZE);
    offset += BATCH_SIZE;
    preloadPowerUpIcons(batch);
    if (offset < ids.length) {
      schedule(nextBatch);
    }
  };
  schedule(nextBatch);
}

function getPowerUpIconUrl(id) {
  const file = POWERUP_ICON_FILES[id];
  if (!file) return "";
  return new URL(`./assets/powerups/${file}`, import.meta.url).href;
}

function renderPowerUpIconHtml(id, sizeClass = "bm-pu-icon-lg") {
  const url = getPowerUpIconUrl(id);
  if (!url) return "";
  const def = getPowerUpDef(id);
  const priorityAttr = sizeClass === "bm-pu-icon-draft" || sizeClass === "bm-pu-icon-arm" ? ' fetchpriority="high"' : "";
  return `<img class="bm-pu-icon ${sizeClass}" src="${esc(url)}" alt="${esc(def?.name || id)}" loading="eager" decoding="async"${priorityAttr} />`;
}

export function applyLockedPowerUp(match, lockedId) {
  if (!lockedId || !match) return match;
  let next = match;
  const isDraftPhase = next.phase === "arrange_deck" || next.phase === "choose_powerup";
  if (isDraftPhase && next.powerUpOffers?.A && Array.isArray(next.powerUpOffers.A)) {
    const offersA = [...next.powerUpOffers.A];
    if (!offersA.includes(lockedId)) {
      const other = offersA.find((id) => id !== lockedId);
      const nextOffersA = other ? [lockedId, other] : [lockedId];
      next = {
        ...next,
        powerUpOffers: {
          ...next.powerUpOffers,
          A: nextOffersA,
        },
      };
    }
    return next;
  }
  if (!next.powerUps) return next;
  const currentA = Array.isArray(next.powerUps.A) ? next.powerUps.A : [];
  if (currentA.length === 0 && next.powerUpPicks?.A === null) return next;
  return {
    ...next,
    powerUps: {
      ...next.powerUps,
      A: [lockedId],
    },
  };
}

export function getLockedPowerUpA() {
  return mobileTabState.lockedPowerUpA || "";
}

export function setLockedPowerUpA(id) {
  mobileTabState.lockedPowerUpA = id || "";
}

function clearClashRevealTimer(scope) {
  if (scope?.clashRevealTimer) {
    clearTimeout(scope.clashRevealTimer);
    scope.clashRevealTimer = null;
  }
}

function getScopeState(scopeKey) {
  if (!scopeStates.has(scopeKey)) {
    scopeStates.set(scopeKey, {
      stagedCardId: null,
      previewCardId: null,
      arrangeSelectedId: null,
      draggingCardId: null,
      suppressClickUntil: 0,
      pendingResultIndex: null,
      clashRevealedForIndex: null,
      clashRevealTimer: null,
      scoreSheetZoomIdx: null,
      scoreSheetZoomTimer: null,
      lastPhaseKey: "",
      lastPileA: null,
      lastPileB: null,
      activeSheet: null, // null | "sub" | "pre-sub" | "peek"
      powerUpArmOpen: false,
      powerUpTarget: null, // { id, lostCardId, playedCardId }
      powerUpError: "",
      subOutId: "",
      subInId: "",
      spinResult: null,
      cachedMatchKey: "",
    });
  }
  return scopeStates.get(scopeKey);
}

export function clearMobileScopeState(scopeKey) {
  const s = getScopeState(scopeKey);
  clearClashRevealTimer(s);
  clearScoreSheetZoomTimer(s);
  s.stagedCardId = null;
  s.previewCardId = null;
  s.arrangeSelectedId = null;
  s.draggingCardId = null;
  s.suppressClickUntil = 0;
  s.pendingResultIndex = null;
  s.clashRevealedForIndex = null;
  s.scoreSheetZoomIdx = null;
  s.lastPhaseKey = "";
  s.lastPileA = null;
  s.lastPileB = null;
  s.activeSheet = null;
  s.powerUpArmOpen = false;
  s.powerUpTarget = null;
  s.powerUpError = "";
  s.subOutId = "";
  s.subInId = "";
  s.spinResult = null;
  s.cachedMatchKey = "";
}

export function getMobileViewportPreset() {
  return mobileTabState.viewportPreset;
}

export function setMobileViewportPreset(preset) {
  if (preset) {
    mobileTabState.viewportPreset = preset;
  }
}

function syncScopeMatchKey(scopeKey, match) {
  const scope = getScopeState(scopeKey);
  const deckKey = match?.phase === "arrange_deck"
    ? `${match?.deckSize || ""}:arrange`
    : match?.initialDeckA?.join(",") || "";
  const refKey = `${scopeKey}:${deckKey}:${match?.deckSize || ""}`;
  const keyChanged = scope.cachedMatchKey !== refKey;
  if (keyChanged || (match && match.history.length === 0)) {
    if (keyChanged) {
      clearClashRevealTimer(scope);
      clearScoreSheetZoomTimer(scope);
      scope.cachedMatchKey = refKey;
      scope.stagedCardId = null;
      scope.previewCardId = null;
      scope.arrangeSelectedId = null;
      scope.draggingCardId = null;
      scope.scoreSheetZoomIdx = null;
      scope.lastPhaseKey = "";
      scope.lastPileA = null;
      scope.lastPileB = null;
      scope.activeSheet = null;
      scope.powerUpArmOpen = false;
      scope.powerUpTarget = null;
      scope.powerUpError = "";
      scope.spinResult = null;
      scope.pendingResultIndex = null;
      scope.clashRevealedForIndex = null;
    } else if (match && match.history.length === 0) {
      clearClashRevealTimer(scope);
      scope.pendingResultIndex = null;
      scope.clashRevealedForIndex = null;
    }
  }
  return scope;
}

export function hasPendingMobileResult(scopeKey, match) {
  if (!match) return false;
  const scope = syncScopeMatchKey(scopeKey, match);
  return scope.pendingResultIndex !== null && Boolean(match.history?.[scope.pendingResultIndex]);
}

function formatDraftChemCaption(overview) {
  if (!overview || (overview.tier || 0) <= 0) {
    return "With hand: Chem 0/3 (+0% · no link yet)";
  }
  const pct = Math.round((overview.pct || 0) * 100);
  const via = overview.partnerName ? ` · ${overview.partnerName}` : "";
  return `With hand: Chem ${overview.tier}/3 (+${pct}%${via})`;
}

/**
 * Shared styled Draft Offer card component for desktop & mobile draft views.
 */
export function renderDraftOfferCardHtml(rawCard, {
  pickedCards = [],
  statMeta,
  chemistryData,
  config,
  revealOwnStats = false,
  buttonClass = "btn-draft-pick",
  buttonLabel = "Draft Card",
  extraStatsHtml = "",
} = {}) {
  const card = sanitizeCard(rawCard, { revealStats: revealOwnStats });
  const ov = getCardChemistryOverview(rawCard, [...pickedCards, rawCard], statMeta, chemistryData, config);
  const chemTier = ov?.tier || 0;
  const chemPct = Math.round((ov?.pct || 0) * 100);
  const chemShort = chemTier > 0 ? `${chemTier}/3 (+${chemPct}%)` : "Chem 0/3";
  const footerHtml = revealOwnStats ? formatBattleFooterHtml(card, chemShort, chemTier) : "";
  const cardMarkup = renderCardHtml(card, getCardDesignOpts(card), {
    compact: false,
    hideStats: !revealOwnStats,
    footerHtml,
    cardClass: "dt-draft-card",
    wrapClass: "dt-draft-card-wrap",
  });

  return `
    <div class="dt-draft-slot">
      <button type="button" class="dt-draft-pick-btn ${esc(buttonClass)}" data-card-id="${esc(card.id)}" title="Draft ${esc(card.name)}">
        ${cardMarkup}
      </button>
      <div class="dt-draft-chem">${esc(formatDraftChemCaption(ov))}</div>
      ${extraStatsHtml ? `<div class="dt-draft-dev-stats">${extraStatsHtml}</div>` : ""}
    </div>
  `;
}

/**
 * Shared styled Picked/Drafted deck strip (static mini-cards with chemistry dots).
 */
export function renderDraftPickedDeckHtml(pickedCards, {
  statMeta,
  chemistryData,
  config,
  lockFirstGk = false,
  emptyText = "No cards drafted yet.",
} = {}) {
  if (!Array.isArray(pickedCards) || pickedCards.length === 0) {
    return `<div class="muted">${esc(emptyText)}</div>`;
  }
  const items = pickedCards.map((card, idx) => {
    const ov = getCardChemistryOverview(card, pickedCards, statMeta, chemistryData, config);
    const isGkLocked = lockFirstGk && idx === 0;
    const tagText = `#${idx + 1}${isGkLocked ? " · GK" : ""}`;
    return `
      <div class="dt-picked-slot">
        ${renderMiniCardTopHtml(card, getCardDesignOpts(card), {
          selected: false,
          isStatic: true,
          chemTier: ov?.tier || 0,
          chemPct: ov?.pct || 0,
        })}
        <div class="dt-picked-tag ${isGkLocked ? "dt-picked-tag-gk" : ""}">${esc(tagText)}</div>
      </div>
    `;
  }).join("");
  return `<div class="dt-picked-grid">${items}</div>`;
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtStat(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return String(val);
}

const STAT_UNITS = {
  gpg: " gpg",
  pctGamesScored: "%",
  bestSeasonGpg: " gpg",
  gpgVsWelsh: " gpg",
  gpgVsDevon: " gpg",
  gpgVsBathUwe: " gpg",
  gpgInCup: " gpg",
  gpgVsTop3: " gpg",
  winRate: "%",
  awayWinRate: "%",
};

function formatStatUnit(categoryKey) {
  return STAT_UNITS[categoryKey] || "";
}

const PILE_OFFSETS_X = [0, 6, -3, 7, 1, -4, 5];
const PILE_ROTS = [-8, 6, -4, 9, -6, 5, -9];

function renderPileStackHtml(count, sideClass, label, animateLast = false) {
  const safeCount = Math.max(0, Number(count) || 0);
  if (safeCount === 0) return "";
  const cards = [];
  for (let i = 0; i < safeCount; i += 1) {
    const x = PILE_OFFSETS_X[i % PILE_OFFSETS_X.length];
    const y = i * 10;
    const rot = PILE_ROTS[i % PILE_ROTS.length];
    const newCls = animateLast && i === safeCount - 1 ? " is-pile-new" : "";
    cards.push(
      `<div class="bm-pile-card${newCls}" style="--pile-x:${x}px;--pile-y:${y}px;--pile-rot:${rot}deg;z-index:${i + 1};"></div>`
    );
  }
  return `<div class="bm-won-pile ${sideClass}" role="img" aria-label="${esc(label)}: ${safeCount}">${cards.join("")}</div>`;
}

function renderWonPilesHtml(pileA, pileB, animA = false, animB = false) {
  return `${renderPileStackHtml(pileA, "bm-won-pile-player", "Your won rounds", animA)}${renderPileStackHtml(pileB, "bm-won-pile-opp", "Opponent won rounds", animB)}`;
}

function formatRoleBadges(card) {
  if (!card) return "";
  const eras = Array.isArray(card.seasons) && card.seasons.length > 0 ? card.seasons : [card.season];
  const seasonTxt = eras.length > 1 ? `${eras.length} Seasons` : card.season;
  const parts = [
    `<span class="badge">${esc(card.tier)}</span>`,
    `<span class="badge">${esc(seasonTxt)} · ${esc(card.team)}</span>`,
    `<span class="badge">${esc(card.gender)}</span>`,
  ];
  if (card.isGK) {
    parts.push(`<span class="badge badge-gk">${card.isHybridGK ? "GK/Outfield" : "GK"}</span>`);
  }
  if (card.isCaptainCard) {
    parts.push(`<span class="badge badge-cap">Captain</span>`);
  }
  return parts.join("");
}

function formatActiveChemLine(chem) {
  if (!chem) return "Chem 0/3 (+0%)";
  const pct = Math.round((chem.pct || 0) * 100);
  if (chem.tier <= 0) {
    return "Chem 0/3 (+0% · no active link)";
  }
  const via = chem.partnerName ? ` · ${esc(chem.partnerName)}` : "";
  return `Chem ${chem.tier}/3 (+${pct}%${via})`;
}

function formatResultBreakdown(sideRec, categoryKey, statMeta, effectiveDirection = null) {
  const rawTxt = fmtStat(sideRec.rawStat);
  const effPctVal = sideRec.effectiveChemPct !== undefined ? sideRec.effectiveChemPct : (sideRec.chem?.pct || 0);
  const pct = Math.round(effPctVal * 100);
  const blockedNote = sideRec.vuvuzelaBlocked ? " · Vuvuzela blocked" : "";
  const via = pct > 0 && sideRec.chem?.partnerName ? ` via ${esc(sideRec.chem.partnerName)}` : "";
  const battleTxt = fmtStat(sideRec.battleScore);
  const effDir = effectiveDirection || statMeta[categoryKey]?.direction || "higher";
  const unitHint = effDir === "lower" ? " (lower wins)" : "";
  const vkNote = sideRec.vk ? ` · VK ${esc(sideRec.vk.label)} (${fmtStat(sideRec.vk.before)}→${fmtStat(sideRec.vk.after)})` : "";
  return `<strong>${esc(rawTxt)}</strong> (+${pct}% Chem${via}${blockedNote})${vkNote} &rarr; <strong>${esc(battleTxt)}</strong>${esc(unitHint)}`;
}

function advanceStandaloneAi(match, cardsData, chemistryData, aiDifficulty) {
  let next = match;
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

function startQuickStandaloneMatch(ctx, { deckSize = 5, withBench = false } = {}) {
  const cfg = ctx.getRuntimeConfig();
  const seed = normalizeSeed(mobileTabState.standaloneSeed);
  mobileTabState.standaloneSeed = seed + 7;

  const deckA = autoDraftDeck({
    cards: ctx.cardsData.cards,
    pool: mobileTabState.standalonePool,
    deckSize,
    seed,
    config: cfg,
  });
  const deckB = autoDraftDeck({
    cards: ctx.cardsData.cards,
    pool: mobileTabState.standalonePool,
    deckSize,
    seed: seed + 997,
    config: cfg,
  });

  let benchA = [];
  if (withBench) {
    const usedPlayers = new Set(
      deckA.deckIds.map((id) => ctx.cardsById.get(id)?.playerId).filter(Boolean)
    );
    const poolCards = filterPool(ctx.cardsData.cards, mobileTabState.standalonePool);
    const shuffled = shuffleArray(poolCards, seed + 503).items;
    for (const c of shuffled) {
      if (usedPlayers.has(c.playerId)) continue;
      usedPlayers.add(c.playerId);
      benchA.push(c.id);
      if (benchA.length === 3) break;
    }
  }

  let match = createMatch({
    mode: withBench ? "campaign_a" : "blind_draft",
    deckSize,
    pool: mobileTabState.standalonePool,
    deckA: deckA.deckIds,
    deckB: deckB.deckIds,
    benchA,
    maxTacticalSubsA: withBench ? 1 : 0,
    cardsData: ctx.cardsData,
    chemistry: ctx.chemistryData,
    seed: seed + 333,
    config: cfg,
  });

  match = applyLockedPowerUp(match, mobileTabState.lockedPowerUpA);
  match = advanceStandaloneAi(match, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
  mobileTabState.source = "standalone";
  mobileTabState.standaloneMatch = match;
  mobileTabState.standaloneDraft = null;
  mobileTabState.standaloneAiDeckIds = [];
  mobileTabState.standaloneDeckSize = deckSize;
  mobileTabState.standaloneWithBench = withBench;
  mobileTabState.standaloneLabel = withBench
    ? "Quick Bo7 + Bench/Sub"
    : `Quick H2H Bo${deckSize}`;
  clearMobileScopeState("standalone");
}

function startStandaloneDraft(ctx, {
  deckSize = mobileTabState.standaloneDeckSize,
  withBench = mobileTabState.standaloneWithBench,
  offerSize = mobileTabState.standaloneOfferSize,
} = {}) {
  const cfg = ctx.getRuntimeConfig();
  const seed = normalizeSeed(mobileTabState.standaloneSeed);
  mobileTabState.standaloneSeed = seed + 7;

  const draft = createBlindDraftState({
    cards: ctx.cardsData.cards,
    pool: mobileTabState.standalonePool,
    deckSize,
    seed,
    config: cfg,
    offerSize,
  });
  const aiDraft = autoDraftDeck({
    cards: ctx.cardsData.cards,
    pool: mobileTabState.standalonePool,
    deckSize,
    seed: seed + 997,
    config: cfg,
  });

  mobileTabState.source = "standalone";
  mobileTabState.standaloneDraft = draft;
  mobileTabState.standaloneAiDeckIds = aiDraft.deckIds;
  mobileTabState.standaloneDeckSize = deckSize;
  mobileTabState.standaloneWithBench = withBench;
  mobileTabState.standaloneOfferSize = offerSize;
  clearMobileScopeState("standalone");
}

function finalizeStandaloneDraft(ctx, pickedIds) {
  const cfg = ctx.getRuntimeConfig();
  const deckSize = mobileTabState.standaloneDeckSize;
  const withBench = mobileTabState.standaloneWithBench;
  const seed = normalizeSeed(mobileTabState.standaloneSeed);

  let benchA = [];
  if (withBench) {
    const usedPlayers = new Set(
      pickedIds.map((id) => ctx.cardsById.get(id)?.playerId).filter(Boolean)
    );
    const poolCards = filterPool(ctx.cardsData.cards, mobileTabState.standalonePool);
    const shuffled = shuffleArray(poolCards, seed + 503).items;
    for (const c of shuffled) {
      if (usedPlayers.has(c.playerId)) continue;
      usedPlayers.add(c.playerId);
      benchA.push(c.id);
      if (benchA.length === 3) break;
    }
  }

  let match = createMatch({
    mode: withBench ? "campaign_a" : "blind_draft",
    deckSize,
    pool: mobileTabState.standalonePool,
    deckA: pickedIds,
    deckB: mobileTabState.standaloneAiDeckIds,
    benchA,
    maxTacticalSubsA: withBench ? 1 : 0,
    cardsData: ctx.cardsData,
    chemistry: ctx.chemistryData,
    seed: seed + 333,
    config: cfg,
  });

  match = applyLockedPowerUp(match, mobileTabState.lockedPowerUpA);
  match = advanceStandaloneAi(match, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
  mobileTabState.source = "standalone";
  mobileTabState.standaloneMatch = match;
  mobileTabState.standaloneDraft = null;
  mobileTabState.standaloneAiDeckIds = [];
  mobileTabState.standaloneLabel = withBench
    ? "Draft Bo7 + Bench/Sub"
    : `Blind Draft Bo${deckSize}`;
  clearMobileScopeState("standalone");
  markMobilePhaseTransition(250);
}

function renderHudHtml(view, showingResult, resultRecord, clashStatRevealed = true) {
  if (view.phase === "arrange_deck") {
    const totalTier = view.ownHandChemistrySummary?.totalTier || 0;
    const maxTier = view.ownHandChemistrySummary?.maxPossibleTier || view.deckSize * 3;
    const pillClass = totalTier > 0 ? "bm-hud-pill bm-hud-pill-ok" : "bm-hud-pill";
    return `
      <div class="bm-hud">
        <span class="bm-hud-score">Arrange Deck</span>
        <span class="bm-hud-round">Bo${view.deckSize} · ${esc(view.pool)}</span>
        <span class="${pillClass}">Chem ${totalTier}/${maxTier}</span>
      </div>
    `;
  }

  if (view.phase === "choose_powerup") {
    const oppTxt = view.opponentPowerUpPicked ? "AI Ready" : "AI Choosing";
    return `
      <div class="bm-hud">
        <span class="bm-hud-score">Power-Up Draft</span>
        <span class="bm-hud-round">Pick 1 of 2</span>
        <span class="bm-hud-pill">${esc(oppTxt)}</span>
      </div>
    `;
  }

  const score = showingResult && resultRecord
    ? clashStatRevealed
      ? resultRecord.scoreAfter
      : {
          A: resultRecord.scoreAfter.A - (resultRecord.winner === "A" ? 1 : 0),
          B: resultRecord.scoreAfter.B - (resultRecord.winner === "B" ? 1 : 0),
        }
    : view.score;
  const roundNum = showingResult && resultRecord
    ? resultRecord.roundNumber
    : view.currentRound?.roundNumber || view.resolvedRoundNumber;

  let pillClass = "bm-hud-pill";
  let pillText = "Ready";
  if (showingResult && resultRecord) {
    if (!clashStatRevealed) {
      pillText = "Revealing...";
    } else if (resultRecord.winner === "A") {
      pillClass += " bm-hud-pill-ok";
      pillText = "Round Won";
    } else if (resultRecord.winner === "B") {
      pillClass += " bm-hud-pill-warn";
      pillText = "Round Lost";
    } else {
      pillClass += " bm-hud-pill-warn";
      pillText = "Tie · Returned";
    }
  } else if (view.phase === "finished") {
    pillClass += view.winner === "A" ? " bm-hud-pill-ok" : " bm-hud-pill-warn";
    pillText = view.winner === "A" ? "Match Won" : view.winner === "B" ? "Match Lost" : "Draw";
  } else if (view.consecutiveDraws > 0) {
    pillClass += " bm-hud-pill-warn";
    pillText = view.currentRound?.guaranteedWinnerMode ? "Must Win" : `Tie ×${view.consecutiveDraws}`;
  } else if (view.phase === "choose_category") {
    pillText = "Pick Category";
  } else if (view.phase === "select_cards") {
    pillText = view.currentRound?.isAutoDraw ? "Auto Category" : "Pick Card";
  }

  return `
    <div class="bm-hud">
      <span class="bm-hud-score">You ${score.A} – ${score.B} Opp</span>
      <span class="bm-hud-round">R${roundNum} / Bo${view.deckSize}</span>
      <span class="${pillClass}">${esc(pillText)}</span>
    </div>
  `;
}

function formatPowerUpScopeLabel(scope) {
  if (scope === "own_pick") return "Own Pick";
  if (scope === "opp_pick") return "Opp Pick";
  return "Any Turn";
}

function formatPowerUpPhaseLabel(phase) {
  if (phase === "before_category") return "Before Cat";
  if (phase === "after_category") return "After Cat";
  return "Any Phase";
}

function formatPowerUpTimingSentence(turnScope, categoryPhase) {
  if (turnScope === "own_pick") {
    if (categoryPhase === "before_category") return "Playable before choosing own category.";
    if (categoryPhase === "after_category") return "Playable after choosing own category.";
  } else if (turnScope === "opp_pick") {
    if (categoryPhase === "after_category") return "Playable when opponent has chosen category.";
    if (categoryPhase === "before_category") return "Playable before opponent chooses category.";
  } else {
    if (categoryPhase === "before_category") return "Playable before category is chosen.";
    if (categoryPhase === "after_category") return "Playable after category is chosen.";
  }
  return "Playable at any time.";
}

function formatBucketLabel(bucket) {
  return bucket === "defence" ? "Defence / Team" : "Attack / Scoring";
}

function renderPowerUpArmArena(match, view, cardsData, scope, styledCards) {
  const id = (view.ownPowerUps || [])[0];
  if (!id) return "";
  const def = getPowerUpDef(id);
  if (!def) return "";
  const check = canActivatePowerUp(match, "A", id, {}, cardsData);
  const errHtml = scope.powerUpError
    ? `<div class="bm-pu-arm-reason">${esc(scope.powerUpError)}</div>`
    : "";
  const timingHtml = !check.ok
    ? `<div class="bm-pu-arm-timing">${esc(formatPowerUpTimingSentence(def.turnScope, def.categoryPhase))}</div>`
    : "";
  const reasonHtml = !check.ok && check.reason
    ? `<div class="bm-pu-arm-reason">${esc(check.reason)}</div>`
    : "";
  const playBtn = check.ok
    ? `<button type="button" class="primary bm-pu-arm-btn" data-bm-action="pu-arm-confirm">Play</button>`
    : "";
  return `
    <div class="bm-pu-arm-card ${styledCards ? "is-styled" : ""}" role="group" aria-label="${esc(def.name)}">
      ${renderPowerUpIconHtml(id, "bm-pu-icon-arm")}
      <div class="bm-pu-arm-title">${esc(def.name)}</div>
      <div class="bm-pu-arm-desc">${esc(def.description)}</div>
      ${timingHtml}
      ${reasonHtml}
      ${errHtml}
      <div class="bm-pu-arm-actions">
        <button type="button" class="bm-pu-arm-btn bm-pu-arm-cancel" data-bm-action="pu-arm-cancel">Cancel</button>
        ${playBtn}
      </div>
    </div>
  `;
}

function renderPowerUpTargetArena(view, cardsById, scope, revealOwnStats, styledCards) {
  const t = scope.powerUpTarget;
  if (!t?.id) return "";
  const hand = view.ownHand || [];
  const errHtml = scope.powerUpError
    ? `<div class="bm-pu-arm-reason">${esc(scope.powerUpError)}</div>`
    : "";

  if (t.id === "bomb_squad") {
    const lostIds = view.lostCards?.A || [];
    if (lostIds.length === 1 && !t.lostCardId) {
      t.lostCardId = lostIds[0];
    } else if (t.lostCardId && !lostIds.includes(t.lostCardId)) {
      t.lostCardId = lostIds.length === 1 ? lostIds[0] : "";
    }
    const promptTxt = t.lostCardId ? "Select card" : "Select lost card";
    const lostCardsHtml = lostIds.map((id) => {
      const card = cardsById.get(id);
      if (!card) return "";
      const sel = id === t.lostCardId;
      if (styledCards) {
        return renderMiniCardTopHtml(card, getCardDesignOpts(card), {
          selected: sel,
          isStatic: false,
          chemTier: 0,
          chemPct: 0,
          dataAttr: `data-pu-lost-card="${esc(id)}"`,
          forceRect: true,
          fullName: true,
        });
      }
      return `
        <button type="button" class="bm-hand-card bm-pu-lost-btn ${sel ? "bm-hand-card-staged" : ""}" data-pu-lost-card="${esc(id)}">
          <span class="bm-hand-vname">${esc(card.name)}</span>
        </button>
      `;
    }).join("");
    return `
      <div class="bm-pu-target-arena">
        <div class="bm-pu-target-bar">
          <span>${esc(promptTxt)}</span>
          <button type="button" class="bm-pu-target-x" data-bm-action="pu-target-cancel" aria-label="Cancel">×</button>
        </div>
        ${errHtml}
        <div class="bm-pu-lost-row">${lostCardsHtml}</div>
      </div>
    `;
  }

  if (t.id === "double_pit") {
    const playedIdx = t.playedCardId ? hand.findIndex((c) => c.id === t.playedCardId) : -1;
    if (playedIdx >= 1) {
      const playedCard = hand[playedIdx];
      const leftCard = hand[playedIdx - 1];
      const usesTag = `<div class="bm-pu-dp-tag">Uses ${esc(leftCard?.name || "Left")}</div>`;
      if (styledCards) {
        const chemTier = playedCard.activeChemistry?.tier || 0;
        const chemPct = Math.round((playedCard.activeChemistry?.pct || 0) * 100);
        const footerHtml = formatBattleFooterHtml(playedCard, `${chemTier}/3 (+${chemPct}%)`, chemTier);
        const cardHtml = renderCardHtml(playedCard, getCardDesignOpts(playedCard), {
          compact: false,
          hideStats: !revealOwnStats,
          footerHtml,
          cardClass: "bm-battle-full-card",
          wrapClass: "bm-battle-card-wrap",
        });
        return `
          <div class="bm-staged-wrap bm-staged-wrap-styled">
            <div class="bm-pu-target-bar">
              <span>${esc(`Uses ${leftCard?.name || "Left"}`)}</span>
              <button type="button" class="bm-pu-target-x" data-bm-action="pu-target-cancel" aria-label="Cancel">×</button>
            </div>
            ${errHtml}
            <button type="button" class="bm-staged-styled-btn" data-bm-action="pu-dp-submit" title="Tap card again to play">
              ${cardHtml}
            </button>
          </div>
        `;
      }
      return `
        <div class="bm-staged-wrap">
          <div class="bm-pu-target-bar">
            <span>${esc(`Uses ${leftCard?.name || "Left"}`)}</span>
            <button type="button" class="bm-pu-target-x" data-bm-action="pu-target-cancel" aria-label="Cancel">×</button>
          </div>
          ${errHtml}
          <button type="button" class="bm-staged-card" data-bm-action="pu-dp-submit">
            <div class="bm-staged-name">${esc(playedCard.name)}</div>
            <div class="bm-badge-row">${formatRoleBadges(playedCard)}</div>
            ${usesTag}
            <div class="bm-submit-cue">Tap card again to submit</div>
          </button>
        </div>
      `;
    }
    return `
      <div class="bm-pu-target-arena">
        <div class="bm-pu-target-bar">
          <span>Select card</span>
          <button type="button" class="bm-pu-target-x" data-bm-action="pu-target-cancel" aria-label="Cancel">×</button>
        </div>
        ${errHtml}
      </div>
    `;
  }

  return `
    <div class="bm-pu-target-arena">
      <div class="bm-pu-target-bar">
        <span>Select card</span>
        <button type="button" class="bm-pu-target-x" data-bm-action="pu-target-cancel" aria-label="Cancel">×</button>
      </div>
      ${errHtml}
    </div>
  `;
}

function renderTimeoutPickerArena(view, statMeta, styledCards) {
  const pt = view.currentRound?.pendingTimeout;
  if (!pt) return "";
  const opts = pt.options || [];
  const renderBtn = (key) => {
    if (!key) return "";
    const meta = statMeta[key] || { label: key, bucket: "attack", direction: "higher" };
    const bucket = formatBucketLabel(meta.bucket);
    const dir = meta.direction === "lower" ? "Lower wins" : "Higher wins";
    return `
      <button type="button" class="bm-cat-btn bm-timeout-btn" data-timeout-cat="${esc(key)}">
        <span class="bm-cat-btn-title">${esc(meta.label)}</span>
        ${styledCards ? "" : `<span class="bm-cat-btn-meta">${esc(bucket)} · ${esc(dir)}</span>`}
      </button>
    `;
  };
  return `
    <div class="bm-cat-choices bm-timeout-choices">
      <div class="bm-pu-target-bar"><span>Select category</span></div>
      ${renderBtn(opts[0])}
      <div class="bm-or-sep">Or</div>
      ${renderBtn(opts[1])}
    </div>
  `;
}

function renderOneFiveTeamPickerArena(view, cardsById, statMeta, chemistryData, config, revealOwnStats, styledCards) {
  const pending = view.currentRound?.pendingOneFiveTeam;
  if (!pending) return "";
  const offerCards = (pending.offerCardIds || []).map((id) => cardsById.get(id)).filter(Boolean);
  const header = `<div class="bm-pu-target-bar"><span>Select card</span></div>`;

  if (styledCards) {
    const cardsHtml = offerCards.map((raw) => {
      const card = sanitizeCard(raw, { revealStats: revealOwnStats });
      const cardMarkup = renderCardHtml(card, getCardDesignOpts(card), {
        compact: true,
        hideStats: !revealOwnStats,
        footerHtml: "",
        cardClass: "bm-draft-cl-card",
      });
      return `
        <button type="button" class="bm-draft-styled-btn" data-onefive-pick="${esc(card.id)}" title="Pick ${esc(card.name)}">
          ${cardMarkup}
        </button>
      `;
    }).join("");
    return `
      <div class="bm-draft-list bm-onefive-arena">
        ${header}
        <div class="bm-draft-grid bm-draft-grid-2">${cardsHtml}</div>
      </div>
    `;
  }

  const offersHtml = offerCards.map((raw) => {
    const card = sanitizeCard(raw, { revealStats: revealOwnStats });
    const otherHand = (view.ownHand || []).filter((c) => c.id !== pending.targetCardId);
    const ov = getCardChemistryOverview(raw, [...otherHand, raw], statMeta, chemistryData, config);
    const chemTier = ov?.tier || 0;
    const chemTxt = chemTier > 0 ? `${chemTier}/3 (+${Math.round((ov.pct || 0) * 100)}%)` : "0/3";
    return `
      <button type="button" class="bm-draft-card" data-onefive-pick="${esc(card.id)}">
        <div class="bm-draft-card-head">
          <span class="bm-draft-card-name">${esc(card.name)}</span>
          <span class="muted" style="font-size:11px;">Tap to pick</span>
        </div>
        <div class="bm-badge-row">${formatRoleBadges(card)}</div>
        <div class="muted" style="font-size:11px;">Slot chem: ${esc(chemTxt)}</div>
      </button>
    `;
  }).join("");

  return `<div class="bm-draft-list bm-onefive-arena">${header}${offersHtml}</div>`;
}

function formatClashPowerUpSidePill(used, sideRecord, sideClass, cardsById) {
  if (!used?.id) return "";
  const def = getPowerUpDef(used.id);
  const icon = renderPowerUpIconHtml(used.id, "bm-pu-icon-xs");
  let label = def?.name || used.id;
  let extraCls = sideClass;
  if (used.id === "vk" && sideRecord?.vk) {
    label = `VK ${sideRecord.vk.label}: ${fmtStat(sideRecord.vk.before)}→${fmtStat(sideRecord.vk.after)}`;
    extraCls += " bm-pu-pill-vk";
  } else if (used.id === "vuvuzela") {
    label = "Vuvuzela (0% chem)";
    extraCls += " bm-pu-pill-warn";
  } else if (used.id === "double_pit") {
    const donorName = used.donorCardId ? (cardsById?.get(used.donorCardId)?.name || "left") : "left";
    label = `Double Pit (${donorName})`;
  } else if (used.id === "mirror_blocking") {
    label = "Mirror";
  } else if (used.id === "one_team_one_dream") {
    label = "1T1D";
  } else if (used.id === "reverse_social") {
    label = "Reverse Social";
    extraCls += " bm-pu-pill-rev";
  } else if (used.id === "empty_vessel") {
    label = "Empty Vessel";
  }
  return `<span class="bm-clash-pu-pill ${extraCls}">${icon}<span>${esc(label)}</span></span>`;
}

function renderClashPowerUpBarHtml(record, cardsById) {
  if (!record) return "";
  const badges = [];
  const pillA = formatClashPowerUpSidePill(record.powerUpsUsed?.A, record.A, "bm-pu-pill-you", cardsById);
  const pillB = formatClashPowerUpSidePill(record.powerUpsUsed?.B, record.B, "bm-pu-pill-opp", cardsById);
  if (pillA) badges.push(pillA);
  if (pillB) badges.push(pillB);

  if (badges.length === 0) return "";
  return `<div class="bm-clash-pu-bar">${badges.join("")}</div>`;
}

function renderOpponentRowHtml(view, showingResult, resultRecord, styledCards = false, scope = null) {
  let count = view.opponentHandCount;
  let hasLocked = !showingResult && view.phase === "select_cards" && view.currentRound?.picks?.B === "LOCKED";

  if (showingResult && resultRecord) {
    count = Math.max(0, view.opponentHandCount);
    hasLocked = false;
  }

  const scoreSheet = !showingResult ? view.currentRound?.intel?.scoreSheet : null;
  const goq = !showingResult ? view.currentRound?.intel?.gameOfQuestions : null;
  const goqUnit = goq?.category ? formatStatUnit(goq.category) : "";
  const isExchangeTargetMode = !showingResult && scope?.powerUpTarget?.id === "exchange_student";
  const ownLen = (view.ownHand || []).length;

  const cards = [];
  for (let i = 0; i < count; i += 1) {
    const isNudged = hasLocked && i === count - 1;
    const ssItem = Array.isArray(scoreSheet) ? scoreSheet[i] : null;
    const isGoq = Boolean(isNudged && goq);
    const isExchangeable = isExchangeTargetMode && i < ownLen;

    const clsParts = ["bm-opp-card"];
    if (isNudged) clsParts.push("bm-opp-card-locked");
    if (ssItem) clsParts.push("is-score-sheet");
    if (isGoq) clsParts.push("is-goq-revealed");
    if (isExchangeable) clsParts.push("is-pu-targetable");

    const title = ssItem
      ? `${ssItem.name} (${ssItem.tier} · T${ssItem.chemTier})`
      : isGoq
        ? `Locked: ${fmtStat(goq.battleScore)}${goqUnit} · T${goq.chemTier}`
        : isNudged
          ? "Opponent locked a card"
          : "Opponent card";

    const innerParts = [];
    if (ssItem) {
      innerParts.push(
        `<span class="bm-opp-ss-name">${esc(ssItem.name)}</span><span class="bm-opp-ss-meta">T${esc(ssItem.chemTier)}</span>`
      );
    }
    if (isGoq) {
      innerParts.push(
        `<span class="bm-opp-goq-badge"><span class="bm-opp-goq-score">${esc(fmtStat(goq.battleScore))}${esc(goqUnit)}</span><span class="bm-opp-goq-chem">T${esc(goq.chemTier)}</span></span>`
      );
    }
    const innerHtml = innerParts.join("");

    if (isExchangeable) {
      cards.push(
        `<button type="button" class="${clsParts.join(" ")}" data-opp-slot="${i}" title="${esc(title)}">${innerHtml}</button>`
      );
    } else if (ssItem) {
      const isZoomed = scope?.scoreSheetZoomIdx === i;
      cards.push(
        `<button type="button" class="${clsParts.join(" ")} is-ss-tappable${isZoomed ? " is-ss-zoomed" : ""}" data-ss-idx="${i}" title="${esc(title)}">${innerHtml}</button>`
      );
    } else {
      cards.push(
        `<div class="${clsParts.join(" ")}" title="${esc(title)}">${innerHtml}</div>`
      );
    }
  }

  let ssZoomHtml = "";
  if (
    Array.isArray(scoreSheet) &&
    scope?.scoreSheetZoomIdx !== null &&
    scope?.scoreSheetZoomIdx !== undefined &&
    scoreSheet[scope.scoreSheetZoomIdx]
  ) {
    const z = scoreSheet[scope.scoreSheetZoomIdx];
    ssZoomHtml = `
      <div class="bm-opp-ss-zoom" role="status" aria-live="polite">
        <span class="bm-opp-ss-zoom-name">${esc(z.name)}</span>
        <span class="bm-opp-ss-zoom-meta">${esc(z.tier || "Card")} · Chem T${esc(z.chemTier ?? 0)}</span>
      </div>
    `;
  }

  const catHidden = !showingResult && Boolean(view.currentRound?.categoryHidden);
  const catKey = showingResult && resultRecord
    ? resultRecord.category
    : catHidden
      ? null
      : view.currentRound?.category || null;
  const catLabel = showingResult && resultRecord
    ? resultRecord.categoryLabel
    : catKey
      ? view.statMeta?.[catKey]?.label || catKey
      : null;

  let catBarHtml = "";
  if (view.phase === "arrange_deck") {
    if (!styledCards) {
      const oppReady = view.arrangeLocks?.B ? "Opponent ready" : "Opponent arranging";
      catBarHtml = `
        <div class="bm-cat-bar">
          Pre-Battle Row <span class="bm-cat-sub">(${esc(oppReady)} · Stats Hidden)</span>
        </div>
      `;
    }
  } else if (view.phase === "choose_powerup") {
    if (!styledCards) {
      const oppReady = view.opponentPowerUpPicked ? "Opponent picked" : "Opponent choosing";
      catBarHtml = `
        <div class="bm-cat-bar">
          Power-Up Draft <span class="bm-cat-sub">(${esc(oppReady)} · 1 per match)</span>
        </div>
      `;
    }
  } else if (catHidden) {
    const bucketTxt = formatBucketLabel(view.currentRound?.categoryBucket);
    catBarHtml = `
      <div class="bm-cat-bar bm-cat-bar-hidden">
        ${esc(bucketTxt)} <span class="bm-cat-sub">(Stat Hidden)</span>
      </div>
    `;
  } else if (catLabel) {
    const effDir = showingResult && resultRecord
      ? (resultRecord.effectiveDirection || view.statMeta?.[catKey]?.direction || "higher")
      : (view.currentRound?.effectiveDirection || view.statMeta?.[catKey]?.direction || "higher");
    const dir = effDir === "lower" ? "Lower wins" : "Higher wins";
    const tieTag = (showingResult ? resultRecord?.isTiebreaker : view.currentRound?.isTiebreaker)
      ? " · Tiebreaker"
      : "";
    const revTag = (showingResult ? resultRecord?.reverseSocial : view.currentRound?.reverseSocial)
      ? " · ⇄ Rev · N/A wins"
      : "";
    catBarHtml = `
      <div class="bm-cat-bar">
        ${esc(catLabel)} <span class="bm-cat-sub">(${esc(dir)}${esc(tieTag)}${esc(revTag)})</span>
      </div>
    `;
  }

  const oppRowHtml = `<div class="bm-opp-row">${cards.join("") || '<span class="muted">No cards left</span>'}</div>`;
  return `
    <div class="bm-opp-area">
      ${styledCards ? `${catBarHtml}${oppRowHtml}${ssZoomHtml}` : `${oppRowHtml}${ssZoomHtml}${catBarHtml}`}
    </div>
  `;
}

function renderPowerUpDraftArena(view, styledCards = false) {
  const offers = view.ownPowerUpOffers || [];
  const cardsHtml = offers
    .map((id) => {
      const def = getPowerUpDef(id);
      if (!def) return "";
      const timingSentence = formatPowerUpTimingSentence(def.turnScope, def.categoryPhase);
      return `
        <button type="button" class="bm-pu-draft-card" data-choose-powerup="${esc(id)}">
          ${renderPowerUpIconHtml(id, "bm-pu-icon-draft")}
          <div class="bm-pu-draft-body">
            <div class="bm-pu-draft-title">${esc(def.name)}</div>
            <div class="bm-pu-draft-timing">${esc(timingSentence)}</div>
            <div class="bm-pu-draft-desc">${esc(def.description)}</div>
          </div>
        </button>
      `;
    })
    .join("");

  return `
    <div class="bm-pu-draft-arena">
      <div class="bm-pu-draft-head">${styledCards ? "PICK 1 POWER-UP" : "Choose Your Power-Up (1 of 2 · 1 per match)"}</div>
      <div class="bm-pu-draft-grid">${cardsHtml}</div>
    </div>
  `;
}

function renderCategoryChoiceArena(view, statMeta, styledCards = false) {
  const opts = view.currentRound?.categoryOptions || [];
  const optA = opts[0];
  const optB = opts[1];
  const renderBtn = (key) => {
    if (!key) return "";
    const meta = statMeta[key] || { label: key, bucket: "attack", direction: "higher" };
    const bucket = meta.bucket === "defence" ? "Defence / Team" : "Attack / Scoring";
    const dir = meta.direction === "lower" ? "Lower wins" : "Higher wins";
    return `
      <button type="button" class="bm-cat-btn" data-choose-cat="${esc(key)}">
        <span class="bm-cat-btn-title">${esc(meta.label)}</span>
        ${styledCards ? "" : `<span class="bm-cat-btn-meta">${esc(bucket)} · ${esc(dir)}</span>`}
      </button>
    `;
  };

  return `
    <div class="bm-cat-choices">
      ${styledCards ? "" : '<div class="bm-cat-prompt">Your Turn — Choose Category</div>'}
      ${renderBtn(optA)}
      <div class="bm-or-sep">Or</div>
      ${renderBtn(optB)}
    </div>
  `;
}

function formatEraText(card) {
  if (!card) return "";
  const eras = Array.isArray(card.seasons) && card.seasons.length > 0 ? card.seasons : [card.season];
  if (eras.length > 1) return `${eras.length} Seasons`;
  return card.season || eras[0] || "";
}

function formatBattleFooterHtml(card, chemText, chemTier = 0) {
  const era = formatEraText(card);
  const gkTag = card?.isGK ? `<span class="cl-bf-gk">${card.isHybridGK ? "GK/O" : "GK"}</span>` : "";
  const chemCls = chemTier >= 2 ? "cl-bf-chem-ok" : chemTier === 1 ? "cl-bf-chem-dim" : "";
  return `
    <span class="cl-bf-era" title="${esc(era)}">${esc(era)}${gkTag}</span>
    <span class="cl-bf-chem ${chemCls}" title="${esc(chemText)}">${esc(chemText)}</span>
  `;
}

function getHandCardChemSummary(card) {
  const c = card?.chemistry || card?.activeChemistry || card?.chemistryOverview;
  return {
    tier: c?.tier || 0,
    pct: c?.pct || 0,
    talismanBonusPts: c?.talismanBonusPts || 0,
    isTalisman: Boolean(card?.isCaptainCard),
    reason: c?.reason || "No active link in hand",
    partnerName: c?.partnerName || null,
  };
}

function buildReceivedChemLines(card) {
  const c = card?.chemistry || card?.activeChemistry || card?.chemistryOverview;
  const lines = [];
  if ((c?.leftPts || 0) > 0 && c?.leftEdge?.leftName) {
    lines.push(`Left: +${c.leftPts} from ${c.leftEdge.leftName} (${c.leftEdge.reason})`);
  }
  if ((c?.rightPts || 0) > 0 && c?.rightEdge?.rightName) {
    lines.push(`Right: +${c.rightPts} from ${c.rightEdge.rightName} (${c.rightEdge.reason})`);
  }
  if ((c?.talismanBonusPts || 0) > 0 && Array.isArray(c?.talismanSources)) {
    for (const src of c.talismanSources) {
      lines.push(`Talisman Aura: +1 from ${src.name} (${src.season} ${src.team})`);
    }
  }
  return lines;
}

function renderArrangeCenterArena(view, scope, styledCards) {
  const hand = view.ownHand || [];
  const selected = hand.find((c) => c.id === scope.arrangeSelectedId) || null;

  if (!selected) {
    if (styledCards) return "";
    return `
      <div class="bm-staged-wrap">
        <div class="bm-staged-empty">
          <strong>Drag cards below to reorder</strong>
          <span>Tap any card to inspect the chemistry it is receiving.</span>
        </div>
      </div>
    `;
  }

  const chem = getHandCardChemSummary(selected);
  const pct = Math.round(chem.pct * 100);
  const receivedLines = buildReceivedChemLines(selected);
  const receivedHtml = `
    <div class="bm-received-chem-box">
      <div class="bm-received-chem-head">
        <span>Incoming Chemistry</span>
        <span class="badge ${chem.tier >= 2 ? "badge-ok" : chem.tier === 1 ? "badge-warn" : ""}">${chem.tier}/3 (+${pct}%)</span>
      </div>
      <div class="bm-received-chem-items">
        ${receivedLines.length > 0
          ? receivedLines.map((l) => `<div>• ${esc(l)}</div>`).join("")
          : `<div class="muted">No incoming chemistry links yet.</div>`}
      </div>
    </div>
  `;

  if (styledCards) {
    const opts = getCardDesignOpts(selected);
    const chemShort = `${chem.tier}/3 (+${pct}%)`;
    const footerHtml = formatBattleFooterHtml(selected, chemShort, chem.tier);
    const cardHtml = renderCardHtml(selected, opts, {
      compact: false,
      hideStats: true,
      footerHtml,
      cardClass: "bm-battle-full-card",
      wrapClass: "bm-battle-card-wrap",
    });

    return `
      <div class="bm-staged-wrap bm-staged-wrap-styled">
        <button type="button" class="bm-staged-styled-btn" data-bm-action="dismiss-arrange-card" title="Tap to close preview">
          ${cardHtml}
        </button>
      </div>
    `;
  }

  return `
    <div class="bm-staged-wrap">
      <button type="button" class="bm-staged-card" data-bm-action="dismiss-arrange-card">
        <div class="bm-staged-name">${esc(selected.name)}</div>
        <div class="bm-badge-row">${formatRoleBadges(selected)}</div>
        <div class="muted" style="font-size:11px;">Stats hidden during arrange</div>
      </button>
      ${receivedHtml}
    </div>
  `;
}

function renderSelectCardArena(view, statMeta, scope, revealOwnStats, styledCards) {
  const staged = view.ownHand.find((c) => c.id === scope.stagedCardId) || null;
  if (!staged) {
    if (styledCards) {
      return "";
    }
    const oppLocked = view.currentRound?.picks?.B === "LOCKED";
    return `
      <div class="bm-staged-wrap">
        <div class="bm-staged-empty">
          <strong>Tap a card below to stage</strong>
          <span>Tap the staged card again to lock it in.</span>
          ${oppLocked ? '<span class="badge badge-warn">Opponent has locked</span>' : ""}
        </div>
      </div>
    `;
  }

  const catHidden = Boolean(view.currentRound?.categoryHidden);
  const catKey = catHidden ? null : view.currentRound?.category;
  const hasBucsPlayApp = Boolean(view.currentRound?.intel?.bucsPlayApp) && !catHidden && Boolean(catKey);
  const isChairman = (view.chairmanCardIds?.A || []).includes(staged.id);
  const chairmanTag = isChairman ? `<span class="bm-chairman-badge">★ Chairman</span>` : "";
  const chemLine = formatActiveChemLine(staged.activeChemistry);

  if (styledCards) {
    const opts = getCardDesignOpts(staged);
    const chemTier = staged.activeChemistry?.tier || 0;
    const chemPct = Math.round((staged.activeChemistry?.pct || 0) * 100);
    const chemShort = `${chemTier}/3 (+${chemPct}%)`;
    const footerHtml = formatBattleFooterHtml(staged, chemShort, chemTier);
    const cardHtml = renderCardHtml(staged, opts, {
      compact: false,
      hideStats: !revealOwnStats,
      footerHtml,
      cardClass: "bm-battle-full-card",
      wrapClass: "bm-battle-card-wrap",
    });
    const statLabel = catKey ? (statMeta[catKey]?.label || catKey) : "";
    const unit = catKey ? formatStatUnit(catKey) : "";
    const showActivePill = (revealOwnStats && staged.stats && catKey) || hasBucsPlayApp;
    const rawVal = hasBucsPlayApp ? staged.revealedActiveRaw : staged.stats?.[catKey];
    const devStatPill = showActivePill
      ? `<div class="bm-stat-preview bm-stat-preview-styled">${hasBucsPlayApp && !revealOwnStats ? "BUCS App · " : ""}${esc(statLabel)}: <strong>${esc(fmtStat(rawVal))}${esc(unit)}</strong> &rarr; <strong>${esc(fmtStat(staged.activeBattle?.battleScore))}${esc(unit)}</strong></div>`
      : "";

    return `
      <div class="bm-staged-wrap bm-staged-wrap-styled">
        ${chairmanTag}
        <button type="button" class="bm-staged-styled-btn" data-bm-action="submit-staged" title="Tap card again to submit">
          ${cardHtml}
        </button>
        ${devStatPill}
      </div>
    `;
  }

  const unit = catKey ? formatStatUnit(catKey) : "";
  const statRow = !catHidden && catKey && ((revealOwnStats && staged.stats) || hasBucsPlayApp)
    ? `<div class="bm-stat-preview">${hasBucsPlayApp && !revealOwnStats ? "BUCS Play App" : "Dev Stat"} (${esc(statMeta[catKey]?.label || catKey)}): <strong>${esc(fmtStat(hasBucsPlayApp ? staged.revealedActiveRaw : staged.stats[catKey]))}${esc(unit)}</strong> &rarr; Battle <strong>${esc(fmtStat(staged.activeBattle?.battleScore))}${esc(unit)}</strong></div>`
    : `<div class="muted" style="font-size:11px;">${catHidden ? "Stat hidden (Empty Vessel)" : "Stats hidden (club knowledge mode)"}</div>`;

  return `
    <div class="bm-staged-wrap">
      <button type="button" class="bm-staged-card" data-bm-action="submit-staged">
        <div class="bm-staged-name">${esc(staged.name)} ${chairmanTag}</div>
        <div class="bm-badge-row">${formatRoleBadges(staged)}</div>
        <div class="bm-chem-box">${chemLine}</div>
        ${statRow}
        <div class="bm-submit-cue">Tap card again to submit</div>
      </button>
      <button type="button" class="bm-unstage-btn" data-bm-action="unstage">Cancel selection</button>
    </div>
  `;
}

function renderResultArena(record, statMeta, isMatchFinished, styledCards, cardsById, clashStatRevealed = true) {
  const oppWon = record.winner === "B";
  const youWon = record.winner === "A";
  const isTie = record.winner === "tie";

  const tieNote = record.antiStallTiebreakStat
    ? `<div class="bm-tiebreak-note">2-draw anti-stall tiebreak via ${esc(statMeta[record.antiStallTiebreakStat]?.label || record.antiStallTiebreakStat)}</div>`
    : isTie
      ? `<div class="bm-tiebreak-note">Tie — both cards returned to hand</div>`
      : "";

  const catMeta = statMeta[record.category] || {};
  const effDir = record.effectiveDirection || catMeta.direction || "higher";
  const puBarHtml = renderClashPowerUpBarHtml(record, cardsById);

  if (styledCards) {
    const oppFull = cardsById?.get(record.B.cardId || record.B.id) || record.B;
    const youFull = cardsById?.get(record.A.cardId || record.A.id) || record.A;
    const statLabel = record.categoryLabel || catMeta.label || record.category;
    const isLowerWins = effDir === "lower";

    const statUnit = formatStatUnit(record.category);
    const oppChemPctVal = record.B.effectiveChemPct !== undefined ? record.B.effectiveChemPct : (record.B.chem?.pct || 0);
    const youChemPctVal = record.A.effectiveChemPct !== undefined ? record.A.effectiveChemPct : (record.A.chem?.pct || 0);
    const oppCardHtml = renderClashCardHtml(oppFull, getCardDesignOpts(oppFull), {
      sideLabel: "Opponent",
      outcome: isTie ? "tie" : oppWon ? "win" : "lose",
      statLabel,
      rawStat: record.B.rawStat,
      chemPct: Math.round(oppChemPctVal * 100),
      chemPartner: record.B.vuvuzelaBlocked ? "Vuvuzela 0%" : (record.B.chem?.partnerName || ""),
      battleScore: record.B.battleScore,
      isLowerWins,
      revealStat: clashStatRevealed,
      statUnit,
    });

    const youCardHtml = renderClashCardHtml(youFull, getCardDesignOpts(youFull), {
      sideLabel: "Your Card",
      outcome: isTie ? "tie" : youWon ? "win" : "lose",
      statLabel,
      rawStat: record.A.rawStat,
      chemPct: Math.round(youChemPctVal * 100),
      chemPartner: record.A.vuvuzelaBlocked ? "Vuvuzela 0%" : (record.A.chem?.partnerName || ""),
      battleScore: record.A.battleScore,
      isLowerWins,
      revealStat: clashStatRevealed,
      statUnit,
    });

    const interactiveAttrs = clashStatRevealed
      ? `data-bm-action="next-round" role="button" tabindex="0" style="cursor:pointer;" title="Tap to continue" aria-live="polite"`
      : `aria-live="polite"`;

    const resolveCls = clashStatRevealed
      ? isTie
        ? " bm-clash-resolved bm-clash-tied"
        : youWon
          ? " bm-clash-resolved bm-clash-you-won"
          : " bm-clash-resolved bm-clash-opp-won"
      : "";

    const skipCueHtml = clashStatRevealed
      ? `
        <div class="bm-clash-skip-cue" aria-hidden="true">
          <span class="bm-clash-skip-text">Tap to skip</span>
          <span class="bm-clash-skip-track"><span class="bm-clash-skip-fill"></span></span>
        </div>
      `
      : "";

    return `
      <div class="bm-clash-stack bm-clash-stack-styled${resolveCls}" ${interactiveAttrs}>
        ${clashStatRevealed ? puBarHtml : ""}
        ${oppCardHtml}
        ${youCardHtml}
        ${clashStatRevealed ? tieNote : ""}
        ${skipCueHtml}
      </div>
    `;
  }

  const oppCls = isTie ? "bm-result-tie" : oppWon ? "bm-result-win" : "bm-result-lose";
  const youCls = isTie ? "bm-result-tie" : youWon ? "bm-result-win" : "bm-result-lose";

  const oppBadge = isTie
    ? `<span class="badge badge-warn">TIE</span>`
    : oppWon
      ? `<span class="badge badge-ok">WIN</span>`
      : `<span class="badge badge-err">LOST</span>`;

  const youBadge = isTie
    ? `<span class="badge badge-warn">TIE</span>`
    : youWon
      ? `<span class="badge badge-ok">WIN</span>`
      : `<span class="badge badge-err">LOST</span>`;

  return `
    <div class="bm-clash-stack" data-bm-action="next-round" role="button" tabindex="0" style="cursor:pointer;" title="Tap either card for ${isMatchFinished ? "Match Summary" : "Next Round"}">
      ${puBarHtml}
      <div class="bm-result-card ${oppCls}">
        <div class="bm-result-head">
          <span class="bm-result-who">Opponent</span>
          ${oppBadge}
        </div>
        <div class="bm-result-name">${esc(record.B.name)}</div>
        <div class="bm-result-meta">${esc(record.B.tier)} · ${esc(record.B.season)} · ${esc(record.B.team)}${record.B.isGK ? " · GK" : ""}</div>
        ${!isTie && !oppWon ? `<div class="bm-cracked-bar">CRACKED</div>` : ""}
        <div class="bm-stat-line">${formatResultBreakdown(record.B, record.category, statMeta, effDir)}</div>
      </div>

      <div class="bm-result-card ${youCls}">
        <div class="bm-result-head">
          <span class="bm-result-who">Your Card</span>
          ${youBadge}
        </div>
        <div class="bm-result-name">${esc(record.A.name)}</div>
        <div class="bm-result-meta">${esc(record.A.tier)} · ${esc(record.A.season)} · ${esc(record.A.team)}${record.A.isGK ? " · GK" : ""}</div>
        ${!isTie && !youWon ? `<div class="bm-cracked-bar">CRACKED</div>` : ""}
        <div class="bm-stat-line">${formatResultBreakdown(record.A, record.category, statMeta, effDir)}</div>
      </div>

      ${tieNote}
    </div>
  `;
}

function renderFinishedArena(match, view, scope, {
  canSpin,
  footerHtml,
  styledCards = false,
  hasPlayAgain = false,
}) {
  if (styledCards) {
    if (hasPlayAgain) {
      return `
        <div class="bm-finished-minimal">
          <button type="button" data-bm-action="play-again" class="primary bm-next-btn bm-play-again-btn">Play Again</button>
        </div>
      `;
    }
    if (footerHtml) {
      return `<div class="bm-finished-minimal">${footerHtml}</div>`;
    }
    return "";
  }

  const outcome = view.winner === "A"
    ? "Victory!"
    : view.winner === "B"
      ? "Defeat"
      : "Draw";
  const rows = match.history.map((r) => {
    const res = r.winner === "A" ? "W" : r.winner === "B" ? "L" : "T";
    const cls = r.winner === "A" ? "badge-ok" : r.winner === "B" ? "badge-err" : "badge-warn";
    return `
      <div class="bm-summary-item">
        <span>R${r.roundNumber}: ${esc(r.categoryLabel)}</span>
        <span>${esc(r.A.name)} (${fmtStat(r.A.battleScore)}) vs ${esc(r.B.name)} (${fmtStat(r.B.battleScore)})</span>
        <span class="badge ${cls}">${res}</span>
      </div>
    `;
  }).join("");

  const spinHtml = canSpin
    ? `
      <div class="bm-summary-banner" style="text-align:left;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong>Blind Draft Deck Spin (Career Card)</strong>
          <button type="button" data-bm-action="deck-spin" class="primary">Spin (5 Keys · Dev Free)</button>
        </div>
        ${scope.spinResult ? `<div style="margin-top:6px;" class="badge badge-ok">Claimed: ${esc(scope.spinResult.name)} (${esc(scope.spinResult.tier)})</div>` : ""}
      </div>
    `
    : "";

  return `
    <div class="bm-summary">
      <div class="bm-summary-banner">
        <div style="font-size:18px;font-weight:700;">${esc(outcome)} (${view.score.A} – ${view.score.B})</div>
        <div class="muted">${match.history.length} rounds played · ${view.totalTies} tie(s)</div>
      </div>
      ${spinHtml}
      <div class="bm-summary-list">${rows}</div>
      ${footerHtml || ""}
    </div>
  `;
}

function renderInlineBenchPopHtml(view, scope, styledCards) {
  const bench = view.benchA || [];
  const activeBenchId =
    scope.subInId && bench.some((c) => c.id === scope.subInId)
      ? scope.subInId
      : bench[0]?.id || "";
  scope.subInId = activeBenchId;

  const popCards = bench.map((card) => {
    const selected = bench.length > 1 && card.id === activeBenchId;
    if (styledCards) {
      return renderMiniCardTopHtml(card, getCardDesignOpts(card), {
        selected,
        isStatic: false,
        chemTier: 0,
        chemPct: 0,
        dataAttr: `data-bench-pop-card="${esc(card.id)}"`,
        forceRect: true,
        fullName: true,
      });
    }
    return `
      <button type="button" class="bm-hand-card bm-bench-pop-plain-card ${selected ? "bm-hand-card-staged" : ""}" data-bench-pop-card="${esc(card.id)}" title="${esc(card.name)}">
        <span class="bm-hand-vname">${esc(card.name)}</span>
      </button>
    `;
  }).join("");

  return `
    <div class="bm-bench-pop-anchor">
      <div class="bm-bench-pop-tray">
        ${popCards}
      </div>
    </div>
  `;
}

function renderActionRailHtml(view, statMeta, scope, hasArrangeBenchSwap = false, styledCards = false, eligiblePowerUpCount = 0) {
  if (view.phase === "arrange_deck") {
    const summary = view.ownHandChemistrySummary || { totalTier: 0, maxPossibleTier: view.deckSize * 3 };
    const showBenchSwap = hasArrangeBenchSwap && view.canArrangeBenchSwap;
    const isPopOpen = showBenchSwap && scope.activeSheet === "pre-sub";
    const benchSwapBtn = showBenchSwap
      ? `<button type="button" data-bm-action="open-pre-sub" class="primary bm-lock-rail-btn">Bench Swap (${view.benchA.length})</button>`
      : styledCards
        ? ""
        : `<span class="muted" style="font-size:11px;">Chem ${summary.totalTier}/${summary.maxPossibleTier}</span>`;
    if (showBenchSwap) {
      const leftSlotHtml = isPopOpen
        ? renderInlineBenchPopHtml(view, scope, styledCards)
        : benchSwapBtn;
      return `
        <div class="bm-action-rail bm-action-rail-pair">
          ${leftSlotHtml}
          <button type="button" data-bm-action="lock-deck" class="primary bm-lock-rail-btn">
            Lock Starting 7
          </button>
        </div>
      `;
    }
    return `
      <div class="bm-action-rail">
        <div class="bm-action-left">
          ${benchSwapBtn}
        </div>
        <button type="button" data-bm-action="lock-deck" class="primary bm-lock-rail-btn">
          Lock Starting 7
        </button>
      </div>
    `;
  }

  const hasSubSlot = (view.maxTacticalSubsA || 0) > 0;
  const subRemaining = view.tacticalSubsRemainingA || 0;
  const isSubPopOpen = hasSubSlot && view.canTacticalSub && scope.activeSheet === "sub";
  const subBtnHtml = hasSubSlot
    ? isSubPopOpen
      ? renderInlineBenchPopHtml(view, scope, styledCards)
      : `<button type="button" data-bm-action="open-sub" class="bm-sub-btn" ${view.canTacticalSub ? "" : "disabled"} title="${view.canTacticalSub ? "Swap 1 hand card with your bench" : "Usable once per match after category is revealed"}">Sub (${subRemaining})</button>`
    : "";

  let hintText = "";
  if (view.phase === "choose_category" && scope.previewCardId && !styledCards) {
    const pCard = view.ownHand.find((c) => c.id === scope.previewCardId);
    if (pCard) {
      const chem = getHandCardChemSummary(pCard);
      const pct = Math.round(chem.pct * 100);
      hintText = `${pCard.name} · ${pCard.tier} · Chem ${chem.tier}/3 (+${pct}%)`;
    }
  } else if (view.phase === "select_cards") {
    if (view.currentRound?.categoryHidden) {
      hintText = styledCards ? "" : `Bucket: ${formatBucketLabel(view.currentRound?.categoryBucket)}`;
    } else {
      const catMeta = statMeta[view.currentRound?.category];
      hintText = styledCards ? "" : (catMeta ? `Active: ${catMeta.label}` : "");
    }
  }

  const puCount = (view.ownPowerUps || []).length;
  const puBtnCls = `bm-diamond-btn${puCount > 0 && eligiblePowerUpCount > 0 ? " is-pu-ready" : ""}`;
  const powerUpBtnHtml = styledCards
    ? ""
    : `<button type="button" data-bm-action="open-powerup" class="${puBtnCls}" ${puCount === 0 ? "disabled" : ""} title="Power-Up (${puCount === 0 ? "Used" : eligiblePowerUpCount > 0 ? "Ready" : "Unavailable"})">
          <span class="bm-diamond-label">PU<br/>(${puCount})</span>
        </button>`;

  return `
    <div class="bm-action-rail">
      <div class="bm-action-left">
        ${powerUpBtnHtml}
        ${subBtnHtml}
      </div>
      <div class="bm-peek-hint">${esc(hintText)}</div>
    </div>
  `;
}

function renderBottomDockHtml(view, showingResult, isFinished, scope, styledCards) {
  if (showingResult || isFinished) {
    if (styledCards) return "";
    return `
      <div class="bm-hand-dock">
        <div class="bm-hand-collapsed">
          <span><strong>Your Hand:</strong> ${view.ownHand.length} card${view.ownHand.length === 1 ? "" : "s"} left</span>
          <button type="button" data-bm-action="open-peek" ${view.ownHand.length === 0 ? "disabled" : ""}>Peek Hand</button>
        </div>
      </div>
    `;
  }

  const count = Math.max(1, view.ownHand.length);
  const isArrange = view.phase === "arrange_deck";
  const puTargetId = scope.powerUpTarget?.id || "";
  const isSubPicking =
    (isArrange && scope.activeSheet === "pre-sub") ||
    (view.phase === "select_cards" && scope.activeSheet === "sub");
  const isBombWaitingForLost = puTargetId === "bomb_squad" && !scope.powerUpTarget?.lostCardId;
  const isPuTargetingHand = Boolean(puTargetId) && !isBombWaitingForLost;
  const oppCount = view.opponentHandCount ?? view.ownHand.length;
  const lockedSet = new Set(view.lockedHandCardIdsA || []);

  const activeSelection = isArrange
    ? scope.arrangeSelectedId
    : puTargetId === "double_pit"
      ? scope.powerUpTarget?.playedCardId || null
      : view.phase === "select_cards"
        ? scope.stagedCardId
        : scope.previewCardId;

  const catHidden = Boolean(view.currentRound?.categoryHidden);
  const showBucsRaw = !isArrange && !catHidden && Boolean(view.currentRound?.intel?.bucsPlayApp) && Boolean(view.currentRound?.category);
  const rawUnit = showBucsRaw ? formatStatUnit(view.currentRound.category) : "";
  const chairmanSet = new Set(view.chairmanCardIds?.A || []);
  const dpPlayedIdx = puTargetId === "double_pit" && scope.powerUpTarget?.playedCardId
    ? view.ownHand.findIndex((c) => c.id === scope.powerUpTarget.playedCardId)
    : -1;
  const dpDonorId = dpPlayedIdx >= 1 ? view.ownHand[dpPlayedIdx - 1]?.id || null : null;

  const isCardTargetLocked = (card, idx) => {
    if (isSubPicking && lockedSet.has(card.id)) return true;
    if (puTargetId === "double_pit" && idx === 0) return true;
    if (puTargetId === "exchange_student" && idx >= oppCount) return true;
    return false;
  };

  if (styledCards) {
    const items = view.ownHand.map((card, idx) => {
      const isStaged = card.id === activeSelection;
      const isDpDonor = Boolean(dpDonorId && card.id === dpDonorId);
      const isLocked = isCardTargetLocked(card, idx);
      const isTargetable = !isLocked && (isSubPicking || isPuTargetingHand);
      const isChairman = chairmanSet.has(card.id);
      const chem = getHandCardChemSummary(card);
      const overlayParts = [];
      if (isChairman) {
        overlayParts.push(`<span class="bm-chairman-badge" title="Chairman aura active">★ CHM</span>`);
      }
      if (showBucsRaw) {
        overlayParts.push(`<span class="bm-bucs-raw-pill" title="BUCS Play App raw stat">${esc(fmtStat(card.revealedActiveRaw))}${esc(rawUnit)}</span>`);
      }
      const extraCls = `${isLocked ? " is-swap-locked" : ""}${isSubPicking && isTargetable ? " is-sub-targetable" : ""}${isPuTargetingHand && isTargetable ? " is-pu-targetable" : ""}${isChairman ? " is-chairman" : ""}${isDpDonor ? " is-dp-donor" : ""}`;
      const btnHtml = renderMiniCardTopHtml(card, getCardDesignOpts(card), {
        selected: isStaged,
        isStatic: false,
        chemTier: chem.tier,
        chemPct: chem.pct,
        dataAttr: `data-hand-card="${esc(card.id)}"`,
        forceRect: true,
        fullName: true,
      }).replace(
        'class="bm-mini-card-btn',
        `class="bm-mini-card-btn${extraCls}`
      ).replace(
        `data-hand-card="${esc(card.id)}"`,
        `data-hand-card="${esc(card.id)}"${isLocked ? " disabled" : ""}`
      );
      if (overlayParts.length === 0) return btnHtml;
      return btnHtml.replace(/<\/button>\s*$/, `${overlayParts.join("")}</button>`);
    }).join("");

    return `
      <div class="bm-hand-dock bm-hand-dock-styled ${isArrange ? "is-arrange-dock" : ""} ${isSubPicking ? "is-bench-swap-picking" : ""} ${isPuTargetingHand ? "is-pu-targeting" : ""}">
        <div class="bm-hand-grid bm-hand-grid-styled" style="--bm-hand-count:${count};">
          ${items}
        </div>
      </div>
    `;
  }

  const items = view.ownHand.map((card, idx) => {
    const isStaged = card.id === activeSelection;
    const isDpDonor = Boolean(dpDonorId && card.id === dpDonorId);
    const isLocked = isCardTargetLocked(card, idx);
    const isTargetable = !isLocked && (isSubPicking || isPuTargetingHand);
    const isChairman = chairmanSet.has(card.id);
    const chem = getHandCardChemSummary(card);
    const pips = Array.from({ length: Math.max(0, Math.min(3, chem.tier)) }, () =>
      `<span class="bm-plain-pip"></span>`
    ).join("");
    const chmTag = isChairman ? `<span class="bm-chairman-badge">★</span>` : "";
    const rawTag = showBucsRaw
      ? `<span class="bm-bucs-raw-pill">${esc(fmtStat(card.revealedActiveRaw))}${esc(rawUnit)}</span>`
      : "";
    return `
      <button type="button" class="bm-hand-card ${isStaged ? "bm-hand-card-staged" : ""} ${isLocked ? "is-swap-locked" : ""} ${isSubPicking && isTargetable ? "is-sub-targetable" : ""} ${isPuTargetingHand && isTargetable ? "is-pu-targetable" : ""} ${isChairman ? "is-chairman" : ""} ${isDpDonor ? "is-dp-donor" : ""}" data-hand-card="${esc(card.id)}" ${isLocked ? "disabled" : ""} title="${esc(card.name)} · Chem ${chem.tier}/3">
        <span class="bm-plain-pips">${pips}</span>
        ${chmTag}
        ${rawTag}
        <span class="bm-hand-vname">${esc(card.name)}</span>
      </button>
    `;
  }).join("");

  return `
    <div class="bm-hand-dock ${isArrange ? "is-arrange-dock" : ""} ${isSubPicking ? "is-bench-swap-picking" : ""} ${isPuTargetingHand ? "is-pu-targeting" : ""}">
      <div class="bm-hand-grid" style="--bm-hand-count:${count};">
        ${items}
      </div>
    </div>
  `;
}

function renderSheetHtml(match, view, cardsData, cardsById, scope, styledCards, revealOwnStats) {
  if (scope.activeSheet !== "peek") return "";

  const title = `Remaining Hand (${view.ownHand.length})`;
  let body = "";
  if (styledCards) {
    body = `
      <div class="bm-sheet-card-grid">
        ${view.ownHand.map((c) => {
          const chem = getHandCardChemSummary(c);
          const chemTxt = `${chem.tier}/3 (+${Math.round(chem.pct * 100)}%)`;
          return renderCardHtml(c, getCardDesignOpts(c), {
            compact: true,
            hideStats: !revealOwnStats,
            footerHtml: formatBattleFooterHtml(c, chemTxt, chem.tier),
            cardClass: "bm-sheet-cl-card",
          });
        }).join("")}
      </div>
    `;
  } else {
    body = `
      <div class="bm-sheet-list">
        ${view.ownHand.map((c) => {
          const chem = getHandCardChemSummary(c);
          const pct = Math.round(chem.pct * 100);
          return `
            <div class="bm-sheet-item">
              <div><strong>${esc(c.name)}</strong></div>
              <div class="bm-badge-row" style="margin:3px 0;">${formatRoleBadges(c)}</div>
              <div class="muted">Chem ${chem.tier}/3 (+${pct}%) · ${esc(chem.reason)}</div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  return `
    <div class="bm-sheet-backdrop" data-bm-action="backdrop">
      <div class="bm-sheet">
        <div class="bm-sheet-head">
          <strong>${esc(title)}</strong>
          <button type="button" data-bm-action="close-sheet">Close</button>
        </div>
        ${body}
      </div>
    </div>
  `;
}

/**
 * Render and bind the Mobile Battle UI inside any mount element.
 */
export function mountEmbeddedMobileBattle(mountEl, {
  scopeKey,
  match,
  cardsData,
  cardsById: providedCardsById = null,
  chemistryData,
  statMeta,
  revealOwnStats = false,
  styledCards = getStyledCardsEnabled(),
  viewportPreset = mobileTabState.viewportPreset,
  canSpin = false,
  finishedFooterHtml = "",
  socialOutcome = null,
  onDismissSocial = null,
  onSetDeckOrder,
  onLockDeckOrder,
  onChoosePowerUp,
  onArrangeBenchSwap,
  onChooseCategory,
  onPlayCard,
  onTacticalSub,
  onActivatePowerUp,
  onResolveTimeout,
  onResolveOneFivePick,
  onPlayAgain,
  onRender,
}) {
  if (!mountEl || !match) return;
  preloadCardSilhouettes(getActiveSilhouetteGroup());

  const cardsById = providedCardsById instanceof Map
    ? providedCardsById
    : new Map((cardsData?.cards || []).map((c) => [c.id, c]));
  const scope = syncScopeMatchKey(scopeKey, match);
  const view = getPublicMatchView(match, "A", cardsData, chemistryData, {
    revealOwnStats,
    revealOpponent: false,
  });
  view.statMeta = statMeta;

  // Preload only the offered / owned power-up icon(s) for this match with high priority
  preloadPowerUpIcons([
    ...(Array.isArray(view.ownPowerUpOffers) ? view.ownPowerUpOffers : []),
    ...(Array.isArray(view.ownPowerUps) ? view.ownPowerUps : []),
  ], { highPriority: true });

  const eligiblePowerUps = getEligiblePowerUps(match, "A", cardsData);
  const eligiblePuCount = eligiblePowerUps.length;
  const ownPuCount = (view.ownPowerUps || []).length;
  const pendingTimeoutA = view.currentRound?.pendingTimeout?.player === "A" && !view.currentRound.pendingTimeout.waiting;
  const pendingOneFiveA = view.currentRound?.pendingOneFiveTeam?.player === "A" && !view.currentRound.pendingOneFiveTeam.waiting;

  const hasPendingResult =
    scope.pendingResultIndex !== null &&
    Boolean(match.history[scope.pendingResultIndex]);
  const resultRecord = hasPendingResult ? match.history[scope.pendingResultIndex] : null;
  const clashStatRevealed = !styledCards || scope.clashRevealedForIndex === scope.pendingResultIndex;
  const isFinished = !hasPendingResult && view.phase === "finished";
  const isArrange = !hasPendingResult && view.phase === "arrange_deck";
  const isChoosePowerUp = !hasPendingResult && view.phase === "choose_powerup";

  if (ownPuCount === 0 || hasPendingResult || isFinished || isArrange || isChoosePowerUp || pendingTimeoutA || pendingOneFiveA) {
    scope.powerUpArmOpen = false;
  }
  if (hasPendingResult || isFinished || isArrange || isChoosePowerUp || pendingTimeoutA || pendingOneFiveA) {
    scope.powerUpTarget = null;
  }
  if (hasPendingResult || !Array.isArray(view.currentRound?.intel?.scoreSheet)) {
    clearScoreSheetZoomTimer(scope);
    scope.scoreSheetZoomIdx = null;
  }

  const currentPhaseKey = hasPendingResult
    ? `clash:${scope.pendingResultIndex}:${clashStatRevealed ? "rev" : "wait"}`
    : `${view.phase}:${view.resolvedRoundNumber || 0}`;
  if (scope.lastPhaseKey && scope.lastPhaseKey !== currentPhaseKey) {
    const prevBase = scope.lastPhaseKey.split(":")[0];
    const currBase = currentPhaseKey.split(":")[0];
    const isCatToCard = prevBase === "choose_category" && currBase === "select_cards";
    if (
      !isCatToCard &&
      (prevBase !== currBase ||
        (prevBase === "clash" && scope.lastPhaseKey.endsWith(":wait") && currentPhaseKey.endsWith(":rev")))
    ) {
      markMobilePhaseTransition(250);
    }
  }
  scope.lastPhaseKey = currentPhaseKey;

  const [vw, vh] = String(viewportPreset || "390x780").split("x");

  let arenaHtml = "";
  if (hasPendingResult) {
    arenaHtml = renderResultArena(resultRecord, statMeta, view.phase === "finished", styledCards, cardsById, clashStatRevealed);
  } else if (isArrange) {
    arenaHtml = renderArrangeCenterArena(view, scope, styledCards);
  } else if (isChoosePowerUp) {
    arenaHtml = renderPowerUpDraftArena(view, styledCards);
  } else if (pendingTimeoutA) {
    arenaHtml = renderTimeoutPickerArena(view, statMeta, styledCards);
  } else if (pendingOneFiveA) {
    arenaHtml = renderOneFiveTeamPickerArena(view, cardsById, statMeta, chemistryData, match.config, revealOwnStats, styledCards);
  } else if (scope.powerUpArmOpen && ownPuCount > 0) {
    arenaHtml = renderPowerUpArmArena(match, view, cardsData, scope, styledCards);
  } else if (scope.powerUpTarget?.id) {
    arenaHtml = renderPowerUpTargetArena(view, cardsById, scope, revealOwnStats, styledCards);
  } else if (view.phase === "choose_category") {
    arenaHtml = renderCategoryChoiceArena(view, statMeta, styledCards);
  } else if (view.phase === "select_cards") {
    arenaHtml = renderSelectCardArena(view, statMeta, scope, revealOwnStats, styledCards);
  } else {
    arenaHtml = renderFinishedArena(match, view, scope, {
      canSpin,
      footerHtml: finishedFooterHtml,
      styledCards,
      hasPlayAgain: Boolean(onPlayAgain),
    });
  }

  const showActionRail = !hasPendingResult && !isFinished && !isChoosePowerUp;
  const showHeloHotspot = styledCards && !isFinished && !isArrange && !isChoosePowerUp && !hasPendingResult && (view.phase === "choose_category" || view.phase === "select_cards");
  const heloLidOff = ownPuCount === 0;
  const heloCls = `bm-helo-hotspot${heloLidOff ? " is-lid-off" : eligiblePuCount > 0 ? " is-pu-ready" : ""}`;
  const heloAria = heloLidOff ? "Power-Up used" : `Power-Up (${eligiblePuCount > 0 ? "ready" : "unavailable"})`;
  const pileScores = hasPendingResult && resultRecord
    ? clashStatRevealed
      ? resultRecord.scoreAfter
      : {
          A: resultRecord.scoreAfter.A - (resultRecord.winner === "A" ? 1 : 0),
          B: resultRecord.scoreAfter.B - (resultRecord.winner === "B" ? 1 : 0),
        }
    : view.score;
  const pileA = Number(pileScores?.A || 0);
  const pileB = Number(pileScores?.B || 0);
  const animPileA = scope.lastPileA !== null && pileA > scope.lastPileA;
  const animPileB = scope.lastPileB !== null && pileB > scope.lastPileB;
  scope.lastPileA = pileA;
  scope.lastPileB = pileB;
  const pileAHtml = styledCards ? renderPileStackHtml(pileA, "bm-won-pile-player", "Your won rounds", animPileA) : "";
  const pileBHtml = styledCards ? renderPileStackHtml(pileB, "bm-won-pile-opp", "Opponent won rounds", animPileB) : "";

  let socialOverlayHtml = "";
  if (isArrange && socialOutcome) {
    const removedCard = socialOutcome.removedCardId ? cardsById.get(socialOutcome.removedCardId) : null;
    const promotedCard = socialOutcome.promotedBenchCardId ? cardsById.get(socialOutcome.promotedBenchCardId) : null;
    let bodyLine = "";
    if (socialOutcome.decision === "skip") {
      bodyLine = `<div class="ca-social-msg">Skip Social pass used! Full squad is fit for the Final.</div>`;
    } else if (socialOutcome.slotType === "starter") {
      bodyLine = `<div class="ca-social-msg"><strong>${esc(removedCard?.name || "Starter")}</strong> missed the Final!${promotedCard ? `<br/><strong>${esc(promotedCard.name)}</strong> steps up from the bench.` : ""}</div>`;
    } else {
      bodyLine = `<div class="ca-social-msg"><strong>${esc(removedCard?.name || "Sub")}</strong> (Bench) missed the Final.<br/>Starting 7 unchanged!</div>`;
    }
    socialOverlayHtml = `
      <div class="bm-sheet-backdrop" data-bm-action="social-backdrop">
        <div class="bm-sheet ca-social-sheet">
          <div class="bm-sheet-head">
            <strong>WEDNESDAY SOCIAL</strong>
          </div>
          ${bodyLine}
          <button type="button" class="bm-cat-btn ca-social-ok-btn" data-bm-action="dismiss-social">
            <span class="bm-cat-btn-title">OK</span>
          </button>
        </div>
      </div>
    `;
  }

  const dimForPowerUpArm = styledCards && scope.powerUpArmOpen && ownPuCount > 0;
  const dimForPowerUpDraft = styledCards && isChoosePowerUp;
  const dimForCategory =
    styledCards &&
    view.phase === "choose_category" &&
    !isChoosePowerUp &&
    !hasPendingResult &&
    !scope.powerUpTarget?.id &&
    !dimForPowerUpArm;
  const dimForClash = styledCards && hasPendingResult && Boolean(resultRecord);
  const dimCls = dimForPowerUpArm
    ? " is-arena-dim-strong"
    : dimForCategory || dimForClash || dimForPowerUpDraft
      ? " is-arena-dim-soft"
      : "";

  // Compute lightweight hand-dock structural signature so staging/arm/zoom taps never rebuild 7 SVG cards
  const isSubPickingSig =
    (isArrange && scope.activeSheet === "pre-sub") ||
    (view.phase === "select_cards" && scope.activeSheet === "sub");
  const puTargetIdSig = scope.powerUpTarget?.id || "";
  const isBombWaitingSig = puTargetIdSig === "bomb_squad" && !scope.powerUpTarget?.lostCardId;
  const isPuTargetHandSig = Boolean(puTargetIdSig) && !isBombWaitingSig;
  const catHiddenSig = Boolean(view.currentRound?.categoryHidden);
  const showBucsRawSig = !isArrange && !catHiddenSig && Boolean(view.currentRound?.intel?.bucsPlayApp) && Boolean(view.currentRound?.category);
  const chairmanSetSig = new Set(view.chairmanCardIds?.A || []);
  const lockedSetSig = new Set(view.lockedHandCardIdsA || []);
  const activeSelection = isArrange
    ? scope.arrangeSelectedId
    : puTargetIdSig === "double_pit"
      ? scope.powerUpTarget?.playedCardId || null
      : view.phase === "select_cards"
        ? scope.stagedCardId
        : scope.previewCardId;
  const dpPlayedIdx = puTargetIdSig === "double_pit" && scope.powerUpTarget?.playedCardId
    ? view.ownHand.findIndex((c) => c.id === scope.powerUpTarget.playedCardId)
    : -1;
  const dpDonorId = dpPlayedIdx >= 1 ? view.ownHand[dpPlayedIdx - 1]?.id || null : null;

  const handStructuralSig = hasPendingResult || isFinished
    ? `collapsed:${styledCards ? 1 : 0}:${view.ownHand.length}:${hasPendingResult ? 1 : 0}:${isFinished ? 1 : 0}`
    : [
        styledCards ? "S" : "P",
        isArrange ? "arr" : "bat",
        isSubPickingSig ? "sub" : "",
        isPuTargetHandSig ? `pu:${puTargetIdSig}` : "",
        showBucsRawSig ? `raw:${view.currentRound?.category}` : "",
        ...view.ownHand.map((c, idx) => {
          const chem = getHandCardChemSummary(c);
          const locked = (isSubPickingSig && lockedSetSig.has(c.id)) ||
            (puTargetIdSig === "double_pit" && idx === 0) ||
            (puTargetIdSig === "exchange_student" && idx >= (view.opponentHandCount ?? view.ownHand.length));
          return `${c.id}|${chem.tier}|${chairmanSetSig.has(c.id) ? 1 : 0}|${locked ? 1 : 0}|${showBucsRawSig ? fmtStat(c.revealedActiveRaw) : ""}`;
        }),
      ].join(";");

  const hudHtml = styledCards ? "" : renderHudHtml(view, hasPendingResult, resultRecord, clashStatRevealed);
  const oppHtml = renderOpponentRowHtml(view, hasPendingResult, resultRecord, styledCards, scope);
  const railHtml = showActionRail ? renderActionRailHtml(view, statMeta, scope, Boolean(onArrangeBenchSwap), styledCards, eligiblePuCount) : "";
  const sheetHtml = renderSheetHtml(match, view, cardsData, cardsById, scope, styledCards, revealOwnStats);

  // Helper to run power-up activation cleanly
  const runPowerUpActivate = (powerUpId, payload = {}) => {
    if (!onActivatePowerUp) return false;
    try {
      onActivatePowerUp(powerUpId, payload);
      triggerHaptic([10, 25, 16]);
      scope.powerUpArmOpen = false;
      scope.powerUpTarget = null;
      scope.powerUpError = "";
      scope.activeSheet = null;
      scope.stagedCardId = null;
      return true;
    } catch (err) {
      scope.powerUpError = err.message || "Could not activate power-up";
      return false;
    }
  };

  // Helper to run card play with standard clash reveal timer + haptics
  const fireClashOutcomeHaptic = (rec) => {
    if (!rec) return;
    if (rec.winner === "A") triggerHaptic([14, 30, 22]);
    else if (rec.winner === "B") triggerHaptic(28);
    else triggerHaptic([10, 20, 10]);
  };

  const triggerCardPlay = (cardId) => {
    const prevLen = match.history.length;
    triggerHaptic(12);
    scope.stagedCardId = null;
    scope.previewCardId = null;
    scope.activeSheet = null;
    scope.powerUpArmOpen = false;
    scope.powerUpTarget = null;
    scope.powerUpError = "";
    const nextMatch = onPlayCard(cardId);
    if (nextMatch && nextMatch.history.length > prevLen) {
      const nextIdx = nextMatch.history.length - 1;
      const rec = nextMatch.history[nextIdx];
      scope.pendingResultIndex = nextIdx;
      clearClashRevealTimer(scope);
      if (styledCards) {
        scope.clashRevealedForIndex = null;
        scope.clashRevealTimer = setTimeout(() => {
          scope.clashRevealTimer = null;
          if (scope.pendingResultIndex === nextIdx) {
            scope.clashRevealedForIndex = nextIdx;
            markMobilePhaseTransition(250);
            fireClashOutcomeHaptic(rec);
            onRender();
            scope.clashRevealTimer = setTimeout(() => {
              scope.clashRevealTimer = null;
              if (scope.pendingResultIndex === nextIdx) {
                scope.pendingResultIndex = null;
                scope.clashRevealedForIndex = null;
                scope.activeSheet = null;
                markMobilePhaseTransition(250);
                onRender();
              }
            }, 3500);
          }
        }, 2500);
      } else {
        scope.clashRevealedForIndex = nextIdx;
        markMobilePhaseTransition(250);
        fireClashOutcomeHaptic(rec);
      }
    }
    onRender();
  };

  // Reuse persistent .bm-phone shell when present & mode matches so pub-table-bg.jpg and beer bubbles never flicker
  const expectedStyledClass = styledCards ? "1" : "0";
  let stageWrap = mountEl.querySelector(":scope > .bm-stage-wrap");
  let phoneEl = stageWrap?.querySelector(":scope > .bm-phone[data-bm-shell='1']");
  if (!phoneEl || phoneEl.dataset.bmStyled !== expectedStyledClass) {
    mountEl.innerHTML = `<div class="bm-stage-wrap"><div class="bm-phone ${styledCards ? "bm-phone-styled" : ""}" data-bm-shell="1" data-bm-styled="${expectedStyledClass}"></div></div>`;
    stageWrap = mountEl.querySelector(":scope > .bm-stage-wrap");
    phoneEl = stageWrap.querySelector(":scope > .bm-phone");
  }

  const nextPhoneClass = `bm-phone${styledCards ? " bm-phone-styled" : ""}${dimCls}`;
  if (phoneEl.className !== nextPhoneClass) phoneEl.className = nextPhoneClass;
  const nextStyleW = `${vw}px`;
  const nextStyleH = `${vh}px`;
  if (phoneEl.style.getPropertyValue("--bm-w") !== nextStyleW) phoneEl.style.setProperty("--bm-w", nextStyleW);
  if (phoneEl.style.getPropertyValue("--bm-h") !== nextStyleH) phoneEl.style.setProperty("--bm-h", nextStyleH);

  // Store latest live context so reused nodes & delegated listeners never go stale or duplicate
  const canHoldPreviewNow =
    (isArrange && scope.activeSheet !== "pre-sub") ||
    ((view.phase === "choose_category" || view.phase === "select_cards") &&
      scope.activeSheet !== "sub" &&
      !scope.powerUpTarget?.id);

  phoneEl._bmLive = {
    match,
    view,
    cardsData,
    cardsById,
    chemistryData,
    scope,
    isArrange,
    styledCards,
    ownPuCount,
    canHoldPreview: canHoldPreviewNow,
    onSetDeckOrder,
    onLockDeckOrder,
    onChoosePowerUp,
    onArrangeBenchSwap,
    onChooseCategory,
    onPlayCard,
    onTacticalSub,
    onActivatePowerUp,
    onResolveTimeout,
    onResolveOneFivePick,
    onPlayAgain,
    onDismissSocial,
    onRender,
    runPowerUpActivate,
    triggerCardPlay,
  };

  // Bind shell-level listeners exactly once per persistent .bm-phone
  if (!phoneEl._bmShellBound) {
    phoneEl._bmShellBound = true;
    phoneEl.addEventListener("selectstart", (e) => {
      if (!e.target?.closest?.("input, select, textarea")) {
        e.preventDefault();
      }
    });
    phoneEl.addEventListener("click", (e) => {
      const live = phoneEl._bmLive;
      if (!live) return;
      const sc = live.scope;
      if (sc.scoreSheetZoomIdx !== null && !e.target.closest("[data-ss-idx], .bm-opp-ss-zoom")) {
        clearScoreSheetZoomTimer(sc);
        sc.scoreSheetZoomIdx = null;
        live.onRender();
        return;
      }
      if (sc.powerUpArmOpen || sc.powerUpTarget || sc.activeSheet === "pre-sub" || sc.activeSheet === "sub") {
        if (
          !e.target.closest(
            ".bm-pu-arm-card, .bm-pu-target-bar, [data-pu-lost-card], [data-hand-card], [data-opp-slot], [data-bench-pop-card], [data-bm-action='open-powerup'], [data-bm-action='open-sub'], [data-bm-action='open-pre-sub'], [data-bm-action='lock-deck'], [data-bm-action='pu-dp-submit']"
          )
        ) {
          sc.powerUpArmOpen = false;
          sc.powerUpTarget = null;
          sc.powerUpError = "";
          if (sc.activeSheet === "pre-sub" || sc.activeSheet === "sub") {
            sc.activeSheet = null;
          }
          live.onRender();
        }
        return;
      }
      // Tap empty pub-table area to unstage a staged card
      if (
        live.view.phase === "select_cards" &&
        sc.stagedCardId &&
        !sc.activeSheet &&
        !e.target.closest(".bm-staged-wrap, [data-hand-card], [data-bm-action='open-powerup'], [data-bm-action='open-sub'], [data-ss-idx]")
      ) {
        sc.stagedCardId = null;
        live.onRender();
      }
    });
  }

  // Helper to replace/remove direct child elements by selector while preserving stable DOM order
  const parseEl = (html) => {
    if (!html) return null;
    const tpl = document.createElement("template");
    tpl.innerHTML = html.trim();
    return tpl.content.firstElementChild;
  };
  const syncSlot = (slotKey, html, sig = html) => {
    const existing = phoneEl.querySelector(`:scope > [data-bm-slot="${slotKey}"]`);
    if (!html) {
      if (existing) existing.remove();
      return null;
    }
    if (existing && existing.dataset.bmSig === sig) {
      return null; // Unchanged — skip DOM replace & rebind
    }
    const nextEl = parseEl(html);
    if (!nextEl) {
      if (existing) existing.remove();
      return null;
    }
    nextEl.dataset.bmSlot = slotKey;
    nextEl.dataset.bmSig = sig;
    if (existing) {
      existing.replaceWith(nextEl);
    } else {
      phoneEl.appendChild(nextEl);
    }
    return nextEl;
  };

  // Preserve exact DOM slot order via ordered cursor if creating slots fresh
  const ensureOrder = () => {
    const order = ["hud", "opp", "pileA", "pileB", "scrim", "arena", "rail", "dock", "helo", "sheet", "social"];
    let prev = null;
    for (const k of order) {
      const el = phoneEl.querySelector(`:scope > [data-bm-slot="${k}"]`);
      if (!el) continue;
      if (prev ? prev.nextElementSibling !== el : phoneEl.firstElementChild !== el) {
        if (prev) prev.after(el);
        else phoneEl.prepend(el);
      }
      prev = el;
    }
  };

  const newHud = syncSlot("hud", hudHtml);
  const newOpp = syncSlot("opp", oppHtml);
  syncSlot("pileA", pileAHtml, `${pileA}:${animPileA ? 1 : 0}`);
  syncSlot("pileB", pileBHtml, `${pileB}:${animPileB ? 1 : 0}`);
  syncSlot("scrim", dimCls ? `<div class="bm-dim-scrim" aria-hidden="true"></div>` : "", dimCls);
  const newArena = syncSlot("arena", `<div class="bm-arena">${arenaHtml}</div>`, arenaHtml);
  const newRail = syncSlot("rail", railHtml);

  // Hand dock: keep intact when handStructuralSig matches (only toggle .is-selected / .is-dp-donor)
  const existingDock = phoneEl.querySelector(':scope > [data-bm-slot="dock"]');
  let newDock = null;
  if (!existingDock || existingDock.dataset.handSig !== handStructuralSig) {
    const dockHtml = renderBottomDockHtml(view, hasPendingResult, isFinished, scope, styledCards);
    newDock = parseEl(dockHtml);
    if (newDock) {
      newDock.dataset.bmSlot = "dock";
      newDock.dataset.handSig = handStructuralSig;
      if (existingDock) existingDock.replaceWith(newDock);
      else phoneEl.appendChild(newDock);
    }
  } else {
    existingDock.querySelectorAll("[data-hand-card]").forEach((btn) => {
      const id = btn.dataset.handCard;
      if (styledCards) {
        btn.classList.toggle("is-selected", id === activeSelection);
      } else {
        btn.classList.toggle("bm-hand-card-staged", id === activeSelection);
      }
      btn.classList.toggle("is-dp-donor", Boolean(dpDonorId && id === dpDonorId));
    });
  }

  // Persistent HELO pot hotspot so pulse animation never resets on tap
  const existingHelo = phoneEl.querySelector(':scope > [data-bm-slot="helo"]');
  if (!showHeloHotspot) {
    if (existingHelo) existingHelo.remove();
  } else if (!existingHelo) {
    const heloBtn = parseEl(`<button type="button" data-bm-action="open-powerup" class="${heloCls}" ${heloLidOff ? "disabled" : ""} aria-label="${esc(heloAria)}" title="${esc(heloAria)}"></button>`);
    heloBtn.dataset.bmSlot = "helo";
    heloBtn.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live || live.ownPuCount === 0) return;
      triggerHaptic(8);
      live.scope.powerUpArmOpen = !live.scope.powerUpArmOpen;
      live.scope.powerUpTarget = null;
      live.scope.powerUpError = "";
      live.scope.activeSheet = null;
      live.onRender();
    });
    phoneEl.appendChild(heloBtn);
  } else {
    if (existingHelo.className !== heloCls) existingHelo.className = heloCls;
    existingHelo.disabled = heloLidOff;
    existingHelo.setAttribute("aria-label", heloAria);
    existingHelo.title = heloAria;
  }

  const newSheet = syncSlot("sheet", sheetHtml);
  const newSocial = syncSlot("social", socialOverlayHtml);
  ensureOrder();

  if (scope.draggingCardId) {
    phoneEl.querySelector(`[data-hand-card="${CSS.escape(scope.draggingCardId)}"]`)?.classList.add("is-dragging");
  }

  // Bind listeners only onto newly created slot elements (reading fresh state from phoneEl._bmLive)
  const bindStagedCardSwipe = (btn, { onSwipeUp, onSwipeDown }) => {
    btn.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      try { btn.setPointerCapture?.(pointerId); } catch {}
      let lastDx = 0;
      let lastDy = 0;
      let dragging = false;

      const onMove = (ev) => {
        lastDx = ev.clientX - startX;
        lastDy = ev.clientY - startY;
        if (!dragging && Math.abs(lastDy) > 10 && Math.abs(lastDy) > Math.abs(lastDx)) {
          dragging = true;
        }
        if (!dragging) return;
        const clamped = Math.max(-34, Math.min(34, lastDy * 0.48));
        btn.style.transform = `translateY(${clamped}px)`;
        btn.classList.toggle("is-swipe-play", lastDy <= -38);
        btn.classList.toggle("is-swipe-unstage", lastDy >= 38);
      };

      const onEnd = (ev) => {
        try {
          if (btn.hasPointerCapture?.(pointerId)) {
            btn.releasePointerCapture(pointerId);
          }
        } catch {}
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onEnd);
        window.removeEventListener("pointercancel", onEnd);
        btn.style.transform = "";
        btn.classList.remove("is-swipe-play", "is-swipe-unstage");
        if (ev.type === "pointerup" && dragging) {
          const live = phoneEl._bmLive;
          if (live) live.scope.suppressClickUntil = Date.now() + 260;
          if (lastDy <= -38 && Math.abs(lastDy) > Math.abs(lastDx)) {
            if (!isMobilePhaseGuarded()) onSwipeUp();
          } else if (lastDy >= 38 && Math.abs(lastDy) > Math.abs(lastDx)) {
            triggerHaptic(8);
            onSwipeDown();
          }
        }
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onEnd);
      window.addEventListener("pointercancel", onEnd);
    });
  };

  if (newOpp) {
    newOpp.querySelectorAll("[data-ss-idx]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const live = phoneEl._bmLive;
        if (!live) return;
        const idx = Number(btn.dataset.ssIdx);
        clearScoreSheetZoomTimer(live.scope);
        if (live.scope.scoreSheetZoomIdx === idx) {
          live.scope.scoreSheetZoomIdx = null;
          live.onRender();
          return;
        }
        live.scope.scoreSheetZoomIdx = idx;
        triggerHaptic(8);
        live.scope.scoreSheetZoomTimer = setTimeout(() => {
          live.scope.scoreSheetZoomTimer = null;
          if (live.scope.scoreSheetZoomIdx === idx) {
            live.scope.scoreSheetZoomIdx = null;
            live.onRender();
          }
        }, 2500);
        live.onRender();
      });
    });

    newOpp.querySelectorAll("[data-opp-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live || live.scope.powerUpTarget?.id !== "exchange_student") return;
        const idx = Number(btn.dataset.oppSlot);
        if (Number.isInteger(idx) && idx >= 0 && idx < live.view.ownHand.length) {
          live.runPowerUpActivate("exchange_student", { slotIndex: idx });
          live.onRender();
        }
      });
    });
  }

  if (newArena) {
    newArena.querySelector('[data-bm-action="dismiss-arrange-card"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      live.scope.arrangeSelectedId = null;
      live.onRender();
    });

    newArena.querySelectorAll("[data-choose-powerup]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live || isMobilePhaseGuarded()) return;
        triggerHaptic(8);
        markMobilePhaseTransition(250);
        if (live.onChoosePowerUp) live.onChoosePowerUp(btn.dataset.choosePowerup);
        live.onRender();
      });
    });

    newArena.querySelectorAll("[data-choose-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live || isMobilePhaseGuarded()) return;
        triggerHaptic(8);
        live.scope.previewCardId = null;
        live.scope.stagedCardId = null;
        live.scope.powerUpArmOpen = false;
        live.scope.powerUpTarget = null;
        live.scope.powerUpError = "";
        live.scope.activeSheet = null;
        live.onChooseCategory(btn.dataset.chooseCat);
        live.onRender();
      });
    });

    newArena.querySelectorAll("[data-timeout-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live?.onResolveTimeout) return;
        triggerHaptic(8);
        try {
          live.onResolveTimeout(btn.dataset.timeoutCat);
        } catch (err) {
          live.scope.powerUpError = err.message;
        }
        live.onRender();
      });
    });

    newArena.querySelectorAll("[data-onefive-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live?.onResolveOneFivePick) return;
        triggerHaptic(8);
        try {
          live.onResolveOneFivePick(btn.dataset.onefivePick);
        } catch (err) {
          live.scope.powerUpError = err.message;
        }
        live.onRender();
      });
    });

    newArena.querySelectorAll('[data-bm-action="submit-staged"]').forEach((btn) => {
      bindStagedCardSwipe(btn, {
        onSwipeUp: () => {
          const live = phoneEl._bmLive;
          if (live?.scope.stagedCardId) live.triggerCardPlay(live.scope.stagedCardId);
        },
        onSwipeDown: () => {
          const live = phoneEl._bmLive;
          if (!live) return;
          live.scope.stagedCardId = null;
          live.onRender();
        },
      });
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live || Date.now() < (live.scope.suppressClickUntil || 0) || isMobilePhaseGuarded()) return;
        if (!live.scope.stagedCardId) return;
        live.triggerCardPlay(live.scope.stagedCardId);
      });
    });

    newArena.querySelector('[data-bm-action="unstage"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      live.scope.stagedCardId = null;
      live.onRender();
    });

    newArena.querySelector('[data-bm-action="next-round"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live || isMobilePhaseGuarded()) return;
      triggerHaptic(8);
      clearClashRevealTimer(live.scope);
      live.scope.pendingResultIndex = null;
      live.scope.clashRevealedForIndex = null;
      live.scope.activeSheet = null;
      markMobilePhaseTransition(250);
      live.onRender();
    });

    newArena.querySelector('[data-bm-action="pu-arm-cancel"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      triggerHaptic(8);
      live.scope.powerUpArmOpen = false;
      live.scope.powerUpError = "";
      live.onRender();
    });

    newArena.querySelector('[data-bm-action="pu-arm-confirm"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      const id = (live.view.ownPowerUps || [])[0];
      const def = id ? getPowerUpDef(id) : null;
      if (!def) return;
      live.scope.powerUpError = "";
      if (def.requiresTarget) {
        const lostIds = live.view.lostCards?.A || [];
        live.scope.powerUpArmOpen = false;
        live.scope.stagedCardId = null;
        live.scope.powerUpTarget = {
          id,
          lostCardId: id === "bomb_squad" && lostIds.length === 1 ? lostIds[0] : "",
          playedCardId: "",
        };
        live.onRender();
        return;
      }
      live.runPowerUpActivate(id, {});
      live.onRender();
    });

    newArena.querySelector('[data-bm-action="pu-target-cancel"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      triggerHaptic(8);
      live.scope.powerUpTarget = null;
      live.scope.powerUpError = "";
      live.onRender();
    });

    newArena.querySelectorAll("[data-pu-lost-card]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (live?.scope.powerUpTarget?.id === "bomb_squad") {
          live.scope.powerUpTarget.lostCardId = btn.dataset.puLostCard;
          live.scope.powerUpError = "";
          live.onRender();
        }
      });
    });

    const dpSubmitBtn = newArena.querySelector('[data-bm-action="pu-dp-submit"]');
    if (dpSubmitBtn) {
      const submitDoublePit = () => {
        const live = phoneEl._bmLive;
        if (!live) return;
        const t = live.scope.powerUpTarget;
        if (t?.id !== "double_pit" || !t.playedCardId) return;
        const hand = live.view.ownHand || [];
        const playedIdx = hand.findIndex((c) => c.id === t.playedCardId);
        if (playedIdx < 1) {
          live.scope.powerUpError = "Double Pit requires a card to the left of the played card";
          live.onRender();
          return;
        }
        const donorCardId = hand[playedIdx - 1].id;
        const ok = live.runPowerUpActivate("double_pit", {
          playedCardId: t.playedCardId,
          donorCardId,
        });
        if (ok) {
          live.triggerCardPlay(t.playedCardId);
        } else {
          live.onRender();
        }
      };
      bindStagedCardSwipe(dpSubmitBtn, {
        onSwipeUp: submitDoublePit,
        onSwipeDown: () => {
          const live = phoneEl._bmLive;
          if (live?.scope.powerUpTarget?.id === "double_pit") {
            live.scope.powerUpTarget.playedCardId = "";
            live.onRender();
          }
        },
      });
      dpSubmitBtn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live || Date.now() < (live.scope.suppressClickUntil || 0) || isMobilePhaseGuarded()) return;
        submitDoublePit();
      });
    }

    newArena.querySelector('[data-bm-action="deck-spin"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      const res = spinDeckReward(
        live.match,
        "A",
        live.cardsData,
        (live.match.rngState + Date.now()) >>> 0
      );
      live.scope.spinResult = res.rewardCard;
      live.onRender();
    });

    newArena.querySelector('[data-bm-action="play-again"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live || isMobilePhaseGuarded()) return;
      triggerHaptic(8);
      if (live.onPlayAgain) {
        markMobilePhaseTransition(250);
        live.onPlayAgain();
        live.onRender();
      }
    });
  }

  if (newRail) {
    newRail.querySelector('[data-bm-action="lock-deck"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live || isMobilePhaseGuarded()) return;
      triggerHaptic(8);
      live.scope.arrangeSelectedId = null;
      live.scope.draggingCardId = null;
      live.scope.suppressClickUntil = 0;
      live.scope.activeSheet = null;
      markMobilePhaseTransition(250);
      if (live.onLockDeckOrder) live.onLockDeckOrder();
      live.onRender();
    });

    newRail.querySelector('[data-bm-action="open-powerup"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live || live.ownPuCount === 0) return;
      triggerHaptic(8);
      live.scope.powerUpArmOpen = !live.scope.powerUpArmOpen;
      live.scope.powerUpTarget = null;
      live.scope.powerUpError = "";
      live.scope.activeSheet = null;
      live.onRender();
    });

    newRail.querySelector('[data-bm-action="open-sub"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      triggerHaptic(8);
      live.scope.powerUpArmOpen = false;
      live.scope.powerUpTarget = null;
      live.scope.powerUpError = "";
      live.scope.subInId = live.scope.subInId && live.view.benchA.some((c) => c.id === live.scope.subInId)
        ? live.scope.subInId
        : live.view.benchA[0]?.id || "";
      live.scope.activeSheet = "sub";
      live.onRender();
    });

    newRail.querySelector('[data-bm-action="open-pre-sub"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      triggerHaptic(8);
      live.scope.arrangeSelectedId = null;
      live.scope.powerUpArmOpen = false;
      live.scope.powerUpTarget = null;
      live.scope.subInId = live.scope.subInId && live.view.benchA.some((c) => c.id === live.scope.subInId)
        ? live.scope.subInId
        : live.view.benchA[0]?.id || "";
      live.scope.activeSheet = "pre-sub";
      live.onRender();
    });

    newRail.querySelectorAll("[data-bench-pop-card]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const live = phoneEl._bmLive;
        if (!live) return;
        const bid = btn.dataset.benchPopCard;
        if (live.view.benchA.length > 1) {
          live.scope.subInId = bid;
          live.onRender();
        }
      });
    });
  }

  if (newDock) {
    const removeHoldPreviewOverlay = () => {
      phoneEl.querySelector(".bm-hold-preview")?.remove();
    };
    const showHoldPreviewOverlay = (cardId) => {
      const live = phoneEl._bmLive;
      if (!live) return;
      const card = (live.view.ownHand || []).find((c) => c.id === cardId);
      if (!card) return;
      removeHoldPreviewOverlay();
      const chem = getHandCardChemSummary(card);
      const pct = Math.round((chem.pct || 0) * 100);
      const era = formatEraText(card);
      const roleBits = [card.tier, era, card.team].filter(Boolean).join(" · ");
      const gkBit = card.isGK ? (card.isHybridGK ? " · GK/O" : " · GK") : "";
      const links = buildReceivedChemLines(card).slice(0, 3);
      const linksHtml = links.length > 0
        ? links.map((l) => `<div class="bm-hold-preview-link">${esc(l)}</div>`).join("")
        : `<div class="bm-hold-preview-link is-muted">No incoming links yet</div>`;

      const el = document.createElement("div");
      el.className = "bm-hold-preview";
      el.setAttribute("role", "tooltip");
      el.innerHTML = `
        <div class="bm-hold-preview-name">${esc(card.name)}</div>
        <div class="bm-hold-preview-meta">${esc(roleBits)}${esc(gkBit)}</div>
        <div class="bm-hold-preview-chem">Chem ${chem.tier}/3 (+${pct}%)</div>
        ${linksHtml}
      `;
      phoneEl.appendChild(el);
      triggerHaptic(8);
    };

    newDock.querySelector('[data-bm-action="open-peek"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      live.scope.activeSheet = "peek";
      live.onRender();
    });

    newDock.querySelectorAll("[data-hand-card]").forEach((btn) => {
      btn.addEventListener("dragstart", (e) => e.preventDefault());

      if (isArrange && onSetDeckOrder && scope.activeSheet !== "pre-sub") {
        btn.addEventListener("pointerdown", (e) => {
          const live = phoneEl._bmLive;
          if (!live || (e.pointerType === "mouse" && e.button !== 0)) return;
          e.preventDefault();
          const cardId = btn.dataset.handCard;
          const startX = e.clientX;
          const startY = e.clientY;
          const pointerId = e.pointerId;
          try { btn.setPointerCapture?.(pointerId); } catch {}
          let dragging = false;
          let holdActive = false;
          let currentOrder = live.view.ownHand.map((c) => c.id);
          let holdTimer = setTimeout(() => {
            holdTimer = null;
            if (!dragging) {
              holdActive = true;
              showHoldPreviewOverlay(cardId);
            }
          }, 350);

          const cancelHoldTimer = () => {
            if (holdTimer) {
              clearTimeout(holdTimer);
              holdTimer = null;
            }
          };

          const onMove = (ev) => {
            const dx = Math.abs(ev.clientX - startX);
            const dy = Math.abs(ev.clientY - startY);
            if (dx > 8 || dy > 8) cancelHoldTimer();
            if (holdActive) return;
            if (!dragging && dx > 8) {
              dragging = true;
              live.scope.draggingCardId = cardId;
              btn.classList.add("is-dragging");
            }
            if (!dragging) return;
            const grid = btn.closest(".bm-hand-grid") || phoneEl.querySelector(".bm-hand-grid");
            if (!grid) return;
            const rect = grid.getBoundingClientRect();
            if (rect.width <= 0) return;
            const relX = Math.max(0, Math.min(rect.width - 1, ev.clientX - rect.left));
            const targetIdx = Math.max(
              0,
              Math.min(currentOrder.length - 1, Math.floor((relX / rect.width) * currentOrder.length))
            );
            const currentIdx = currentOrder.indexOf(cardId);
            if (currentIdx >= 0 && targetIdx !== currentIdx) {
              const refNode = currentIdx < targetIdx
                ? (grid.children[targetIdx + 1] || null)
                : (grid.children[targetIdx] || null);
              grid.insertBefore(btn, refNode);

              const nextOrder = [...currentOrder];
              nextOrder.splice(currentIdx, 1);
              nextOrder.splice(targetIdx, 0, cardId);
              currentOrder = nextOrder;
              live.onSetDeckOrder?.(nextOrder);

              const orderedCards = currentOrder.map((id) => live.cardsById.get(id)).filter(Boolean);
              const chemEval = evaluateHandChemistry(
                orderedCards,
                live.chemistryData,
                configForSide(live.match.config, "A")
              );
              for (const el of grid.children) {
                const cId = el.dataset.handCard;
                const chem = chemEval.byCardId?.[cId] || { tier: 0, pct: 0 };
                const tierCount = Math.max(0, Math.min(3, Number(chem.tier) || 0));
                const cardObj = live.cardsById.get(cId);
                if (cardObj) {
                  el.title = `${cardObj.name}${cardObj.tier ? ` (${cardObj.tier})` : ""} · Chem ${tierCount}/3`;
                }
                const miniPips = el.querySelector(".bm-mini-pips");
                if (miniPips) {
                  const dotColor = miniPips.dataset.dotColor || "currentColor";
                  miniPips.title = `Chem ${tierCount}/3 (+${Math.round((chem.pct || 0) * 100)}%)`;
                  miniPips.innerHTML = Array.from({ length: tierCount }, () =>
                    `<span class="bm-mini-pip" style="background:${esc(dotColor)};"></span>`
                  ).join("");
                } else {
                  const plainPips = el.querySelector(".bm-plain-pips");
                  if (plainPips) {
                    plainPips.innerHTML = Array.from({ length: tierCount }, () =>
                      `<span class="bm-plain-pip"></span>`
                    ).join("");
                  }
                }
              }
              const maxTier = currentOrder.length * 3;
              const hudPill = phoneEl.querySelector(".bm-hud .bm-hud-pill");
              if (hudPill) {
                hudPill.className = chemEval.totalTier > 0 ? "bm-hud-pill bm-hud-pill-ok" : "bm-hud-pill";
                hudPill.textContent = `Chem ${chemEval.totalTier}/${maxTier}`;
              }
              const railChem = phoneEl.querySelector(".bm-action-left > span");
              if (railChem && railChem.textContent.startsWith("Chem ")) {
                railChem.textContent = `Chem ${chemEval.totalTier}/${maxTier}`;
              }
            }
          };

          const onEnd = () => {
            cancelHoldTimer();
            removeHoldPreviewOverlay();
            try {
              if (btn.hasPointerCapture?.(pointerId)) {
                btn.releasePointerCapture(pointerId);
              }
            } catch {}
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onEnd);
            window.removeEventListener("pointercancel", onEnd);
            btn.classList.remove("is-dragging");
            live.scope.draggingCardId = null;
            if (holdActive) {
              live.scope.suppressClickUntil = Date.now() + 260;
            } else if (dragging) {
              live.scope.suppressClickUntil = Date.now() + 80;
              live.onRender();
            }
          };

          window.addEventListener("pointermove", onMove);
          window.addEventListener("pointerup", onEnd);
          window.addEventListener("pointercancel", onEnd);
        });
      } else {
        btn.addEventListener("pointerdown", (e) => {
          const live = phoneEl._bmLive;
          if (!live || !live.canHoldPreview || (e.pointerType === "mouse" && e.button !== 0)) return;
          const cardId = btn.dataset.handCard;
          const startX = e.clientX;
          const startY = e.clientY;
          let holdActive = false;
          let holdTimer = setTimeout(() => {
            holdTimer = null;
            holdActive = true;
            showHoldPreviewOverlay(cardId);
          }, 350);

          const cleanup = () => {
            if (holdTimer) {
              clearTimeout(holdTimer);
              holdTimer = null;
            }
            removeHoldPreviewOverlay();
            window.removeEventListener("pointermove", onHoldMove);
            window.removeEventListener("pointerup", onHoldEnd);
            window.removeEventListener("pointercancel", onHoldEnd);
          };

          const onHoldMove = (ev) => {
            if (!holdActive && (Math.abs(ev.clientX - startX) > 8 || Math.abs(ev.clientY - startY) > 8)) {
              cleanup();
            }
          };

          const onHoldEnd = () => {
            const wasHeld = holdActive;
            cleanup();
            if (wasHeld) {
              live.scope.suppressClickUntil = Date.now() + 260;
            }
          };

          window.addEventListener("pointermove", onHoldMove);
          window.addEventListener("pointerup", onHoldEnd);
          window.addEventListener("pointercancel", onHoldEnd);
        });
      }

      btn.addEventListener("click", () => {
        const live = phoneEl._bmLive;
        if (!live || Date.now() < (live.scope.suppressClickUntil || 0)) return;
        triggerHaptic(8);
        const cardId = btn.dataset.handCard;
        const handIdx = live.view.ownHand.findIndex((c) => c.id === cardId);
        const lockedSet = new Set(live.view.lockedHandCardIdsA || []);

        if (live.isArrange) {
          if (live.scope.activeSheet === "pre-sub") {
            const benchInId =
              live.scope.subInId && live.view.benchA.some((c) => c.id === live.scope.subInId)
                ? live.scope.subInId
                : live.view.benchA[0]?.id || "";
            if (!lockedSet.has(cardId) && benchInId && live.onArrangeBenchSwap) {
              live.onArrangeBenchSwap(cardId, benchInId);
              live.scope.activeSheet = null;
              live.scope.arrangeSelectedId = null;
              live.onRender();
            }
            return;
          }
          live.scope.arrangeSelectedId = live.scope.arrangeSelectedId === cardId ? null : cardId;
          live.onRender();
          return;
        }

        if (live.view.phase === "select_cards" && live.scope.activeSheet === "sub") {
          const benchInId =
            live.scope.subInId && live.view.benchA.some((c) => c.id === live.scope.subInId)
              ? live.scope.subInId
              : live.view.benchA[0]?.id || "";
          if (!lockedSet.has(cardId) && benchInId && live.onTacticalSub) {
            live.onTacticalSub(cardId, benchInId);
            if (live.scope.stagedCardId === cardId) {
              live.scope.stagedCardId = benchInId;
            }
            live.scope.activeSheet = null;
            live.onRender();
          }
          return;
        }

        if (live.scope.powerUpTarget?.id) {
          const t = live.scope.powerUpTarget;
          if (t.id === "bomb_squad") {
            if (!t.lostCardId) return;
            live.runPowerUpActivate("bomb_squad", { lostCardId: t.lostCardId, targetCardId: cardId });
            live.onRender();
            return;
          }
          if (t.id === "one_five_team") {
            live.runPowerUpActivate("one_five_team", { targetCardId: cardId });
            live.onRender();
            return;
          }
          if (t.id === "exchange_student") {
            if (handIdx < 0 || handIdx >= live.view.opponentHandCount) return;
            live.runPowerUpActivate("exchange_student", { slotIndex: handIdx });
            live.onRender();
            return;
          }
          if (t.id === "chairman") {
            live.runPowerUpActivate("chairman", { targetCardId: cardId });
            live.onRender();
            return;
          }
          if (t.id === "double_pit") {
            if (handIdx < 1) return;
            t.playedCardId = t.playedCardId === cardId ? "" : cardId;
            live.scope.powerUpError = "";
            live.onRender();
            return;
          }
        }

        if (live.view.phase === "choose_category") {
          live.scope.powerUpArmOpen = false;
          live.scope.previewCardId = live.scope.previewCardId === cardId ? null : cardId;
          live.onRender();
          return;
        }
        if (live.view.phase === "select_cards") {
          live.scope.powerUpArmOpen = false;
          live.scope.stagedCardId = live.scope.stagedCardId === cardId ? null : cardId;
          live.onRender();
        }
      });
    });
  }

  if (newSheet) {
    newSheet.querySelector('[data-bm-action="close-sheet"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      live.scope.activeSheet = null;
      live.scope.powerUpArmOpen = false;
      live.scope.powerUpTarget = null;
      live.scope.powerUpError = "";
      live.onRender();
    });
    newSheet.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) {
        const live = phoneEl._bmLive;
        if (!live) return;
        live.scope.activeSheet = null;
        live.onRender();
      }
    });
  }

  if (newSocial) {
    newSocial.querySelector('[data-bm-action="dismiss-social"]')?.addEventListener("click", () => {
      const live = phoneEl._bmLive;
      if (!live) return;
      triggerHaptic(8);
      if (live.onDismissSocial) live.onDismissSocial();
      live.onRender();
    });
    newSocial.addEventListener("click", (e) => {
      if (e.target === e.currentTarget) {
        const live = phoneEl._bmLive;
        if (!live) return;
        if (live.onDismissSocial) live.onDismissSocial();
        live.onRender();
      }
    });
  }
}

function resolveStandaloneTabContext(ctx) {
  const { appState, campaignState } = ctx;
  const sources = {
    standalone: {
      label: mobileTabState.standaloneLabel,
      match: mobileTabState.standaloneMatch,
      canSpin: mobileTabState.standaloneMatch?.mode === "blind_draft",
      available: Boolean(mobileTabState.standaloneMatch),
    },
    play: {
      label: "Head-to-Head Tab",
      match: appState?.matchState || null,
      canSpin: appState?.matchState?.mode === "blind_draft",
      available: Boolean(appState?.matchState),
    },
    "campaign-a": {
      label: "Campaign A",
      match: campaignState?.runA?.activeMatch || null,
      canSpin: false,
      available: Boolean(campaignState?.runA?.activeMatch),
    },
    "campaign-b": {
      label: "Campaign B",
      match: campaignState?.runB?.activeMatch || null,
      canSpin: false,
      available: Boolean(campaignState?.runB?.activeMatch),
    },
    "campaign-c": {
      label: "Campaign C",
      match: campaignState?.runC?.activeMatch || null,
      canSpin: false,
      available: Boolean(campaignState?.runC?.activeMatch),
    },
  };

  if (!sources[mobileTabState.source]?.available) {
    mobileTabState.source = "standalone";
  }
  const active = sources[mobileTabState.source];
  return {
    sources,
    activeSource: mobileTabState.source,
    match: active.match,
    canSpin: active.canSpin,
  };
}

function renderCardCodesDrawerHtml() {
  if (!mobileTabState.codesDrawerOpen) return "";
  const codes = getTierDesignCodes();
  const group = getActiveSilhouetteGroup();
  const groupLabel = group === "ret" ? "Retro Pixel (ret)" : "Modern Shaded (mod)";
  const hasOverrides = hasCustomTierOverrides();

  return `
    <div class="bm-codes-drawer" id="bmCardCodesDrawer">
      <div class="bm-codes-drawer-head">
        <div>
          <strong>Card Lab Design Codes (CL2)</strong>
          <span class="badge">Silhouette Group: ${esc(groupLabel)}</span>
          ${hasOverrides ? '<span class="badge badge-warn">Custom Overrides Active</span>' : '<span class="badge badge-ok">Defaults</span>'}
        </div>
        <div class="bm-codes-drawer-actions">
          <button type="button" id="bmApplyCodesBtn" class="primary">Apply Codes</button>
          <button type="button" id="bmResetCodesBtn">Reset to Defaults</button>
        </div>
      </div>
      <div class="bm-codes-grid">
        ${TIER_ORDER.map((tier) => `
          <label class="bm-code-row">
            <span class="bm-code-tier">${esc(tier)}</span>
            <input type="text" class="bm-code-input" data-bm-tier-code="${esc(tier)}" value="${esc(codes[tier])}" spellcheck="false" />
          </label>
        `).join("")}
      </div>
      ${
        mobileTabState.codesMessage
          ? `<div class="${mobileTabState.codesIsError ? "cl-msg-err" : "cl-msg-ok"}">${esc(mobileTabState.codesMessage)}</div>`
          : `<div class="muted" style="font-size:11px;">Saved to localStorage. Career's silhouette sets the single pose group (Retro vs Modern) for all cards.</div>`
      }
    </div>
  `;
}

function buildFullscreenPlayUrl() {
  const params = new URLSearchParams();
  params.set("play", "1");
  params.set("deck", String(mobileTabState.standaloneDeckSize === 7 ? 7 : 5));
  if (mobileTabState.standaloneWithBench) params.set("sub", "1");
  if (mobileTabState.standaloneDraft && !mobileTabState.standaloneDraft.complete) {
    params.set("draft", "1");
    params.set("offer", String(mobileTabState.standaloneOfferSize === 3 ? 3 : 2));
  }
  return `./sandbox.html?${params.toString()}`;
}

function renderToolbarHtml(sources, activeSource) {
  const [w, h] = mobileTabState.viewportPreset.split("x");
  const styled = getStyledCardsEnabled();
  const playUrl = buildFullscreenPlayUrl();
  return `
    <div class="bm-toolbar">
      <div class="bm-toolbar-group">
        <strong>Source:</strong>
        <select id="bmSourceSelect">
          <option value="standalone" ${activeSource === "standalone" ? "selected" : ""}>${esc(sources.standalone.label)}</option>
          <option value="play" ${activeSource === "play" ? "selected" : ""} ${sources.play.available ? "" : "disabled"}>H2H Match ${sources.play.available ? "(Live)" : "(None)"}</option>
          <option value="campaign-a" ${activeSource === "campaign-a" ? "selected" : ""} ${sources["campaign-a"].available ? "" : "disabled"}>Campaign A ${sources["campaign-a"].available ? "(Live)" : "(None)"}</option>
          <option value="campaign-b" ${activeSource === "campaign-b" ? "selected" : ""} ${sources["campaign-b"].available ? "" : "disabled"}>Campaign B ${sources["campaign-b"].available ? "(Live)" : "(None)"}</option>
          <option value="campaign-c" ${activeSource === "campaign-c" ? "selected" : ""} ${sources["campaign-c"].available ? "" : "disabled"}>Campaign C ${sources["campaign-c"].available ? "(Live)" : "(None)"}</option>
        </select>
        <button id="bmQuickBo5">New Bo5</button>
        <button id="bmQuickBo7">New Bo7</button>
        <button id="bmQuickSub">New Bo7 + Sub</button>
        <button id="bmCalendarMode">Campaign</button>
        <button id="bmResetDraft" class="primary">Reset Draft</button>
        <a id="bmFullscreenLink" class="bm-fullscreen-link" href="${esc(playUrl)}">Full-Screen Play ↗</a>
      </div>

      <div class="bm-toolbar-group">
        <div class="bm-style-toggle" role="group" aria-label="Card display style">
          <button type="button" data-bm-styled-mode="styled" class="${styled ? "is-active" : ""}">Styled Cards</button>
          <button type="button" data-bm-styled-mode="plain" class="${!styled ? "is-active" : ""}">Plain UI</button>
        </div>
        <button type="button" id="bmToggleCodesDrawer" class="${mobileTabState.codesDrawerOpen ? "primary" : ""}">
          Card Codes ${mobileTabState.codesDrawerOpen ? "▴" : "▾"}
        </button>
      </div>

      <div class="bm-toolbar-group">
        <label>Draft:
          <select id="bmOfferSizeSelect">
            <option value="3" ${mobileTabState.standaloneOfferSize === 3 ? "selected" : ""}>1 of 3</option>
            <option value="2" ${mobileTabState.standaloneOfferSize === 2 ? "selected" : ""}>1 of 2</option>
          </select>
        </label>
        <label>Pool:
          <select id="bmPoolSelect">
            <option value="Mixed" ${mobileTabState.standalonePool === "Mixed" ? "selected" : ""}>Mixed</option>
            <option value="Open" ${mobileTabState.standalonePool === "Open" ? "selected" : ""}>Open</option>
            <option value="Female" ${mobileTabState.standalonePool === "Female" ? "selected" : ""}>Female</option>
          </select>
        </label>
        <label>AI:
          <select id="bmAiSelect">
            <option value="club_knowledge" ${mobileTabState.standaloneAi === "club_knowledge" ? "selected" : ""}>Club Knowledge</option>
            <option value="random" ${mobileTabState.standaloneAi === "random" ? "selected" : ""}>Random</option>
            <option value="optimal" ${mobileTabState.standaloneAi === "optimal" ? "selected" : ""}>Optimal</option>
          </select>
        </label>
        <label>Phone:
          <select id="bmViewportSelect">
            <option value="360x667" ${mobileTabState.viewportPreset === "360x667" ? "selected" : ""}>360×667 (Small)</option>
            <option value="390x780" ${mobileTabState.viewportPreset === "390x780" ? "selected" : ""}>390×780 (Standard)</option>
            <option value="430x844" ${mobileTabState.viewportPreset === "430x844" ? "selected" : ""}>430×844 (Large)</option>
          </select>
        </label>
        <label>Power-Up:
          <select id="bmLockPowerUp">
            <option value="" ${!mobileTabState.lockedPowerUpA ? "selected" : ""}>Random (Default)</option>
            ${POWERUP_CATALOG.map((p) => `<option value="${esc(p.id)}" ${mobileTabState.lockedPowerUpA === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
          </select>
        </label>
        <label><input id="bmRevealStats" type="checkbox" ${mobileTabState.revealOwnStats ? "checked" : ""} /> Dev: Reveal Own Stats</label>
      </div>
      <span class="muted">Frame: ${esc(w)}×${esc(h)}px (full-screen on mobile)</span>
    </div>
    ${renderCardCodesDrawerHtml()}
  `;
}

export function renderPubDraftPhoneHtml({
  draft,
  prePickedCards = [],
  cardsById,
  statMeta,
  chemistryData,
  config,
  revealOwnStats = false,
  viewportPreset = mobileTabState.viewportPreset,
  pickAttr = "data-draft-pick",
  pickBtnClass = "",
} = {}) {
  preloadCardSilhouettes(getActiveSilhouetteGroup());
  preloadAllPowerUpIconsIdle();
  const [vw, vh] = String(viewportPreset || "390x780").split("x");
  const currentPicked = (draft?.pickedIds || []).map((id) => cardsById.get(id)).filter(Boolean);
  const pickedCards = [...prePickedCards, ...currentPicked];
  const offerCards = (draft?.currentOffer || []).map((id) => cardsById.get(id)).filter(Boolean);

  const gridCls =
    offerCards.length <= 2
      ? "bm-draft-grid bm-draft-grid-2"
      : offerCards.length === 3
        ? "bm-draft-grid bm-draft-grid-3"
        : "bm-draft-grid";

  const cardsHtml = offerCards.map((raw) => {
    const card = sanitizeCard(raw, { revealStats: revealOwnStats });
    const cardMarkup = renderCardHtml(card, getCardDesignOpts(card), {
      compact: true,
      hideStats: !revealOwnStats,
      footerHtml: "",
      cardClass: "bm-draft-cl-card",
    });
    const cls = ["bm-draft-styled-btn", pickBtnClass].filter(Boolean).join(" ");
    return `
      <button type="button" class="${esc(cls)}" ${pickAttr}="${esc(card.id)}" title="${esc(card.name)}">
        ${cardMarkup}
      </button>
    `;
  }).join("");

  const chemEval = pickedCards.length > 0
    ? evaluateHandChemistry(pickedCards, chemistryData, configForSide(config, "A"))
    : { byCardId: {} };

  const dockCardsHtml = pickedCards.map((c) => {
    const chem = chemEval.byCardId?.[c.id] || { tier: 0, pct: 0 };
    return renderMiniCardTopHtml(c, getCardDesignOpts(c), {
      selected: false,
      isStatic: true,
      chemTier: chem.tier || 0,
      chemPct: chem.pct || 0,
      forceRect: true,
      fullName: true,
    });
  }).join("");

  const dockCls = pickedCards.length === 0
    ? "bm-hand-dock bm-hand-dock-styled bm-draft-dock-empty"
    : "bm-hand-dock bm-hand-dock-styled";

  return `
    <div class="bm-stage-wrap">
      <div class="bm-phone bm-phone-styled" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        <div class="bm-arena">
          <div class="bm-draft-list">
            <div class="${gridCls}">${cardsHtml}</div>
          </div>
        </div>
        <div class="${dockCls}">
          <div class="bm-hand-grid bm-hand-grid-styled" style="--bm-hand-count:${Math.max(1, pickedCards.length)};">
            ${dockCardsHtml}
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderStandaloneDraftPhone(mountEl, ctx) {
  const draft = mobileTabState.standaloneDraft;
  const cfg = ctx.getRuntimeConfig();
  const styledCards = getStyledCardsEnabled();
  const [vw, vh] = String(mobileTabState.viewportPreset || "390x780").split("x");
  const pickedCards = draft.pickedIds.map((id) => ctx.cardsById.get(id)).filter(Boolean);
  const offerCards = draft.currentOffer.map((id) => ctx.cardsById.get(id)).filter(Boolean);

  if (styledCards) {
    mountEl.innerHTML = renderPubDraftPhoneHtml({
      draft,
      cardsById: ctx.cardsById,
      statMeta: ctx.statMeta,
      chemistryData: ctx.chemistryData,
      config: cfg,
      revealOwnStats: mobileTabState.revealOwnStats,
      viewportPreset: mobileTabState.viewportPreset,
      pickAttr: "data-draft-pick",
      pickBtnClass: "",
    });
  } else {
    const offersHtml = offerCards.map((raw) => {
      const card = sanitizeCard(raw, { revealStats: mobileTabState.revealOwnStats });
      const ov = getCardChemistryOverview(raw, [...pickedCards, raw], ctx.statMeta, ctx.chemistryData, cfg);
      const chemTier = ov?.tier || 0;
      const chemTxt = chemTier > 0 ? `${chemTier}/3 (+${Math.round((ov.pct || 0) * 100)}%) · ${esc(ov.reason)}` : "0/3 (no link yet)";
      const statsPreview = mobileTabState.revealOwnStats && card.stats
        ? `<div class="muted" style="font-size:11px;">GPG ${fmtStat(card.stats.gpg)} · WR ${fmtStat(card.stats.winRate)}% · Conc ${fmtStat(card.stats.concededPerGame)}</div>`
        : "";
      return `
        <button type="button" class="bm-draft-card" data-draft-pick="${esc(card.id)}">
          <div class="bm-draft-card-head">
            <span class="bm-draft-card-name">${esc(card.name)}</span>
            <span class="muted" style="font-size:11px;">Tap to pick</span>
          </div>
          <div class="bm-badge-row">${formatRoleBadges(card)}</div>
          <div class="muted" style="font-size:11px;">With hand: ${chemTxt}</div>
          ${statsPreview}
        </button>
      `;
    }).join("");

    const bottomHtml = pickedCards.length === 0
      ? `
        <div class="bm-hand-dock">
          <div class="bm-hand-collapsed">
            <span><strong>Drafted:</strong> 0 / ${draft.deckSize} cards</span>
            <span class="muted">${esc(draft.pool)} Pool</span>
          </div>
        </div>
      `
      : `
        <div class="bm-hand-dock">
          <div class="bm-hand-grid" style="--bm-hand-count:${pickedCards.length};">
            ${pickedCards.map((c) => `
              <div class="bm-hand-card bm-hand-card-static" title="${esc(c.name)}">
                <span class="bm-hand-vname">${esc(c.name)}</span>
              </div>
            `).join("")}
          </div>
        </div>
      `;

    const formatLabel = `Bo${draft.deckSize}${mobileTabState.standaloneWithBench ? "+Sub" : ""}`;
    mountEl.innerHTML = `
      <div class="bm-stage-wrap">
        <div class="bm-phone" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
          <div class="bm-hud">
            <span class="bm-hud-score">Draft (1 of ${draft.offerSize})</span>
            <span class="bm-hud-round">Pick ${pickedCards.length + 1} / ${draft.deckSize}</span>
            <span class="bm-hud-pill">${esc(formatLabel)}</span>
          </div>
          <div class="bm-arena" style="justify-content:flex-start;">
            <div class="bm-draft-list">
              ${offersHtml}
              <div class="bm-draft-actions">
                <button type="button" id="bmPhoneResetDraft">Reset Draft</button>
              </div>
            </div>
          </div>
          ${bottomHtml}
        </div>
      </div>
    `;
  }

  mountEl.querySelectorAll("[data-draft-pick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(8);
      const next = pickDraftCandidate(
        mobileTabState.standaloneDraft,
        btn.dataset.draftPick,
        ctx.cardsData.cards,
        cfg
      );
      if (next.complete) {
        finalizeStandaloneDraft(ctx, next.pickedIds);
      } else {
        mobileTabState.standaloneDraft = next;
      }
      ctx.onRender();
    });
  });

  mountEl.querySelector("#bmPhoneResetDraft")?.addEventListener("click", () => {
    startStandaloneDraft(ctx, {
      deckSize: mobileTabState.standaloneDeckSize,
      withBench: mobileTabState.standaloneWithBench,
      offerSize: mobileTabState.standaloneOfferSize,
    });
    ctx.onRender();
  });
}

export function renderBattleMobileTab(container, ctx) {
  if (!mobileTabState.standaloneMatch && !mobileTabState.standaloneDraft) {
    const launch = ctx.playLaunchOpts;
    if (launch?.pool) mobileTabState.standalonePool = launch.pool;
    if (launch?.ai) mobileTabState.standaloneAi = launch.ai;
    if (launch?.draft) {
      startStandaloneDraft(ctx, {
        deckSize: launch.deckSize || 5,
        withBench: Boolean(launch.withBench),
        offerSize: launch.offerSize || 2,
      });
    } else {
      startQuickStandaloneMatch(ctx, {
        deckSize: launch?.deckSize || 5,
        withBench: Boolean(launch?.withBench),
      });
    }
  }

  const fullscreenPlay = Boolean(ctx.fullscreenPlay);
  const { sources, activeSource, match, canSpin } = resolveStandaloneTabContext(ctx);
  let mountEl = fullscreenPlay ? container.querySelector("#bmStandaloneMount") : null;
  if (!mountEl) {
    container.innerHTML = `
      <div class="bm-root${fullscreenPlay ? " bm-root-fullscreen" : ""}">
        ${fullscreenPlay ? "" : renderToolbarHtml(sources, activeSource)}
        <div id="bmStandaloneMount"></div>
      </div>
    `;
    mountEl = container.querySelector("#bmStandaloneMount");
  }

  if (activeSource === "standalone" && mobileTabState.standaloneDraft && !mobileTabState.standaloneDraft.complete) {
    renderStandaloneDraftPhone(mountEl, ctx);
  } else {
    const finishedFooterHtml = activeSource === "standalone"
      ? `<button type="button" data-bm-action="play-again" class="primary bm-next-btn">Play New Bo${match.deckSize} Match</button>`
      : `<div class="muted" style="text-align:center;">Live ${esc(activeSource)} match complete — switch tab to continue campaign progression.</div>`;

    mountEmbeddedMobileBattle(mountEl, {
      scopeKey: activeSource,
      match,
      cardsData: ctx.cardsData,
      cardsById: ctx.cardsById,
      chemistryData: ctx.chemistryData,
      statMeta: ctx.statMeta,
      revealOwnStats: mobileTabState.revealOwnStats,
      viewportPreset: mobileTabState.viewportPreset,
      canSpin,
      finishedFooterHtml,
      onSetDeckOrder: (orderedCardIds) => {
        if (activeSource === "standalone") {
          mobileTabState.standaloneMatch = setDeckOrder(mobileTabState.standaloneMatch, "A", orderedCardIds);
        } else if (activeSource === "play") {
          ctx.appState.matchState = setDeckOrder(ctx.appState.matchState, "A", orderedCardIds);
        } else if (activeSource === "campaign-a") {
          ctx.campaignState.runA = setCampaignADeckOrder(ctx.campaignState.runA, orderedCardIds);
        } else if (activeSource === "campaign-b") {
          ctx.campaignState.runB = setCampaignBDeckOrder(ctx.campaignState.runB, orderedCardIds);
        } else if (activeSource === "campaign-c") {
          ctx.campaignState.runC = setDailyDeckOrder(ctx.campaignState.runC, orderedCardIds);
        }
      },
      onLockDeckOrder: () => {
        if (activeSource === "standalone") {
          let next = lockDeckOrder(mobileTabState.standaloneMatch, "A", ctx.cardsData, ctx.chemistryData);
          next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
          mobileTabState.standaloneMatch = next;
        } else if (activeSource === "play") {
          let next = lockDeckOrder(ctx.appState.matchState, "A", ctx.cardsData, ctx.chemistryData);
          next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, ctx.setup.aiDifficulty);
          ctx.appState.matchState = next;
        } else if (activeSource === "campaign-a") {
          ctx.campaignState.runA = lockCampaignADeckOrder(ctx.campaignState.runA, ctx.cardsData, ctx.chemistryData);
        } else if (activeSource === "campaign-b") {
          ctx.campaignState.runB = lockCampaignBDeckOrder(ctx.campaignState.runB, ctx.cardsData, ctx.chemistryData);
        } else if (activeSource === "campaign-c") {
          ctx.campaignState.runC = lockDailyDeckOrder(ctx.campaignState.runC, ctx.cardsData, ctx.chemistryData);
        }
      },
      onChoosePowerUp: (powerUpId) => {
        if (activeSource === "standalone") {
          let next = choosePowerUp(mobileTabState.standaloneMatch, "A", powerUpId, ctx.cardsData, ctx.chemistryData);
          next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
          mobileTabState.standaloneMatch = next;
        } else if (activeSource === "play") {
          let next = choosePowerUp(ctx.appState.matchState, "A", powerUpId, ctx.cardsData, ctx.chemistryData);
          next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, ctx.setup.aiDifficulty);
          ctx.appState.matchState = next;
        } else if (activeSource === "campaign-a") {
          ctx.campaignState.runA = chooseCampaignAPowerUp(ctx.campaignState.runA, powerUpId, ctx.cardsData, ctx.chemistryData);
        } else if (activeSource === "campaign-b") {
          ctx.campaignState.runB = chooseCampaignBPowerUp(ctx.campaignState.runB, powerUpId, ctx.cardsData, ctx.chemistryData);
        } else if (activeSource === "campaign-c") {
          ctx.campaignState.runC = chooseDailyPowerUp(ctx.campaignState.runC, powerUpId, ctx.cardsData, ctx.chemistryData);
        }
      },
      onArrangeBenchSwap: (outId, inId) => {
        if (activeSource === "standalone") {
          mobileTabState.standaloneMatch = swapArrangeBenchCard(
            mobileTabState.standaloneMatch,
            outId,
            inId,
            ctx.cardsData
          );
        } else if (activeSource === "play") {
          ctx.appState.matchState = swapArrangeBenchCard(
            ctx.appState.matchState,
            outId,
            inId,
            ctx.cardsData
          );
        } else if (activeSource === "campaign-a") {
          ctx.campaignState.runA = swapCampaignAArrangeBench(
            ctx.campaignState.runA,
            outId,
            inId,
            ctx.cardsData
          );
        }
      },
      onChooseCategory: (statKey) => {
      if (activeSource === "standalone") {
        let next = chooseCategory(mobileTabState.standaloneMatch, "A", statKey);
        next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
        mobileTabState.standaloneMatch = next;
      } else if (activeSource === "play") {
        let next = chooseCategory(ctx.appState.matchState, "A", statKey);
        next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, ctx.setup.aiDifficulty);
        ctx.appState.matchState = next;
      } else if (activeSource === "campaign-a") {
        ctx.campaignState.runA = chooseCampaignACategory(
          ctx.campaignState.runA,
          statKey,
          ctx.cardsData,
          ctx.chemistryData
        );
      } else if (activeSource === "campaign-b") {
        ctx.campaignState.runB = chooseCampaignBCategory(
          ctx.campaignState.runB,
          statKey,
          ctx.cardsData,
          ctx.chemistryData
        );
      } else if (activeSource === "campaign-c") {
        const res = chooseDailyCategory(
          ctx.campaignState.runC,
          statKey,
          ctx.cardsData,
          ctx.chemistryData
        );
        ctx.campaignState.runC = res.run;
      }
    },
    onPlayCard: (cardId) => {
      if (activeSource === "standalone") {
        let next = playCard(mobileTabState.standaloneMatch, "A", cardId, ctx.cardsData, ctx.chemistryData);
        next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
        mobileTabState.standaloneMatch = next;
        return next;
      }
      if (activeSource === "play") {
        let next = playCard(ctx.appState.matchState, "A", cardId, ctx.cardsData, ctx.chemistryData);
        next = advanceStandaloneAi(next, ctx.cardsData, ctx.chemistryData, ctx.setup.aiDifficulty);
        ctx.appState.matchState = next;
        return next;
      }
      if (activeSource === "campaign-a") {
        const prevWins = ctx.campaignState.runA.wins;
        ctx.campaignState.runA = playCampaignACard(
          ctx.campaignState.runA,
          cardId,
          ctx.cardsData,
          ctx.chemistryData
        );
        if (ctx.campaignState.runA.wins > prevWins && ctx.campaignState.runA.lastRewardDelta) {
          ctx.applyRewardDelta(`Campaign A Match ${ctx.campaignState.runA.wins}`, ctx.campaignState.runA.lastRewardDelta);
        }
        return ctx.campaignState.runA.activeMatch;
      }
      if (activeSource === "campaign-b") {
        const prevStatus = ctx.campaignState.runB.status;
        ctx.campaignState.runB = playCampaignBCard(
          ctx.campaignState.runB,
          cardId,
          ctx.cardsData,
          ctx.chemistryData
        );
        if (prevStatus !== "won" && ctx.campaignState.runB.status === "won" && ctx.campaignState.runB.lastRewardDelta) {
          ctx.applyRewardDelta("Campaign B Cleared (6/6)", ctx.campaignState.runB.lastRewardDelta);
        }
        return ctx.campaignState.runB.activeMatch;
      }
      if (activeSource === "campaign-c") {
        const res = playDailyCard(
          ctx.campaignState.runC,
          cardId,
          ctx.cardsData,
          ctx.chemistryData
        );
        ctx.campaignState.runC = res.run;
        if (res.claimRecord) {
          ctx.devState.dailyClaims[res.claimRecord.dayKey] = res.claimRecord;
          if (res.claimRecord.reward) {
            ctx.applyRewardDelta(`Daily Challenge (${res.claimRecord.dayKey})`, res.claimRecord.reward);
          }
        }
        return ctx.campaignState.runC.activeMatch;
      }
      return null;
    },
    onTacticalSub: (outId, inId) => {
      if (activeSource === "standalone") {
        mobileTabState.standaloneMatch = applyTacticalSub(
          mobileTabState.standaloneMatch,
          outId,
          inId,
          ctx.cardsData
        );
      } else if (activeSource === "play") {
        ctx.appState.matchState = applyTacticalSub(ctx.appState.matchState, outId, inId, ctx.cardsData);
      } else if (activeSource === "campaign-a") {
        ctx.campaignState.runA = useCampaignATacticalSub(
          ctx.campaignState.runA,
          outId,
          inId,
          ctx.cardsData
        );
      }
    },
    onActivatePowerUp: (powerUpId, payload) => {
      if (activeSource === "standalone") {
        mobileTabState.standaloneMatch = activatePowerUp(
          mobileTabState.standaloneMatch,
          "A",
          powerUpId,
          payload,
          ctx.cardsData,
          ctx.chemistryData
        );
      } else if (activeSource === "play") {
        ctx.appState.matchState = activatePowerUp(
          ctx.appState.matchState,
          "A",
          powerUpId,
          payload,
          ctx.cardsData,
          ctx.chemistryData
        );
      } else if (activeSource === "campaign-a") {
        ctx.campaignState.runA = useCampaignAPowerUp(
          ctx.campaignState.runA,
          powerUpId,
          payload,
          ctx.cardsData,
          ctx.chemistryData
        );
      } else if (activeSource === "campaign-b") {
        ctx.campaignState.runB = useCampaignBPowerUp(
          ctx.campaignState.runB,
          powerUpId,
          payload,
          ctx.cardsData,
          ctx.chemistryData
        );
      } else if (activeSource === "campaign-c") {
        ctx.campaignState.runC = useDailyPowerUp(
          ctx.campaignState.runC,
          powerUpId,
          payload,
          ctx.cardsData,
          ctx.chemistryData
        );
      }
    },
    onResolveTimeout: (statKey) => {
      if (activeSource === "standalone") {
        mobileTabState.standaloneMatch = resolveTimeoutCategory(
          mobileTabState.standaloneMatch,
          "A",
          statKey
        );
      } else if (activeSource === "play") {
        ctx.appState.matchState = resolveTimeoutCategory(
          ctx.appState.matchState,
          "A",
          statKey
        );
      } else if (activeSource === "campaign-a") {
        ctx.campaignState.runA = resolveCampaignATimeout(ctx.campaignState.runA, statKey);
      } else if (activeSource === "campaign-b") {
        ctx.campaignState.runB = resolveCampaignBTimeout(ctx.campaignState.runB, statKey);
      } else if (activeSource === "campaign-c") {
        ctx.campaignState.runC = resolveDailyTimeout(ctx.campaignState.runC, statKey);
      }
    },
    onResolveOneFivePick: (chosenCardId) => {
      if (activeSource === "standalone") {
        mobileTabState.standaloneMatch = resolveOneFiveTeamPick(
          mobileTabState.standaloneMatch,
          "A",
          chosenCardId,
          ctx.cardsData
        );
      } else if (activeSource === "play") {
        ctx.appState.matchState = resolveOneFiveTeamPick(
          ctx.appState.matchState,
          "A",
          chosenCardId,
          ctx.cardsData
        );
      } else if (activeSource === "campaign-a") {
        ctx.campaignState.runA = resolveCampaignAOneFivePick(
          ctx.campaignState.runA,
          chosenCardId,
          ctx.cardsData
        );
      } else if (activeSource === "campaign-b") {
        ctx.campaignState.runB = resolveCampaignBOneFivePick(
          ctx.campaignState.runB,
          chosenCardId,
          ctx.cardsData
        );
      } else if (activeSource === "campaign-c") {
        ctx.campaignState.runC = resolveDailyOneFivePick(
          ctx.campaignState.runC,
          chosenCardId,
          ctx.cardsData
        );
      }
    },
    onPlayAgain: () => {
      const opts = {
        deckSize: match.deckSize,
        withBench: (match.maxTacticalSubsA || 0) > 0,
      };
      if (match.mode === "blind_draft") {
        startStandaloneDraft(ctx, {
          ...opts,
          offerSize: mobileTabState.standaloneOfferSize,
        });
      } else {
        startQuickStandaloneMatch(ctx, opts);
      }
    },
    onRender: ctx.onRender,
  });
  }

  // Toolbar listeners
  document.getElementById("bmSourceSelect")?.addEventListener("change", (e) => {
    mobileTabState.source = e.target.value;
    clearMobileScopeState(mobileTabState.source);
    ctx.onRender();
  });
  document.getElementById("bmQuickBo5")?.addEventListener("click", () => {
    startQuickStandaloneMatch(ctx, { deckSize: 5, withBench: false });
    ctx.onRender();
  });
  document.getElementById("bmQuickBo7")?.addEventListener("click", () => {
    startQuickStandaloneMatch(ctx, { deckSize: 7, withBench: false });
    ctx.onRender();
  });
  document.getElementById("bmQuickSub")?.addEventListener("click", () => {
    startQuickStandaloneMatch(ctx, { deckSize: 7, withBench: true });
    ctx.onRender();
  });
  document.getElementById("bmCalendarMode")?.addEventListener("click", () => {
    const pool = mobileTabState.standalonePool || "Mixed";
    clearMobileScopeState("campaign-a");
    if (ctx.campaignState) {
      const seed = String(Math.floor(Math.random() * 1e9));
      ctx.campaignState.poolA = pool;
      ctx.campaignState.seedA = seed;
      ctx.campaignState.trainingCalendarGateA = false;
      ctx.campaignState.postWinSpinAnimatingA = false;
      ctx.campaignState.postWinSwapSelectedIdA = null;
      ctx.campaignState.shopRespinPickingA = false;
      ctx.campaignState.socialDismissedMatchA = false;
      ctx.campaignState.runA = createCampaignARun({
        pool,
        cardsData: ctx.cardsData,
        chemistryData: ctx.chemistryData,
        seed,
        config: ctx.getRuntimeConfig ? ctx.getRuntimeConfig() : undefined,
      });
    }
    if (ctx.appState) {
      ctx.appState.activeTab = "campaign-a";
    }
    ctx.onRender();
  });
  document.getElementById("bmResetDraft")?.addEventListener("click", () => {
    startStandaloneDraft(ctx, {
      deckSize: mobileTabState.standaloneDeckSize,
      withBench: mobileTabState.standaloneWithBench,
      offerSize: mobileTabState.standaloneOfferSize,
    });
    ctx.onRender();
  });
  document.getElementById("bmOfferSizeSelect")?.addEventListener("change", (e) => {
    mobileTabState.standaloneOfferSize = Number(e.target.value) === 2 ? 2 : 3;
    if (mobileTabState.source === "standalone" && mobileTabState.standaloneDraft) {
      startStandaloneDraft(ctx, {
        deckSize: mobileTabState.standaloneDeckSize,
        withBench: mobileTabState.standaloneWithBench,
        offerSize: mobileTabState.standaloneOfferSize,
      });
    }
    ctx.onRender();
  });
  document.getElementById("bmPoolSelect")?.addEventListener("change", (e) => {
    mobileTabState.standalonePool = e.target.value;
    if (mobileTabState.source === "standalone" && mobileTabState.standaloneDraft) {
      startStandaloneDraft(ctx, {
        deckSize: mobileTabState.standaloneDeckSize,
        withBench: mobileTabState.standaloneWithBench,
        offerSize: mobileTabState.standaloneOfferSize,
      });
    } else {
      startQuickStandaloneMatch(ctx, {
        deckSize: mobileTabState.standaloneDeckSize,
        withBench: mobileTabState.standaloneWithBench,
      });
    }
    ctx.onRender();
  });
  document.getElementById("bmAiSelect")?.addEventListener("change", (e) => {
    mobileTabState.standaloneAi = e.target.value;
    ctx.onRender();
  });
  document.getElementById("bmViewportSelect")?.addEventListener("change", (e) => {
    mobileTabState.viewportPreset = e.target.value;
    ctx.onRender();
  });
  document.getElementById("bmLockPowerUp")?.addEventListener("change", (e) => {
    const lockedId = e.target.value;
    mobileTabState.lockedPowerUpA = lockedId;
    if (ctx.setup) ctx.setup.lockedPowerUpA = lockedId;
    if (activeSource === "standalone" && mobileTabState.standaloneMatch) {
      mobileTabState.standaloneMatch = applyLockedPowerUp(mobileTabState.standaloneMatch, lockedId);
    } else if (activeSource === "play" && ctx.appState?.matchState) {
      ctx.appState.matchState = applyLockedPowerUp(ctx.appState.matchState, lockedId);
    } else if (activeSource === "campaign-a" && ctx.campaignState?.runA?.activeMatch) {
      ctx.campaignState.runA = {
        ...ctx.campaignState.runA,
        activeMatch: applyLockedPowerUp(ctx.campaignState.runA.activeMatch, lockedId),
      };
    } else if (activeSource === "campaign-b" && ctx.campaignState?.runB?.activeMatch) {
      ctx.campaignState.runB = {
        ...ctx.campaignState.runB,
        activeMatch: applyLockedPowerUp(ctx.campaignState.runB.activeMatch, lockedId),
      };
    } else if (activeSource === "campaign-c" && ctx.campaignState?.runC?.activeMatch) {
      ctx.campaignState.runC = {
        ...ctx.campaignState.runC,
        activeMatch: applyLockedPowerUp(ctx.campaignState.runC.activeMatch, lockedId),
      };
    }
    ctx.onRender();
  });
  document.getElementById("bmRevealStats")?.addEventListener("change", (e) => {
    mobileTabState.revealOwnStats = e.target.checked;
    ctx.onRender();
  });

  // Styled Cards / Plain UI toggle
  container.querySelectorAll("[data-bm-styled-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      setStyledCardsEnabled(btn.dataset.bmStyledMode === "styled");
      ctx.onRender();
    });
  });

  // Collapsible Card Codes drawer
  document.getElementById("bmToggleCodesDrawer")?.addEventListener("click", () => {
    mobileTabState.codesDrawerOpen = !mobileTabState.codesDrawerOpen;
    mobileTabState.codesMessage = "";
    ctx.onRender();
  });

  const applyDrawerCodes = () => {
    const map = {};
    container.querySelectorAll("[data-bm-tier-code]").forEach((inp) => {
      map[inp.dataset.bmTierCode] = inp.value;
    });
    const res = applyTierDesignCodes(map);
    if (!res.ok) {
      mobileTabState.codesMessage = res.errors.join(" | ");
      mobileTabState.codesIsError = true;
    } else {
      const grp = getActiveSilhouetteGroup();
      mobileTabState.codesMessage = `Applied Card Codes (Silhouette Group: ${grp === "ret" ? "Retro Pixel" : "Modern Shaded"}).`;
      mobileTabState.codesIsError = false;
    }
    ctx.onRender();
  };

  document.getElementById("bmApplyCodesBtn")?.addEventListener("click", applyDrawerCodes);
  container.querySelectorAll("[data-bm-tier-code]").forEach((inp) => {
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyDrawerCodes();
      }
    });
  });

  document.getElementById("bmResetCodesBtn")?.addEventListener("click", () => {
    resetTierDesignCodes();
    mobileTabState.codesMessage = "Reset all 5 tier codes to defaults.";
    mobileTabState.codesIsError = false;
    ctx.onRender();
  });
}

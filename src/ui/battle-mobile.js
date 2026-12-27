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
  swapArrangeBenchCard,
  chooseCategory,
  playCard,
  applyTacticalSub,
  getPublicMatchView,
  stepAiTurn,
  spinDeckReward,
  createCampaignARun,
  setCampaignADeckOrder,
  lockCampaignADeckOrder,
  swapCampaignAArrangeBench,
  chooseCampaignACategory,
  playCampaignACard,
  useCampaignATacticalSub,
  setCampaignBDeckOrder,
  lockCampaignBDeckOrder,
  chooseCampaignBCategory,
  playCampaignBCard,
  setDailyDeckOrder,
  lockDailyDeckOrder,
  chooseDailyCategory,
  playDailyCard,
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
  revealOwnStats: false,
  viewportPreset: "390x780",
  codesDrawerOpen: false,
  codesMessage: "",
  codesIsError: false,
};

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
      activeSheet: null, // null | "powerup" | "sub" | "pre-sub" | "peek"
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
  s.stagedCardId = null;
  s.previewCardId = null;
  s.arrangeSelectedId = null;
  s.draggingCardId = null;
  s.suppressClickUntil = 0;
  s.pendingResultIndex = null;
  s.clashRevealedForIndex = null;
  s.activeSheet = null;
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
      scope.cachedMatchKey = refKey;
      scope.stagedCardId = null;
      scope.previewCardId = null;
      scope.arrangeSelectedId = null;
      scope.draggingCardId = null;
      scope.activeSheet = null;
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
  bestSeasonGpg: " gpg",
  gpgVsWelsh: " gpg",
  gpgVsTop3: " gpg",
  winRate: "%",
  awayWinRate: "%",
  bestGameGoals: " goals",
  scoringStreak: " streak",
  concededPerGame: " conc/g",
  cleanestGame: " conc",
  goalDiffPerGame: " gd/g",
  biggestWinMargin: " margin",
  appearances: " apps",
  appsPerSeason: " apps/s",
  cupApps: " cup",
  teammatesCount: " mates",
};

function formatStatUnit(categoryKey) {
  return STAT_UNITS[categoryKey] || "";
}

const PILE_OFFSETS_X = [0, 6, -3, 7, 1, -4, 5];
const PILE_ROTS = [-8, 6, -4, 9, -6, 5, -9];

function renderPileStackHtml(count, sideClass, label) {
  const safeCount = Math.max(0, Number(count) || 0);
  if (safeCount === 0) return "";
  const cards = [];
  for (let i = 0; i < safeCount; i += 1) {
    const x = PILE_OFFSETS_X[i % PILE_OFFSETS_X.length];
    const y = i * 10;
    const rot = PILE_ROTS[i % PILE_ROTS.length];
    cards.push(
      `<div class="bm-pile-card" style="--pile-x:${x}px;--pile-y:${y}px;--pile-rot:${rot}deg;z-index:${i + 1};"></div>`
    );
  }
  return `<div class="bm-won-pile ${sideClass}" role="img" aria-label="${esc(label)}: ${safeCount}">${cards.join("")}</div>`;
}

function renderWonPilesHtml(pileA, pileB) {
  return `${renderPileStackHtml(pileA, "bm-won-pile-player", "Your won rounds")}${renderPileStackHtml(pileB, "bm-won-pile-opp", "Opponent won rounds")}`;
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

function formatResultBreakdown(sideRec, categoryKey, statMeta) {
  const rawTxt = fmtStat(sideRec.rawStat);
  const pct = Math.round((sideRec.chem?.pct || 0) * 100);
  const via = pct > 0 && sideRec.chem?.partnerName ? ` via ${esc(sideRec.chem.partnerName)}` : "";
  const battleTxt = fmtStat(sideRec.battleScore);
  const unitHint = statMeta[categoryKey]?.direction === "lower" ? " (lower wins)" : "";
  return `<strong>${esc(rawTxt)}</strong> (+${pct}% Chem${via}) &rarr; <strong>${esc(battleTxt)}</strong>${esc(unitHint)}`;
}

function advanceStandaloneAi(match, cardsData, chemistryData, aiDifficulty) {
  let next = match;
  let guard = 0;
  while (next.phase !== "finished" && guard < 5) {
    guard += 1;
    if (next.phase === "arrange_deck" && !next.arrangeLocks?.B) {
      next = stepAiTurn(next, "B", cardsData, chemistryData, aiDifficulty);
      continue;
    }
    if (next.phase === "choose_category" && next.currentRound?.picker === "B") {
      next = stepAiTurn(next, "B", cardsData, chemistryData, aiDifficulty);
      continue;
    }
    if (next.phase === "select_cards" && next.currentRound?.picks?.B === null) {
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

  match = advanceStandaloneAi(match, ctx.cardsData, ctx.chemistryData, mobileTabState.standaloneAi);
  mobileTabState.source = "standalone";
  mobileTabState.standaloneMatch = match;
  mobileTabState.standaloneDraft = null;
  mobileTabState.standaloneAiDeckIds = [];
  mobileTabState.standaloneLabel = withBench
    ? "Draft Bo7 + Bench/Sub"
    : `Blind Draft Bo${deckSize}`;
  clearMobileScopeState("standalone");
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

function renderOpponentRowHtml(view, showingResult, resultRecord, styledCards = false) {
  let count = view.opponentHandCount;
  let hasLocked = !showingResult && view.phase === "select_cards" && view.currentRound?.picks?.B === "LOCKED";

  if (showingResult && resultRecord) {
    count = Math.max(0, view.opponentHandCount);
    hasLocked = false;
  }

  const cards = [];
  for (let i = 0; i < count; i += 1) {
    const isNudged = hasLocked && i === count - 1;
    cards.push(`<div class="bm-opp-card ${isNudged ? "bm-opp-card-locked" : ""}" title="${isNudged ? "Opponent locked a card" : "Opponent card"}"></div>`);
  }

  const catKey = showingResult && resultRecord
    ? resultRecord.category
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
  } else if (catLabel) {
    const dir = view.statMeta?.[catKey]?.direction === "lower" ? "Lower wins" : "Higher wins";
    const tieTag = (showingResult ? resultRecord?.isTiebreaker : view.currentRound?.isTiebreaker)
      ? " · Tiebreaker"
      : "";
    catBarHtml = `
      <div class="bm-cat-bar">
        ${esc(catLabel)} <span class="bm-cat-sub">(${esc(dir)}${esc(tieTag)})</span>
      </div>
    `;
  }

  const oppRowHtml = `<div class="bm-opp-row">${cards.join("") || '<span class="muted">No cards left</span>'}</div>`;
  return `
    <div class="bm-opp-area">
      ${styledCards ? `${catBarHtml}${oppRowHtml}` : `${oppRowHtml}${catBarHtml}`}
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
  const catKey = view.currentRound?.category;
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
    const devStatPill = revealOwnStats && staged.stats
      ? `<div class="bm-stat-preview bm-stat-preview-styled">${esc(statMeta[catKey]?.label || catKey)}: <strong>${esc(fmtStat(staged.stats[catKey]))}</strong> &rarr; <strong>${esc(fmtStat(staged.activeBattle?.battleScore))}</strong></div>`
      : "";

    return `
      <div class="bm-staged-wrap bm-staged-wrap-styled">
        <button type="button" class="bm-staged-styled-btn" data-bm-action="submit-staged" title="Tap card again to submit">
          ${cardHtml}
        </button>
        ${devStatPill}
      </div>
    `;
  }

  const statRow = revealOwnStats && staged.stats
    ? `<div class="bm-stat-preview">Dev Stat (${esc(statMeta[catKey]?.label || catKey)}): <strong>${esc(fmtStat(staged.stats[catKey]))}</strong> &rarr; Battle <strong>${esc(fmtStat(staged.activeBattle?.battleScore))}</strong></div>`
    : `<div class="muted" style="font-size:11px;">Stats hidden (club knowledge mode)</div>`;

  return `
    <div class="bm-staged-wrap">
      <button type="button" class="bm-staged-card" data-bm-action="submit-staged">
        <div class="bm-staged-name">${esc(staged.name)}</div>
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

  if (styledCards) {
    const oppFull = cardsById?.get(record.B.cardId || record.B.id) || record.B;
    const youFull = cardsById?.get(record.A.cardId || record.A.id) || record.A;
    const catMeta = statMeta[record.category] || {};
    const statLabel = record.categoryLabel || catMeta.label || record.category;
    const isLowerWins = catMeta.direction === "lower";

    const statUnit = formatStatUnit(record.category);
    const oppCardHtml = renderClashCardHtml(oppFull, getCardDesignOpts(oppFull), {
      sideLabel: "Opponent",
      outcome: isTie ? "tie" : oppWon ? "win" : "lose",
      statLabel,
      rawStat: record.B.rawStat,
      chemPct: Math.round((record.B.chem?.pct || 0) * 100),
      chemPartner: record.B.chem?.partnerName || "",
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
      chemPct: Math.round((record.A.chem?.pct || 0) * 100),
      chemPartner: record.A.chem?.partnerName || "",
      battleScore: record.A.battleScore,
      isLowerWins,
      revealStat: clashStatRevealed,
      statUnit,
    });

    const interactiveAttrs = `aria-live="polite"`;

    const resolveCls = clashStatRevealed
      ? isTie
        ? " bm-clash-resolved bm-clash-tied"
        : youWon
          ? " bm-clash-resolved bm-clash-you-won"
          : " bm-clash-resolved bm-clash-opp-won"
      : "";

    return `
      <div class="bm-clash-stack bm-clash-stack-styled${resolveCls}" ${interactiveAttrs}>
        ${oppCardHtml}
        ${youCardHtml}
        ${clashStatRevealed ? tieNote : ""}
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
      <div class="bm-result-card ${oppCls}">
        <div class="bm-result-head">
          <span class="bm-result-who">Opponent</span>
          ${oppBadge}
        </div>
        <div class="bm-result-name">${esc(record.B.name)}</div>
        <div class="bm-result-meta">${esc(record.B.tier)} · ${esc(record.B.season)} · ${esc(record.B.team)}${record.B.isGK ? " · GK" : ""}</div>
        ${!isTie && !oppWon ? `<div class="bm-cracked-bar">CRACKED</div>` : ""}
        <div class="bm-stat-line">${formatResultBreakdown(record.B, record.category, statMeta)}</div>
      </div>

      <div class="bm-result-card ${youCls}">
        <div class="bm-result-head">
          <span class="bm-result-who">Your Card</span>
          ${youBadge}
        </div>
        <div class="bm-result-name">${esc(record.A.name)}</div>
        <div class="bm-result-meta">${esc(record.A.tier)} · ${esc(record.A.season)} · ${esc(record.A.team)}${record.A.isGK ? " · GK" : ""}</div>
        ${!isTie && !youWon ? `<div class="bm-cracked-bar">CRACKED</div>` : ""}
        <div class="bm-stat-line">${formatResultBreakdown(record.A, record.category, statMeta)}</div>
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

function renderActionRailHtml(view, statMeta, scope, hasArrangeBenchSwap = false, styledCards = false) {
  if (view.phase === "arrange_deck") {
    const summary = view.ownHandChemistrySummary || { totalTier: 0, maxPossibleTier: view.deckSize * 3 };
    const showBenchSwap = hasArrangeBenchSwap && view.canArrangeBenchSwap;
    const benchSwapBtn = showBenchSwap
      ? `<button type="button" data-bm-action="open-pre-sub" class="primary bm-lock-rail-btn">Bench Swap (${view.benchA.length})</button>`
      : styledCards
        ? ""
        : `<span class="muted" style="font-size:11px;">Chem ${summary.totalTier}/${summary.maxPossibleTier}</span>`;
    if (styledCards && showBenchSwap) {
      const isPopOpen = scope.activeSheet === "pre-sub";
      let leftSlotHtml = benchSwapBtn;
      if (isPopOpen) {
        const activeBenchId =
          scope.subInId && view.benchA.some((c) => c.id === scope.subInId)
            ? scope.subInId
            : view.benchA[0]?.id || "";
        scope.subInId = activeBenchId;
        const popCards = view.benchA.map((card) =>
          renderMiniCardTopHtml(card, getCardDesignOpts(card), {
            selected: view.benchA.length > 1 && card.id === activeBenchId,
            isStatic: false,
            chemTier: 0,
            chemPct: 0,
            dataAttr: `data-bench-pop-card="${esc(card.id)}"`,
            forceRect: true,
            fullName: true,
          })
        ).join("");
        leftSlotHtml = `
          <div class="bm-bench-pop-anchor">
            <div class="bm-bench-pop-tray">
              ${popCards}
            </div>
          </div>
        `;
      }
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
  const subBtnHtml = hasSubSlot
    ? `<button type="button" data-bm-action="open-sub" class="bm-sub-btn" ${view.canTacticalSub ? "" : "disabled"} title="${view.canTacticalSub ? "Swap 1 hand card with your bench" : "Usable once per match after category is revealed"}">Sub (${subRemaining})</button>`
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
    const catMeta = statMeta[view.currentRound?.category];
    hintText = styledCards ? "" : (catMeta ? `Active: ${catMeta.label}` : "");
  }

  const powerUpBtnHtml = styledCards
    ? ""
    : `<button type="button" data-bm-action="open-powerup" class="bm-diamond-btn" title="Power-Ups (Stage 6)">
          <span class="bm-diamond-label">Power<br/>Up</span>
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
  const activeSelection = isArrange
    ? scope.arrangeSelectedId
    : view.phase === "select_cards"
      ? scope.stagedCardId
      : scope.previewCardId;

  if (styledCards) {
    const isBenchSwapPicking = isArrange && scope.activeSheet === "pre-sub";
    const lockedSet = new Set(view.lockedHandCardIdsA || []);
    const items = view.ownHand.map((card) => {
      const isStaged = card.id === activeSelection;
      const isSwapLocked = isBenchSwapPicking && lockedSet.has(card.id);
      const chem = getHandCardChemSummary(card);
      return renderMiniCardTopHtml(card, getCardDesignOpts(card), {
        selected: isStaged,
        isStatic: false,
        disabled: isSwapLocked,
        chemTier: chem.tier,
        chemPct: chem.pct,
        dataAttr: `data-hand-card="${esc(card.id)}"`,
        forceRect: true,
        fullName: true,
      }).replace(
        'class="bm-mini-card-btn',
        `class="bm-mini-card-btn${isSwapLocked ? " is-swap-locked" : ""}`
      );
    }).join("");

    return `
      <div class="bm-hand-dock bm-hand-dock-styled ${isArrange ? "is-arrange-dock" : ""} ${isBenchSwapPicking ? "is-bench-swap-picking" : ""}">
        <div class="bm-hand-grid bm-hand-grid-styled" style="--bm-hand-count:${count};">
          ${items}
        </div>
      </div>
    `;
  }

  const items = view.ownHand.map((card) => {
    const isStaged = card.id === activeSelection;
    const chem = getHandCardChemSummary(card);
    const pips = Array.from({ length: Math.max(0, Math.min(3, chem.tier)) }, () =>
      `<span class="bm-plain-pip"></span>`
    ).join("");
    return `
      <button type="button" class="bm-hand-card ${isStaged ? "bm-hand-card-staged" : ""}" data-hand-card="${esc(card.id)}" title="${esc(card.name)} · Chem ${chem.tier}/3">
        <span class="bm-plain-pips">${pips}</span>
        <span class="bm-hand-vname">${esc(card.name)}</span>
      </button>
    `;
  }).join("");

  return `
    <div class="bm-hand-dock ${isArrange ? "is-arrange-dock" : ""}">
      <div class="bm-hand-grid" style="--bm-hand-count:${count};">
        ${items}
      </div>
    </div>
  `;
}

function renderSheetHtml(view, scope, styledCards, revealOwnStats) {
  if (!scope.activeSheet) return "";
  if (styledCards && scope.activeSheet === "pre-sub") return "";

  let title = "";
  let body = "";

  if (scope.activeSheet === "powerup") {
    title = "Power-Ups (Stage 6 Placeholder)";
    body = `
      <div class="muted">Named Power-Ups will be implemented in Stage 6 (per docs/02-vs-mode.md):</div>
      <div class="bm-sheet-list">
        <div class="bm-sheet-item"><strong>Own-Team Stat Peek</strong> — reveal your remaining cards' hidden stats for 1 round.</div>
        <div class="bm-sheet-item"><strong>Opponent Hand Peek</strong> — reveal opponent's remaining hand.</div>
        <div class="bm-sheet-item"><strong>Prime Form / Winter Form</strong> — temporary stat boost rules.</div>
        <div class="bm-sheet-item"><strong>Distraction / Chaos</strong> — cancel opponent chem or gamble stat modifier.</div>
      </div>
    `;
  } else if (scope.activeSheet === "sub" || scope.activeSheet === "pre-sub") {
    const isPreSub = scope.activeSheet === "pre-sub";
    title = isPreSub ? "Pre-Battle Bench Swap (GK Locked)" : "Campaign A Tactical Sub (GK Locked)";
    const lockedSet = new Set(view.lockedHandCardIdsA || []);
    const subOutHand = view.ownHand.filter((c) => !lockedSet.has(c.id));
    const outId =
      scope.subOutId && !lockedSet.has(scope.subOutId) ? scope.subOutId : subOutHand[0]?.id || "";
    const inId = scope.subInId || view.benchA[0]?.id || "";
    scope.subOutId = outId;
    scope.subInId = inId;

    const outCard = subOutHand.find((c) => c.id === outId) || null;
    const inCard = view.benchA.find((c) => c.id === inId) || null;
    const subPreviewHtml = styledCards && (outCard || inCard)
      ? `
        <div class="bm-sheet-sub-preview">
          ${outCard ? `<div class="bm-sheet-sub-col"><span class="bm-sheet-sub-lbl">Out</span>${renderCardHtml(outCard, getCardDesignOpts(outCard), { compact: true, hideStats: !revealOwnStats, footerHtml: formatBattleFooterHtml(outCard, "Hand", 0), cardClass: "bm-sheet-cl-card" })}</div>` : ""}
          ${inCard ? `<div class="bm-sheet-sub-col"><span class="bm-sheet-sub-lbl">In</span>${renderCardHtml(inCard, getCardDesignOpts(inCard), { compact: true, hideStats: !revealOwnStats, footerHtml: formatBattleFooterHtml(inCard, "Bench", 0), cardClass: "bm-sheet-cl-card" })}</div>` : ""}
        </div>
      `
      : "";

    body = `
      <div class="muted">${isPreSub ? "Free pre-battle swap: trade 1 outfield starter with a bench sub (GK locked)." : "Swap 1 outfield card from your active hand with 1 bench sub (your GK cannot be subbed out)."}</div>
      ${subPreviewHtml}
      <label style="display:flex;flex-direction:column;align-items:stretch;gap:4px;">
        <strong>Hand Card Out:</strong>
        <select data-bm-select="sub-out">
          ${subOutHand.map((c) => `<option value="${esc(c.id)}" ${c.id === outId ? "selected" : ""}>${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
        </select>
      </label>
      <label style="display:flex;flex-direction:column;align-items:stretch;gap:4px;">
        <strong>Bench Card In:</strong>
        <select data-bm-select="sub-in">
          ${view.benchA.map((c) => `<option value="${esc(c.id)}" ${c.id === inId ? "selected" : ""}>${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
        </select>
      </label>
      <button type="button" data-bm-action="confirm-sub" class="primary">${isPreSub ? "Confirm Bench Swap" : "Confirm Tactical Sub"}</button>
    `;
  } else if (scope.activeSheet === "peek") {
    title = `Remaining Hand (${view.ownHand.length})`;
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
  onArrangeBenchSwap,
  onChooseCategory,
  onPlayCard,
  onTacticalSub,
  onPlayAgain,
  onRender,
}) {
  if (!mountEl || !match) return;

  const cardsById = new Map((cardsData?.cards || []).map((c) => [c.id, c]));
  const scope = syncScopeMatchKey(scopeKey, match);
  const view = getPublicMatchView(match, "A", cardsData, chemistryData, {
    revealOwnStats,
    revealOpponent: false,
  });
  view.statMeta = statMeta;

  const hasPendingResult =
    scope.pendingResultIndex !== null &&
    Boolean(match.history[scope.pendingResultIndex]);
  const resultRecord = hasPendingResult ? match.history[scope.pendingResultIndex] : null;
  const clashStatRevealed = !styledCards || scope.clashRevealedForIndex === scope.pendingResultIndex;
  const isFinished = !hasPendingResult && view.phase === "finished";
  const isArrange = !hasPendingResult && view.phase === "arrange_deck";

  const [vw, vh] = String(viewportPreset || "390x780").split("x");

  let arenaHtml = "";
  if (hasPendingResult) {
    arenaHtml = renderResultArena(resultRecord, statMeta, view.phase === "finished", styledCards, cardsById, clashStatRevealed);
  } else if (isArrange) {
    arenaHtml = renderArrangeCenterArena(view, scope, styledCards);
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

  const showActionRail = !hasPendingResult && !isFinished;
  const pileScores = hasPendingResult && resultRecord
    ? clashStatRevealed
      ? resultRecord.scoreAfter
      : {
          A: resultRecord.scoreAfter.A - (resultRecord.winner === "A" ? 1 : 0),
          B: resultRecord.scoreAfter.B - (resultRecord.winner === "B" ? 1 : 0),
        }
    : view.score;
  const wonPilesHtml = styledCards
    ? renderWonPilesHtml(pileScores?.A || 0, pileScores?.B || 0)
    : "";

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

  mountEl.innerHTML = `
    <div class="bm-stage-wrap">
      <div class="bm-phone ${styledCards ? "bm-phone-styled" : ""}" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        ${styledCards ? "" : renderHudHtml(view, hasPendingResult, resultRecord, clashStatRevealed)}
        ${renderOpponentRowHtml(view, hasPendingResult, resultRecord, styledCards)}
        ${wonPilesHtml}
        <div class="bm-arena">${arenaHtml}</div>
        ${showActionRail ? renderActionRailHtml(view, statMeta, scope, Boolean(onArrangeBenchSwap), styledCards) : ""}
        ${renderBottomDockHtml(view, hasPendingResult, isFinished, scope, styledCards)}
        ${styledCards && !isFinished ? `<button type="button" data-bm-action="open-powerup" class="bm-helo-hotspot" aria-label="Power-Ups" title="Power-Ups"></button>` : ""}
        ${renderSheetHtml(view, scope, styledCards, revealOwnStats)}
        ${socialOverlayHtml}
      </div>
    </div>
  `;

  if (scope.draggingCardId) {
    mountEl.querySelector(`[data-hand-card="${CSS.escape(scope.draggingCardId)}"]`)?.classList.add("is-dragging");
  }

  mountEl.querySelector('[data-bm-action="dismiss-arrange-card"]')?.addEventListener("click", () => {
    scope.arrangeSelectedId = null;
    onRender();
  });

  mountEl.querySelector('[data-bm-action="lock-deck"]')?.addEventListener("click", () => {
    scope.arrangeSelectedId = null;
    scope.draggingCardId = null;
    scope.suppressClickUntil = 0;
    scope.activeSheet = null;
    if (onLockDeckOrder) {
      onLockDeckOrder();
    }
    onRender();
  });

  // State 1: Category choice
  mountEl.querySelectorAll("[data-choose-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      scope.previewCardId = null;
      scope.stagedCardId = null;
      onChooseCategory(btn.dataset.chooseCat);
      onRender();
    });
  });

  // Bottom hand interactions:
  // - Arrange phase: click/touch-and-drag to reorder; tap to inspect received chemistry in middle
  // - Battle phases: State 1 preview vs State 2 two-tap stage/unstage
  mountEl.querySelectorAll("[data-hand-card]").forEach((btn) => {
    btn.addEventListener("dragstart", (e) => e.preventDefault());

    if (isArrange && onSetDeckOrder && !(styledCards && scope.activeSheet === "pre-sub")) {
      btn.addEventListener("pointerdown", (e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.preventDefault();
        const cardId = btn.dataset.handCard;
        const startX = e.clientX;
        let dragging = false;
        let currentOrder = view.ownHand.map((c) => c.id);

        const onMove = (ev) => {
          if (!dragging && Math.abs(ev.clientX - startX) > 8) {
            dragging = true;
            scope.draggingCardId = cardId;
            btn.classList.add("is-dragging");
          }
          if (!dragging) return;
          const grid = btn.closest(".bm-hand-grid") || mountEl.querySelector(".bm-hand-grid");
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
            onSetDeckOrder(nextOrder);

            const orderedCards = currentOrder.map((id) => cardsById.get(id)).filter(Boolean);
            const chemEval = evaluateHandChemistry(
              orderedCards,
              chemistryData,
              configForSide(match.config, "A")
            );
            for (const el of grid.children) {
              const cId = el.dataset.handCard;
              const chem = chemEval.byCardId?.[cId] || { tier: 0, pct: 0 };
              const tierCount = Math.max(0, Math.min(3, Number(chem.tier) || 0));
              const cardObj = cardsById.get(cId);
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
            const hudPill = mountEl.querySelector(".bm-hud .bm-hud-pill");
            if (hudPill) {
              hudPill.className = chemEval.totalTier > 0 ? "bm-hud-pill bm-hud-pill-ok" : "bm-hud-pill";
              hudPill.textContent = `Chem ${chemEval.totalTier}/${maxTier}`;
            }
            const railChem = mountEl.querySelector(".bm-action-left > span");
            if (railChem && railChem.textContent.startsWith("Chem ")) {
              railChem.textContent = `Chem ${chemEval.totalTier}/${maxTier}`;
            }
          }
        };

        const onEnd = () => {
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("pointerup", onEnd);
          window.removeEventListener("pointercancel", onEnd);
          btn.classList.remove("is-dragging");
          scope.draggingCardId = null;
          if (dragging) {
            scope.suppressClickUntil = Date.now() + 80;
            onRender();
          }
        };

        window.addEventListener("pointermove", onMove);
        window.addEventListener("pointerup", onEnd);
        window.addEventListener("pointercancel", onEnd);
      });
    }

    btn.addEventListener("click", () => {
      if (isArrange && Date.now() < (scope.suppressClickUntil || 0)) return;
      const cardId = btn.dataset.handCard;
      if (isArrange) {
        if (styledCards && scope.activeSheet === "pre-sub") {
          const lockedSet = new Set(view.lockedHandCardIdsA || []);
          const benchInId =
            scope.subInId && view.benchA.some((c) => c.id === scope.subInId)
              ? scope.subInId
              : view.benchA[0]?.id || "";
          if (!lockedSet.has(cardId) && benchInId && onArrangeBenchSwap) {
            onArrangeBenchSwap(cardId, benchInId);
            scope.activeSheet = null;
            scope.arrangeSelectedId = null;
            onRender();
          }
          return;
        }
        scope.arrangeSelectedId = scope.arrangeSelectedId === cardId ? null : cardId;
        onRender();
        return;
      }
      if (view.phase === "choose_category") {
        scope.previewCardId = scope.previewCardId === cardId ? null : cardId;
        onRender();
        return;
      }
      if (view.phase === "select_cards") {
        scope.stagedCardId = scope.stagedCardId === cardId ? null : cardId;
        onRender();
      }
    });
  });

  // State 2: Submit staged card or cancel selection
  mountEl.querySelectorAll('[data-bm-action="submit-staged"]').forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!scope.stagedCardId) return;
      const prevLen = match.history.length;
      const cardId = scope.stagedCardId;
      scope.stagedCardId = null;
      scope.previewCardId = null;
      scope.activeSheet = null;
      const nextMatch = onPlayCard(cardId);
      if (nextMatch && nextMatch.history.length > prevLen) {
        const nextIdx = nextMatch.history.length - 1;
        scope.pendingResultIndex = nextIdx;
        clearClashRevealTimer(scope);
        if (styledCards) {
          scope.clashRevealedForIndex = null;
          scope.clashRevealTimer = setTimeout(() => {
            scope.clashRevealTimer = null;
            if (scope.pendingResultIndex === nextIdx) {
              scope.clashRevealedForIndex = nextIdx;
              onRender();
              scope.clashRevealTimer = setTimeout(() => {
                scope.clashRevealTimer = null;
                if (scope.pendingResultIndex === nextIdx) {
                  scope.pendingResultIndex = null;
                  scope.clashRevealedForIndex = null;
                  scope.activeSheet = null;
                  onRender();
                }
              }, 3500);
            }
          }, 2500);
        } else {
          scope.clashRevealedForIndex = nextIdx;
        }
      }
      onRender();
    });
  });

  mountEl.querySelector('[data-bm-action="unstage"]')?.addEventListener("click", () => {
    scope.stagedCardId = null;
    onRender();
  });

  // State 3: Next round / Match Summary
  mountEl.querySelector('[data-bm-action="next-round"]')?.addEventListener("click", () => {
    clearClashRevealTimer(scope);
    scope.pendingResultIndex = null;
    scope.clashRevealedForIndex = null;
    scope.activeSheet = null;
    onRender();
  });

  // Action rail + sheets
  mountEl.querySelector('[data-bm-action="open-powerup"]')?.addEventListener("click", () => {
    scope.activeSheet = "powerup";
    onRender();
  });
  mountEl.querySelector('[data-bm-action="open-sub"]')?.addEventListener("click", () => {
    scope.activeSheet = "sub";
    onRender();
  });
  mountEl.querySelector('[data-bm-action="open-pre-sub"]')?.addEventListener("click", () => {
    scope.arrangeSelectedId = null;
    scope.subInId = scope.subInId && view.benchA.some((c) => c.id === scope.subInId)
      ? scope.subInId
      : view.benchA[0]?.id || "";
    scope.activeSheet = "pre-sub";
    onRender();
  });
  mountEl.querySelectorAll("[data-bench-pop-card]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const bid = btn.dataset.benchPopCard;
      if (view.benchA.length > 1) {
        scope.subInId = bid;
        onRender();
      }
    });
  });
  if (isArrange && styledCards && scope.activeSheet === "pre-sub") {
    mountEl.querySelector(".bm-phone")?.addEventListener("click", (e) => {
      if (
        !e.target.closest(
          "[data-hand-card], [data-bench-pop-card], [data-bm-action='open-pre-sub'], [data-bm-action='lock-deck']"
        )
      ) {
        scope.activeSheet = null;
        onRender();
      }
    });
  }
  mountEl.querySelector('[data-bm-action="open-peek"]')?.addEventListener("click", () => {
    scope.activeSheet = "peek";
    onRender();
  });
  mountEl.querySelector('[data-bm-action="close-sheet"]')?.addEventListener("click", () => {
    scope.activeSheet = null;
    onRender();
  });
  mountEl.querySelector('[data-bm-action="dismiss-social"]')?.addEventListener("click", () => {
    if (onDismissSocial) onDismissSocial();
    onRender();
  });
  mountEl.querySelector('[data-bm-action="social-backdrop"]')?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget && onDismissSocial) {
      onDismissSocial();
      onRender();
    }
  });
  mountEl.querySelector('[data-bm-action="backdrop"]')?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) {
      scope.activeSheet = null;
      onRender();
    }
  });

  mountEl.querySelector('[data-bm-select="sub-out"]')?.addEventListener("change", (e) => {
    scope.subOutId = e.target.value;
    if (styledCards) onRender();
  });
  mountEl.querySelector('[data-bm-select="sub-in"]')?.addEventListener("change", (e) => {
    scope.subInId = e.target.value;
    if (styledCards) onRender();
  });
  mountEl.querySelector('[data-bm-action="confirm-sub"]')?.addEventListener("click", () => {
    const outId = mountEl.querySelector('[data-bm-select="sub-out"]')?.value;
    const inId = mountEl.querySelector('[data-bm-select="sub-in"]')?.value;
    const handler = scope.activeSheet === "pre-sub" ? onArrangeBenchSwap : onTacticalSub;
    if (outId && inId && handler) {
      handler(outId, inId);
      if (scope.stagedCardId === outId) {
        scope.stagedCardId = inId;
      }
      if (scope.arrangeSelectedId === outId) {
        scope.arrangeSelectedId = inId;
      }
      scope.activeSheet = null;
      onRender();
    }
  });

  // Finished state actions
  mountEl.querySelector('[data-bm-action="deck-spin"]')?.addEventListener("click", () => {
    const res = spinDeckReward(
      match,
      "A",
      cardsData,
      (match.rngState + Date.now()) >>> 0
    );
    scope.spinResult = res.rewardCard;
    onRender();
  });
  mountEl.querySelector('[data-bm-action="play-again"]')?.addEventListener("click", () => {
    if (onPlayAgain) {
      onPlayAgain();
      onRender();
    }
  });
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
  preloadCardSilhouettes();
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
  container.innerHTML = `
    <div class="bm-root${fullscreenPlay ? " bm-root-fullscreen" : ""}">
      ${fullscreenPlay ? "" : renderToolbarHtml(sources, activeSource)}
      <div id="bmStandaloneMount"></div>
    </div>
  `;

  const mountEl = document.getElementById("bmStandaloneMount");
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

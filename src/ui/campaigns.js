import {
  normalizeSeed,
  shuffleArray,
  sanitizeCard,
  getCardChemistryOverview,
  evaluateHandChemistry,
  getPublicMatchView,
  getPowerUpDef,
  canActivatePowerUp,
  shiftDayKey,
  sortMatchSquadForBlackboard,
  formatBlackboardSquadLine,
  getDailyChallengePreview,
  startDailyChallenge,
  pickDailyDraftCard,
  autoDraftDailyChallenge,
  setDailyDeckOrder,
  lockDailyDeckOrder,
  chooseDailyPowerUp,
  chooseDailyCategory,
  playDailyCard,
  useDailyPowerUp,
  resolveDailyTimeout,
  resolveDailyOneFivePick,
  devFinishDailyWithScore,
  createCampaignARun,
  pickCampaignADraftCard,
  autoDraftCampaignA,
  swapCampaignAStarterAndBench,
  getCampaignAScoutingForecast,
  startCampaignAMatch,
  setCampaignADeckOrder,
  lockCampaignADeckOrder,
  chooseCampaignAPowerUp,
  swapCampaignAArrangeBench,
  chooseCampaignACategory,
  useCampaignATacticalSub,
  playCampaignACard,
  useCampaignAPowerUp,
  resolveCampaignATimeout,
  resolveCampaignAOneFivePick,
  advanceCampaignAFromPostMatch,
  spinCampaignAPostWinRoster,
  resolveCampaignAPostWinSpin,
  getCampaignAShopState,
  buyCampaignAShopRespin,
  buyCampaignAShopSkipSocial,
  buyCampaignAShopBalloonBar,
  buyCampaignAShopTieAcquisition,
  buyCampaignAShopRarity,
  buyCampaignAShopChemistryDrill,
  buyCampaignAShopBenchUpgrade,
  resolveCampaignAShopAction,
  leaveCampaignATrainingShop,
  resolveCampaignASocial,
  devAutoWinCampaignAMatch,
  validateCollectionCampaignEligibility,
  createCampaignBRun,
  pickCampaignBDraftCard,
  autoDraftCampaignB,
  getCampaignBScoutingForecast,
  startCampaignBMatch,
  setCampaignBDeckOrder,
  lockCampaignBDeckOrder,
  chooseCampaignBCategory,
  playCampaignBCard,
  useCampaignBPowerUp,
  resolveCampaignBTimeout,
  resolveCampaignBOneFivePick,
  advanceCampaignBFromPostMatch,
  devAutoWinCampaignBMatch,
} from "../engine/index.js";
import {
  hasPendingMobileResult,
  clearMobileScopeState,
  markMobilePhaseTransition,
  isMobilePhaseGuarded,
  getMobileViewportPreset,
  setMobileViewportPreset,
  applyLockedPowerUp,
  getLockedPowerUpA,
  mountEmbeddedMobileBattle,
  renderDraftOfferCardHtml,
  renderDraftPickedDeckHtml,
  renderPubDraftPhoneHtml,
  triggerHaptic,
} from "./battle-mobile.js";
import { getStyledCardsEnabled, getCardDesignOpts, getActiveSilhouetteGroup } from "./card-designs.js";
import { LAB_TIERS, renderCardHtml, renderMiniCardTopHtml, preloadCardSilhouettes } from "./card-renderer.js";

let campaignBattleViewMode = "mobile"; // "mobile" | "table"
const tableArrangeSel = { campA: null, campB: null, campC: null };
let campaignBgsPreloaded = false;
const preloadedCampaignImgs = [];

function preloadCampaignBackgrounds() {
  if (campaignBgsPreloaded || typeof Image === "undefined") return;
  campaignBgsPreloaded = true;
  for (const name of ["pub-table-bg.jpg", "pub-calendar-bg.jpg", "pool-whiteboard-bg.jpg"]) {
    const url = new URL(`./assets/${name}`, import.meta.url).href;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    img.decode?.().catch(() => {});
    preloadedCampaignImgs.push(img);
  }
  if (typeof document !== "undefined" && document.fonts?.load) {
    document.fonts.load('16px "SmoothMarker"').catch(() => {});
    document.fonts.load('16px "DkMidnightChalker"').catch(() => {});
  }
}

function renderCampaignViewToggleBar(prefix, setup) {
  const isMob = campaignBattleViewMode === "mobile";
  const preset = getMobileViewportPreset();
  return `
    <div class="panel row" style="justify-content:space-between;">
      <div class="row">
        <strong>Battle View:</strong>
        <button id="${prefix}ViewMobile" class="${isMob ? "tab-active" : ""}">Mobile Battle UI</button>
        <button id="${prefix}ViewTable" class="${!isMob ? "tab-active" : ""}">Debug Table UI</button>
      </div>
      <div class="row">
        ${isMob ? `
          <label>Phone:
            <select id="${prefix}MobileViewport">
              <option value="360x667" ${preset === "360x667" ? "selected" : ""}>360×667 (Small)</option>
              <option value="390x780" ${preset === "390x780" ? "selected" : ""}>390×780 (Standard)</option>
              <option value="430x844" ${preset === "430x844" ? "selected" : ""}>430×844 (Large)</option>
            </select>
          </label>
        ` : ""}
        <label><input id="${prefix}RevealOwnStats" type="checkbox" ${setup.revealOwnStats ? "checked" : ""} /> Dev: Reveal Own Stats</label>
      </div>
    </div>
  `;
}

function bindCampaignViewToggleBar(prefix, ctx) {
  document.getElementById(`${prefix}ViewMobile`)?.addEventListener("click", () => {
    campaignBattleViewMode = "mobile";
    ctx.onRender();
  });
  document.getElementById(`${prefix}ViewTable`)?.addEventListener("click", () => {
    campaignBattleViewMode = "table";
    ctx.onRender();
  });
  document.getElementById(`${prefix}MobileViewport`)?.addEventListener("change", (e) => {
    setMobileViewportPreset(e.target.value);
    ctx.onRender();
  });
  document.getElementById(`${prefix}RevealOwnStats`)?.addEventListener("change", (e) => {
    ctx.setup.revealOwnStats = e.target.checked;
    ctx.onRender();
  });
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

function roleBadgesHtml(card) {
  if (!card) return "";
  let html = `<span class="badge">${esc(card.tier)}</span>`;
  const eras = Array.isArray(card.seasons) && card.seasons.length > 0 ? card.seasons : [card.season];
  const seasonLabel = eras.length > 1 ? `${eras.length} Seasons` : card.season;
  html += `<span class="badge" title="${esc(eras.join(", "))}">${esc(seasonLabel)} · ${esc(card.team)}</span>`;
  html += `<span class="badge">${esc(card.gender)}</span>`;
  if (card.isGK) {
    html += `<span class="badge badge-gk">${card.isHybridGK ? "GK/Outfield" : "GK"}</span>`;
  }
  if (card.isCaptainCard) {
    html += `<span class="badge badge-cap">Captain</span>`;
  }
  return html;
}

function formatChemSummary(overview) {
  if (!overview) return "Chem 0/3 (+0%)";
  const pct = Math.round((overview.pct || 0) * 100);
  if ((overview.tier || 0) <= 0) return "Chem 0/3 (+0%)";
  const via = overview.partnerName ? ` · ${esc(overview.partnerName)}` : "";
  return `Chem ${overview.tier}/3 (+${pct}%${via})`;
}

function renderStatsGrid(card, statMeta) {
  if (!card?.stats) {
    return `<div class="muted">Stats hidden (enable Dev "Reveal Own Hidden Stats" to inspect)</div>`;
  }
  const entries = Object.keys(statMeta).map((k) => {
    const label = statMeta[k].label;
    return `<span><code>${esc(k)}</code>: <strong>${esc(fmtStat(card.stats[k]))}</strong> (${esc(label)})</span>`;
  });
  return `<div class="muted" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:3px 10px;margin-top:6px;">${entries.join("")}</div>`;
}

function renderForecastComparisonHtml(title, fixture, comparison) {
  if (!fixture || !comparison) return "";
  const p = comparison.player;
  const o = comparison.opponent;
  const d = comparison.deltas;
  const sign = (v, suffix = "", lowerBetter = false) => {
    const good = lowerBetter ? v < 0 : v > 0;
    const bad = lowerBetter ? v > 0 : v < 0;
    const cls = good ? "badge-ok" : bad ? "badge-err" : "";
    const prefix = v > 0 ? "+" : "";
    return `<span class="badge ${cls}">${prefix}${v}${suffix}</span>`;
  };

  const seasonBadge = fixture.season ? `<span class="badge">${esc(fixture.season)}</span>` : "";
  const genderBadge = fixture.matchGender ? `<span class="badge">${esc(fixture.matchGender)} Match</span>` : "";
  const sheetBadge = fixture.sheetSize
    ? `<span class="badge">${fixture.sheetSize} on sheet → ${fixture.deckSize || o.size} drawn</span>`
    : "";

  return `
    <div class="panel">
      <h4>${esc(title)}: vs ${esc(fixture.name)} ${seasonBadge} ${genderBadge} ${sheetBadge}</h4>
      <div class="muted" style="margin-bottom:8px;">
        ${esc(fixture.subtitle || fixture.theme || "")} · AI Difficulty: <code>${esc(fixture.aiDifficulty)}</code> · Opp Tags: ${o.strengthTags.map((t) => `<span class="badge">${esc(t)}</span>`).join("")}
      </div>
      <table>
        <thead><tr><th>Metric</th><th>Your Squad</th><th>Opponent</th><th>Edge</th></tr></thead>
        <tbody>
          <tr><td>Difficulty / Rating</td><td><strong>${p.difficultyRating}</strong>/100</td><td><strong>${o.difficultyRating}</strong>/100</td><td>${sign(d.difficultyRating)}</td></tr>
          <tr><td>Avg Goals / Game</td><td>${p.avgGpg}</td><td>${o.avgGpg}</td><td>${sign(d.avgGpg)}</td></tr>
          <tr><td>Avg Win Rate (%)</td><td>${p.avgWinRate}%</td><td>${o.avgWinRate}%</td><td>${sign(d.avgWinRate, "%")}</td></tr>
          <tr><td>Avg Conceded / Game</td><td>${p.avgConceded}</td><td>${o.avgConceded}</td><td>${sign(d.avgConceded, "", true)}</td></tr>
          <tr><td>Avg Hand Chem Tier</td><td>T${p.chemAvgTier}</td><td>T${o.chemAvgTier}</td><td>${sign(d.chemAvgTier)}</td></tr>
          <tr><td>GKs / Talismans / Elite</td><td>${p.gkCount} GK · ${p.captainCount} Cap · ${p.eliteCount} Elite</td><td>${o.gkCount} GK · ${o.captainCount} Cap · ${o.eliteCount} Elite</td><td class="muted">—</td></tr>
        </tbody>
      </table>
    </div>
  `;
}

function bindTableArrangeEvents(container, idPrefix, match, { onSetOrder, onLockOrder, onChoosePowerUp, onRender }) {
  if (!match) return;
  if (match.phase === "choose_powerup") {
    container.querySelectorAll(`.${idPrefix}-choose-powerup`).forEach((btn) => {
      btn.addEventListener("click", () => {
        if (onChoosePowerUp) {
          onChoosePowerUp(btn.dataset.powerupId);
        }
        onRender();
      });
    });
    return;
  }
  if (match.phase !== "arrange_deck") return;
  container.querySelectorAll(`.${idPrefix}-arr-swap`).forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.cardId;
      if (!tableArrangeSel[idPrefix]) {
        tableArrangeSel[idPrefix] = cid;
        onRender();
        return;
      }
      if (tableArrangeSel[idPrefix] === cid) {
        tableArrangeSel[idPrefix] = null;
        onRender();
        return;
      }
      const hand = match.handA;
      const i1 = hand.indexOf(tableArrangeSel[idPrefix]);
      const i2 = hand.indexOf(cid);
      if (i1 >= 0 && i2 >= 0) {
        const nextOrder = [...hand];
        nextOrder[i1] = hand[i2];
        nextOrder[i2] = hand[i1];
        tableArrangeSel[idPrefix] = null;
        onSetOrder(nextOrder);
        onRender();
      }
    });
  });

  container.querySelectorAll(`.${idPrefix}-arr-move`).forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.cardId;
      const delta = Number(btn.dataset.delta);
      const hand = match.handA;
      const idx = hand.indexOf(cid);
      const targetIdx = idx + delta;
      if (idx >= 0 && targetIdx >= 0 && targetIdx < hand.length) {
        const nextOrder = [...hand];
        nextOrder[idx] = hand[targetIdx];
        nextOrder[targetIdx] = hand[idx];
        onSetOrder(nextOrder);
        onRender();
      }
    });
  });

  document.getElementById(`${idPrefix}LockDeck`)?.addEventListener("click", () => {
    tableArrangeSel[idPrefix] = null;
    onLockOrder();
    onRender();
  });
}

function renderMatchShell(view, ctx, { idPrefix, tacticalSubPanelHtml = "" }) {
  const { statMeta, setup } = ctx;
  const snakeHtml = view.snakeSchedule
    .map((p, idx) => {
      const rNum = idx + 1;
      const cls =
        view.phase !== "finished" && rNum === view.resolvedRoundNumber
          ? "snake-step snake-current"
          : rNum < view.resolvedRoundNumber || view.phase === "finished"
            ? "snake-step snake-done"
            : "snake-step";
      const label = p === "A" ? "You" : p === "B" ? "AI" : "Auto";
      return `<span class="${cls}">R${rNum}: ${label}</span>`;
    })
    .join("");

  let bannerHtml = "";
  if (view.phase === "choose_category") {
    const optsHtml = view.currentRound.categoryOptions
      .map((statKey) => {
        const meta = statMeta[statKey];
        const dirText = meta.direction === "lower" ? "Lower wins" : "Higher wins";
        return `<button class="primary ${idPrefix}-choose-cat" data-stat="${esc(statKey)}">${esc(meta.label)} (${esc(meta.bucket.toUpperCase())} · ${dirText})</button>`;
      })
      .join("");
    bannerHtml = `
      <div class="panel">
        <h3>Round ${view.resolvedRoundNumber} (Attempt #${view.attemptNumber}) — Your Turn to Pick Category</h3>
        <div class="row" style="margin-top:6px;">${optsHtml}</div>
      </div>
    `;
  } else if (view.phase === "select_cards") {
    const catHidden = Boolean(view.currentRound?.categoryHidden);
    const cat = catHidden ? null : view.currentRound.category;
    const meta = cat ? statMeta[cat] : null;
    const effDir = view.currentRound?.effectiveDirection || meta?.direction || "higher";
    const dirText = effDir === "lower" ? "Lower wins" : "Higher wins";
    const originText = view.currentRound.isTiebreaker
      ? `Tiebreaker Auto-Draw (${view.consecutiveDraws} consecutive draw${view.consecutiveDraws === 1 ? "" : "s"})`
      : view.currentRound.isAutoDraw
        ? "Neutral Final Round Auto-Draw"
        : `Picked by ${view.currentRound.picker === "A" ? "You" : "AI"}`;
    const bucketTxt = (view.currentRound?.categoryBucket || meta?.bucket || "attack").toUpperCase();

    bannerHtml = `
      <div class="panel">
        <h3>Round ${view.resolvedRoundNumber} (Attempt #${view.attemptNumber}) — Active Stat: ${catHidden ? `${bucketTxt} Bucket (Stat Hidden · Empty Vessel)` : esc(meta?.label || cat)}</h3>
        <div>
          <span class="badge">${esc(bucketTxt)}</span>
          ${!catHidden ? `<span class="badge">${dirText}</span>` : ""}
          <span class="badge">${esc(originText)}</span>
          ${view.currentRound.reverseSocial ? `<span class="badge badge-warn">⇄ Reverse Social (N/A wins)</span>` : ""}
          ${view.currentRound.picks.B === "LOCKED" ? `<span class="badge badge-ok">AI card locked</span>` : ""}
        </div>
        ${view.currentRound.intel?.gameOfQuestions ? `<div class="alert" style="margin-top:6px;"><strong>Game of Questions:</strong> Opp locked Battle Score <strong>${fmtStat(view.currentRound.intel.gameOfQuestions.battleScore)}</strong> (Chem T${view.currentRound.intel.gameOfQuestions.chemTier})</div>` : ""}
        ${Array.isArray(view.currentRound.intel?.scoreSheet) ? `<div class="alert" style="margin-top:6px;"><strong>Score Sheet:</strong> ${view.currentRound.intel.scoreSheet.map((s) => `${esc(s.name)} (${esc(s.tier)}, T${s.chemTier})`).join(" · ")}</div>` : ""}
        ${view.currentRound.guaranteedWinnerMode ? `<div class="alert" style="margin-top:8px;"><strong>2-Draw Anti-Stall Active:</strong> Definite winner guaranteed this attempt.</div>` : ""}
      </div>
    `;
  }

  if (view.phase === "arrange_deck") {
    const hand = view.ownHand || [];
    const edges = view.ownHandEdges || [];
    const summary = view.ownHandChemistrySummary || { totalTier: 0, maxPossibleTier: hand.length * 3 };
    const selId = tableArrangeSel[idPrefix] && hand.some((c) => c.id === tableArrangeSel[idPrefix])
      ? tableArrangeSel[idPrefix]
      : null;
    tableArrangeSel[idPrefix] = selId;

    const rowHtml = hand
      .map((card, idx) => {
        const chem = card.chemistry || card.chemistryOverview || { tier: 0, pct: 0, talismanBonusPts: 0 };
        const pct = Math.round((chem.pct || 0) * 100);
        const isSel = card.id === selId;
        const connHtml =
          idx < hand.length - 1
            ? (() => {
                const e = edges[idx];
                const pts = e?.pts || 0;
                const cls = pts >= 2 ? "badge-ok" : pts === 1 ? "badge-warn" : "";
                return `<div style="align-self:center;padding:0 2px;"><span class="badge ${cls}" title="${esc(e?.reason || "No link")}">+${pts}</span></div>`;
              })()
            : "";
        return `
          <div class="panel ${isSel ? "selected-row" : ""}" style="flex:1 1 0;min-width:130px;margin:0;border-color:${isSel ? "var(--accent)" : "var(--border)"};">
            <div><strong>${idx + 1}. ${esc(card.name)}</strong></div>
            <div style="margin:4px 0;">${roleBadgesHtml(card)}</div>
            <div>
              <span class="badge ${chem.tier >= 2 ? "badge-ok" : chem.tier === 1 ? "badge-warn" : ""}">Chem ${chem.tier}/3 (+${pct}%)</span>
              ${chem.talismanBonusPts > 0 ? `<span class="badge badge-cap">★ +${chem.talismanBonusPts}</span>` : ""}
            </div>
            <div class="muted" style="font-size:11px;margin-top:4px;">${esc(chem.reason)}</div>
            <div class="row" style="margin-top:6px;">
              <button class="${idPrefix}-arr-move" data-card-id="${esc(card.id)}" data-delta="-1" ${idx === 0 ? "disabled" : ""}>◀</button>
              <button class="${idPrefix}-arr-swap ${isSel ? "primary" : ""}" data-card-id="${esc(card.id)}">${isSel ? "Selected" : selId ? "Swap Here" : "Select"}</button>
              <button class="${idPrefix}-arr-move" data-card-id="${esc(card.id)}" data-delta="1" ${idx === hand.length - 1 ? "disabled" : ""}>▶</button>
            </div>
          </div>
          ${connHtml}
        `;
      })
      .join("");

    return `
      <div class="panel">
        <div class="row" style="justify-content:space-between;">
          <div>
            <strong>Pre-Battle Arrange (Best of ${view.deckSize} · ${esc(view.pool)})</strong>
            <span class="badge badge-ok">Total Chem: ${summary.totalTier}/${summary.maxPossibleTier}</span>
          </div>
          <button id="${idPrefix}LockDeck" class="primary">Lock Order &amp; Start Battle</button>
        </div>
        <div class="muted" style="margin-top:4px;">Order your straight-row hand before Round 1's category is drawn (stats stay hidden).</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:stretch;">${rowHtml}</div>
      </div>
    `;
  }

  if (view.phase === "choose_powerup") {
    const offers = view.ownPowerUpOffers || [];
    const offersHtml = offers
      .map((pid) => {
        const def = getPowerUpDef(pid);
        if (!def) return "";
        return `
          <div class="panel" style="flex:1 1 220px;margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
            <div>
              <div><strong>${esc(def.name)}</strong></div>
              <div style="margin:4px 0;display:flex;gap:4px;flex-wrap:wrap;">
                <span class="badge">${esc(def.turnScope)}</span>
                <span class="badge">${esc(def.categoryPhase)}</span>
              </div>
              <div class="muted" style="font-size:12px;">${esc(def.description)}</div>
            </div>
            <button type="button" class="primary ${idPrefix}-choose-powerup" data-powerup-id="${esc(pid)}">Choose ${esc(def.name)}</button>
          </div>
        `;
      })
      .join("");
    return `
      <div class="panel">
        <div class="row" style="justify-content:space-between;">
          <div>
            <strong>Pre-Game Power-Up Draft (1 of 2 · 1 per match)</strong>
            <span class="badge">${view.opponentPowerUpPicked ? "AI Ready" : "AI Choosing"}</span>
          </div>
          <span class="muted">Bo${view.deckSize} · ${esc(view.pool)}</span>
        </div>
        <div class="muted" style="margin-top:4px;">Choose 1 power-up before Round 1's category is drawn.</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;">${offersHtml}</div>
      </div>
    `;
  }

  const activeCat = view.currentRound?.categoryHidden ? null : view.currentRound?.category;
  const hasBucsPlayApp = Boolean(view.currentRound?.intel?.bucsPlayApp) && Boolean(activeCat);
  const chairmanSet = new Set(view.chairmanCardIds?.A || []);
  const canPlay =
    view.phase === "select_cards" &&
    view.currentRound?.picks?.A === null &&
    !view.currentRound?.pendingTimeout &&
    !view.currentRound?.pendingOneFiveTeam;
  const ownEdges = view.ownHandEdges || [];
  const rowLinksSummary = ownEdges.length > 0
    ? ownEdges
        .map((e, i) => {
          const cls = e.pts >= 2 ? "badge-ok" : e.pts === 1 ? "badge-warn" : "";
          return `<span>${esc(view.ownHand[i]?.name)}</span> <span class="badge ${cls}" title="${esc(e.reason)}">+${e.pts}</span>`;
        })
        .join(" ") + ` <span>${esc(view.ownHand[view.ownHand.length - 1]?.name)}</span>`
    : "";

  const handHtml = view.ownHand
    .map((card) => {
      const chem = card.activeChemistry || card.chemistry || card.chemistryOverview;
      const pct = Math.round((chem?.pct || 0) * 100);
      const chemLine = `<strong>Adjacency Chem:</strong> ${chem?.tier || 0}/3 (+${pct}%) ${chem?.partnerName ? `via <em>${esc(chem.partnerName)}</em>` : ""} <span class="muted">(${esc(chem?.reason || "No active link")})</span>`;
      const scoreLine =
        card.activeBattle && activeCat
          ? ` | <strong>${hasBucsPlayApp && !setup.revealOwnStats ? "BUCS App:" : "Real:"}</strong> ${fmtStat(card.activeBattle.raw)} → <strong>Battle: ${fmtStat(card.activeBattle.battleScore)}</strong>`
          : "";
      const chmBadge = chairmanSet.has(card.id) ? ` <span class="badge badge-cap">★ Chairman</span>` : "";
      return `
        <div class="panel" style="margin-bottom:8px;">
          <div class="row" style="justify-content:space-between;">
            <div>
              <strong>${card.handIndex + 1}. ${esc(card.name)}</strong>${chmBadge} ${roleBadgesHtml(card)}
              ${chem?.talismanBonusPts > 0 ? `<span class="badge badge-cap">Talisman +${chem.talismanBonusPts}</span>` : ""}
              <div class="muted" style="margin-top:4px;">${chemLine}${scoreLine}</div>
              ${renderStatsGrid(card, statMeta)}
            </div>
            <div>
              ${canPlay ? `<button class="primary ${idPrefix}-play-card" data-card-id="${esc(card.id)}">Play Card</button>` : ""}
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  const aiPeekHtml =
    setup.peekAiHand && view.opponentHand
      ? `
        <div class="panel">
          <h4>Dev Peek — AI Remaining Hand (${view.opponentHand.length})</h4>
          <table>
            <thead><tr><th>Player</th><th>Tags</th><th>Hand Chem</th><th>${activeCat ? esc(statMeta[activeCat].label) : "Sample Stats"}</th></tr></thead>
            <tbody>
              ${view.opponentHand
                .map((c) => {
                  const col = activeCat
                    ? `${fmtStat(c.stats?.[activeCat])} -> Battle ${fmtStat(c.activeBattle?.battleScore)}`
                    : `GPG ${fmtStat(c.stats?.gpg)} | WR ${fmtStat(c.stats?.winRate)}% | Conc ${fmtStat(c.stats?.concededPerGame)}`;
                  return `<tr><td><strong>${esc(c.name)}</strong></td><td>${roleBadgesHtml(c)}</td><td class="muted">${formatChemSummary(c.chemistryOverview)}</td><td>${esc(col)}</td></tr>`;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      `
      : "";

  const lastRound = view.history[view.history.length - 1];
  const lastRoundHtml = lastRound
    ? `
      <div class="panel">
        <h4>Last Attempt (#${lastRound.attemptNumber} · R${lastRound.roundNumber}) — ${esc(lastRound.categoryLabel)}${lastRound.reverseSocial ? " (⇄ Rev)" : ""}</h4>
        <div><strong>You:</strong> ${esc(lastRound.A.name)} — ${fmtStat(lastRound.A.rawStat)} (+${Math.round((lastRound.A.effectiveChemPct ?? lastRound.A.chem.pct) * 100)}%${lastRound.A.vuvuzelaBlocked ? " Vuvuzela" : ""})${lastRound.A.vk ? ` · VK ${esc(lastRound.A.vk.label)}` : ""} → <strong>${fmtStat(lastRound.A.battleScore)}</strong>${lastRound.A.powerUp ? ` <span class="badge">${esc(getPowerUpDef(lastRound.A.powerUp)?.name || lastRound.A.powerUp)}</span>` : ""}</div>
        <div><strong>AI:</strong> ${esc(lastRound.B.name)} — ${fmtStat(lastRound.B.rawStat)} (+${Math.round((lastRound.B.effectiveChemPct ?? lastRound.B.chem.pct) * 100)}%${lastRound.B.vuvuzelaBlocked ? " Vuvuzela" : ""})${lastRound.B.vk ? ` · VK ${esc(lastRound.B.vk.label)}` : ""} → <strong>${fmtStat(lastRound.B.battleScore)}</strong>${lastRound.B.powerUp ? ` <span class="badge">${esc(getPowerUpDef(lastRound.B.powerUp)?.name || lastRound.B.powerUp)}</span>` : ""}</div>
        <div style="margin-top:4px;">
          ${lastRound.winner === "tie"
            ? `<span class="badge badge-warn">TIE — Cards returned to remaining hands</span>`
            : `<span class="badge badge-ok">Winner: ${lastRound.winner === "A" ? "You" : "AI"} (${lastRound.scoreAfter.A}–${lastRound.scoreAfter.B})</span>`}
        </div>
      </div>
    `
    : "";

  const historyRows = [...view.history]
    .reverse()
    .map(
      (h) => `
      <tr>
        <td>#${h.attemptNumber} (R${h.roundNumber})</td>
        <td>${esc(h.categoryLabel)}</td>
        <td><strong>${esc(h.A.name)}</strong> (${fmtStat(h.A.battleScore)})</td>
        <td><strong>${esc(h.B.name)}</strong> (${fmtStat(h.B.battleScore)})</td>
        <td>${h.winner === "tie" ? "TIE" : h.winner === "A" ? "You" : "AI"} (${h.scoreAfter.A}–${h.scoreAfter.B})</td>
      </tr>`
    )
    .join("");

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <strong>Scoreboard:</strong> You <strong>${view.score.A}</strong> – <strong>${view.score.B}</strong> AI
          <span class="muted">(First to ${view.targetWins} · Best of ${view.deckSize} · Pool: ${esc(view.pool)})</span>
        </div>
        <div>
          <span class="badge">AI Remaining: ${view.opponentHandCount}</span>
          <span class="badge">Ties: ${view.totalTies}</span>
        </div>
      </div>
      <div class="snake-bar">${snakeHtml}</div>
    </div>
    ${bannerHtml}
    ${tacticalSubPanelHtml}
    ${lastRoundHtml}
    <div class="panel">
      <h4>Your Remaining Hand (${view.ownHand.length} · Total Chem ${view.ownHandChemistrySummary?.totalTier || 0}/${view.ownHand.length * 3})</h4>
      ${rowLinksSummary ? `<div style="margin-bottom:8px;font-size:12px;"><strong>Straight Row:</strong> ${rowLinksSummary}</div>` : ""}
      ${handHtml || '<div class="muted">No cards remaining.</div>'}
    </div>
    ${aiPeekHtml}
    <div class="panel">
      <h4>Round History</h4>
      <div class="scroll-table" style="max-height:220px;">
        <table>
          <thead><tr><th>Attempt</th><th>Category</th><th>Your Card</th><th>AI Card</th><th>Result</th></tr></thead>
          <tbody>${historyRows || '<tr><td colspan="5" class="muted">No rounds resolved yet.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `;
}

// ============================================================
// Dev Sandbox Inventory & Test Collection Manager
// ============================================================

export function renderDevInventoryBar(container, ctx) {
  const { devState, cardsData, cardsById } = ctx;
  const allCards = cardsData?.cards || [];
  const ownedPlayers = new Set(
    devState.ownedCardIds.map((id) => cardsById.get(id)?.playerId).filter(Boolean)
  );

  let collectionMgrHtml = "";
  if (devState.collectionManagerOpen) {
    const q = devState.collectionSearch.trim().toLowerCase();
    const ownedSet = new Set(devState.ownedCardIds);
    const filtered = allCards.filter((c) => {
      if (devState.collectionTierFilter !== "All" && c.tier !== devState.collectionTierFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.playerId.toLowerCase().includes(q)) return false;
      return true;
    });

    const rows = filtered
      .slice(0, 100)
      .map((c) => {
        const owned = ownedSet.has(c.id);
        return `
          <tr class="${owned ? "selected-row" : ""}">
            <td><strong>${esc(c.name)}</strong></td>
            <td>${roleBadgesHtml(c)}</td>
            <td>${owned ? '<span class="badge badge-ok">Owned</span>' : '<span class="muted">Not Owned</span>'}</td>
            <td><button class="btn-col-toggle" data-card-id="${esc(c.id)}">${owned ? "Remove" : "Add"}</button></td>
          </tr>
        `;
      })
      .join("");

    collectionMgrHtml = `
      <div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--border);">
        <div class="row" style="margin-bottom:8px;">
          <strong>Test Collection Presets:</strong>
          <button id="btnColFull">Full (${allCards.length} cards)</button>
          <button id="btnCol25">Random 25 Players</button>
          <button id="btnCol20">Exact 20 Players</button>
          <button id="btnCol15">Locked 15 Players (&lt;20 Test)</button>
          <button id="btnColClear">Clear Collection</button>
        </div>
        <div class="row" style="margin-bottom:8px;">
          <input id="colSearch" type="text" placeholder="Search card or player..." value="${esc(devState.collectionSearch)}" />
          <select id="colTierFilter">
            ${["All", ...LAB_TIERS]
              .map((t) => `<option value="${t}" ${devState.collectionTierFilter === t ? "selected" : ""}>Tier: ${t}</option>`)
              .join("")}
          </select>
          <span class="muted">Showing ${Math.min(filtered.length, 100)} of ${filtered.length} cards</span>
        </div>
        <div class="scroll-table" style="max-height:260px;">
          <table>
            <thead><tr><th>Player</th><th>Card</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="row" style="justify-content:space-between;">
      <div class="row">
        <strong>Dev Sandbox Inventory:</strong>
        <span class="badge badge-ok">Keys: <strong>${devState.keys}</strong></span>
        <span class="badge">Packs: <strong>${ctx.economyState ? ctx.economyState.unopenedPacks.length : devState.packs.total}</strong> (Camp ${devState.packs.campaign} · Bonus ${devState.packs.bonus} · Consol ${devState.packs.consolation})</span>
        <span class="badge badge-cap">Exclusive Cards: <strong>${devState.exclusiveCards.length}</strong></span>
        <span class="badge ${ownedPlayers.size >= 20 ? "badge-ok" : "badge-warn"}">Test Collection: ${devState.ownedCardIds.length} cards / ${ownedPlayers.size} players</span>
        <span class="badge">Sim Day: <strong>${esc(devState.simulatedDayKey)}</strong></span>
      </div>
      <div class="row">
        <button id="btnDevAdd1Key">+1 Key</button>
        <button id="btnDevAdd5Keys">+5 Keys</button>
        <button id="btnDevResetDaily">Reset Daily</button>
        <button id="btnDevNextDay">Simulate Next Day</button>
        <button id="btnDevToggleCol">${devState.collectionManagerOpen ? "Hide" : "Manage"} Test Collection</button>
        <button id="btnDevResetInv">Reset Inventory</button>
      </div>
    </div>
    ${devState.exclusiveCards.length > 0
      ? `<div class="muted" style="margin-top:6px;">Unlocked Exclusive Cards: ${devState.exclusiveCards
          .map((c) => `<span class="badge badge-cap">${esc(c.name)} (${esc(c.awardedPool || c.gender)})</span>`)
          .join(" ")}</div>`
      : ""}
    ${devState.rewardLog.length > 0
      ? `<div class="muted" style="margin-top:4px;">Latest Reward: ${esc(devState.rewardLog[devState.rewardLog.length - 1])}</div>`
      : ""}
    ${collectionMgrHtml}
  `;

  document.getElementById("btnDevAdd1Key")?.addEventListener("click", () => {
    devState.keys += 1;
    devState.rewardLog.push("Dev: +1 Key added");
    ctx.onRender();
  });
  document.getElementById("btnDevAdd5Keys")?.addEventListener("click", () => {
    devState.keys += 5;
    devState.rewardLog.push("Dev: +5 Keys added");
    ctx.onRender();
  });
  document.getElementById("btnDevResetDaily")?.addEventListener("click", () => {
    delete devState.dailyClaims[devState.simulatedDayKey];
    if (ctx.economyState?.dailySpinClaims) {
      delete ctx.economyState.dailySpinClaims[devState.simulatedDayKey];
    }
    ctx.campaignState.runC = null;
    devState.rewardLog.push(`Dev: Reset Daily Challenge & Daily Spin for ${devState.simulatedDayKey}`);
    ctx.onRender();
  });
  document.getElementById("btnDevNextDay")?.addEventListener("click", () => {
    devState.simulatedDayKey = shiftDayKey(devState.simulatedDayKey, 1);
    ctx.campaignState.runC = null;
    devState.rewardLog.push(`Dev: Advanced simulated date to ${devState.simulatedDayKey}`);
    ctx.onRender();
  });
  document.getElementById("btnDevToggleCol")?.addEventListener("click", () => {
    devState.collectionManagerOpen = !devState.collectionManagerOpen;
    ctx.onRender();
  });
  document.getElementById("btnDevResetInv")?.addEventListener("click", () => {
    devState.keys = 0;
    devState.packs = { total: 0, campaign: 0, bonus: 0, consolation: 0 };
    devState.exclusiveCards = [];
    if (ctx.economyState) {
      ctx.economyState.keys = 0;
      ctx.economyState.unopenedPacks = [];
      ctx.economyState.pendingPick = null;
    }
    devState.rewardLog = ["Dev: Inventory reset"];
    ctx.onRender();
  });

  const pickDistinctPlayersPreset = (targetPlayers, seedOffset) => {
    const shuffled = shuffleArray(allCards, normalizeSeed(ctx.setup.seed) + seedOffset).items;
    const picked = [];
    const seen = new Set();
    for (const c of shuffled) {
      if (seen.has(c.playerId)) continue;
      picked.push(c.id);
      seen.add(c.playerId);
      if (seen.size >= targetPlayers) break;
    }
    devState.ownedCardIds = picked;
    ctx.onRender();
  };

  document.getElementById("btnColFull")?.addEventListener("click", () => {
    devState.ownedCardIds = allCards.map((c) => c.id);
    ctx.onRender();
  });
  document.getElementById("btnCol25")?.addEventListener("click", () => pickDistinctPlayersPreset(25, 251));
  document.getElementById("btnCol20")?.addEventListener("click", () => pickDistinctPlayersPreset(20, 201));
  document.getElementById("btnCol15")?.addEventListener("click", () => pickDistinctPlayersPreset(15, 151));
  document.getElementById("btnColClear")?.addEventListener("click", () => {
    devState.ownedCardIds = [];
    ctx.onRender();
  });

  document.getElementById("colSearch")?.addEventListener("input", (e) => {
    devState.collectionSearch = e.target.value;
    ctx.onRender();
    const input = document.getElementById("colSearch");
    if (input) {
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  });
  document.getElementById("colTierFilter")?.addEventListener("change", (e) => {
    devState.collectionTierFilter = e.target.value;
    ctx.onRender();
  });
  container.querySelectorAll(".btn-col-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.cardId;
      const idx = devState.ownedCardIds.indexOf(cid);
      if (idx >= 0) devState.ownedCardIds.splice(idx, 1);
      else devState.ownedCardIds.push(cid);
      ctx.onRender();
    });
  });
}

// ============================================================
// Campaign A: Monthly Calendar Campaign
// ============================================================

function renderCampaignACalendarHtml(run) {
  const daysHtml = run.calendar.days
    .map((d) => {
      const isCurrent = d.day === run.currentDay && run.status === "active";
      const isDone = d.day < run.currentDay || run.status !== "active";
      const typeCls =
        d.eventType === "match"
          ? "cal-day-match"
          : d.eventType === "training" || d.isTrainingWeekday
            ? "cal-day-training"
            : d.eventType === "social"
              ? "cal-day-social"
              : "";
      const stateCls = isCurrent ? "cal-day-active" : isDone ? "cal-day-done" : "";
      return `
        <div class="cal-day ${typeCls} ${stateCls}">
          <div><strong>Day ${d.day}</strong> (${esc(d.weekday)})</div>
          <div class="muted">${esc(d.label)}</div>
        </div>
      `;
    })
    .join("");

  return `
    <details>
      <summary>1-Month Calendar (${esc(run.pool)} Pool · Training Days: ${esc(run.calendar.trainingWeekdays.join(" / "))} · Current Day ${run.currentDay})</summary>
      <div class="cal-grid">${daysHtml}</div>
    </details>
  `;
}

function renderCampaignASquadDrawer(run, ctx) {
  const { cardsById, statMeta, chemistryData, setup } = ctx;
  const starters = run.starterIds.map((id) => cardsById.get(id)).filter(Boolean);
  const bench = run.benchIds.map((id) => cardsById.get(id)).filter(Boolean);
  const runCfg = {
    ...ctx.getRuntimeConfig(),
    runLinks: run.runLinks,
    runPlayerChemBonus: run.runPlayerChemBonus || {},
  };

  const renderList = (cards, label, lockFirst = false) =>
    cards
      .map((raw, idx) => {
        const card = sanitizeCard(raw, { revealStats: setup.revealOwnStats || run.status !== "active" });
        const ov = getCardChemistryOverview(raw, starters, statMeta, chemistryData, runCfg);
        const slotTag = lockFirst && idx === 0 ? "GK · Locked" : label;
        const bb = Math.max(0, Number(run.runPlayerChemBonus?.[card.playerId] || 0));
        const bbBadge = bb > 0 ? ` <span class="badge badge-ok">Balloon Bar +${bb}</span>` : "";
        return `<li><strong>${esc(card.name)}</strong> (${esc(slotTag)}) ${roleBadgesHtml(card)}${bbBadge} — <span class="muted">${formatChemSummary(ov)}</span></li>`;
      })
      .join("");

  const linksList = Object.entries(run.runLinks || {}).map(([key, tier]) => {
    const [pA, pB] = key.split("|");
    return `<span class="badge badge-ok">${esc(pA)} ↔ ${esc(pB)} (Tier ${tier} Drill)</span>`;
  });

  const balloonList = Object.entries(run.runPlayerChemBonus || {})
    .filter(([, bonus]) => Number(bonus) > 0)
    .map(([pid, bonus]) => {
      const matchCard = [...starters, ...bench].find((c) => c.playerId === pid);
      const label = matchCard ? matchCard.name : pid;
      return `<span class="badge badge-ok">${esc(label)} (+${bonus} chem)</span>`;
    });

  return `
    <div class="panel">
      <h4>Squad Inspector (${starters.length} Starters + ${bench.length} Subs)</h4>
      <div class="grid-2">
        <div><strong>Starters (${starters.length})</strong><ol>${renderList(starters, "Starter", true)}</ol></div>
        <div><strong>Bench (${bench.length})</strong><ol>${renderList(bench, "Sub", false)}</ol></div>
      </div>
      ${balloonList.length > 0 ? `<div style="margin-top:6px;"><strong>Pre-training Balloon Bar:</strong> ${balloonList.join(" ")}</div>` : ""}
      ${linksList.length > 0 ? `<div style="margin-top:6px;"><strong>Run-Only Chemistry Drills:</strong> ${linksList.join(" ")}</div>` : ""}
    </div>
  `;
}

function renderCrossEraLadderDetails(run) {
  if (!run?.ladder?.length) return "";
  const rows = run.ladder
    .map((fx, idx) => {
      const stateTag =
        idx < run.wins
          ? '<span class="badge badge-ok">Won</span>'
          : idx === run.matchIndex && run.status === "active"
            ? '<span class="badge badge-cap">Next</span>'
            : '<span class="badge">Upcoming</span>';
      return `
        <tr>
          <td>M${fx.matchNumber} ${stateTag}</td>
          <td><span class="badge">${esc(fx.season)}</span> <span class="badge">${esc(fx.matchGender)}</span></td>
          <td><strong>${esc(fx.name)}</strong><br/><span class="muted">${esc(fx.subtitle)}</span></td>
          <td><code>${esc(fx.aiDifficulty)}</code> · Rating ${fx.forecast?.difficultyRating ?? "—"}/100</td>
        </tr>
      `;
    })
    .join("");
  const seasonsCount = new Set(run.ladder.map((f) => f.season)).size;
  return `
    <details style="margin-top:8px;">
      <summary>6-Match Cross-Era Ladder Preview (${seasonsCount} distinct eras · ${esc(run.pool)} pool)</summary>
      <table style="margin-top:6px;">
        <thead><tr><th>Stage</th><th>Era / Squad</th><th>Historic Match</th><th>Difficulty</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </details>
  `;
}

let notepadDefaultsCache = null;
let notepadDefaultsPromise = null;

function loadNotepadDefaults(ctx) {
  if (notepadDefaultsPromise) return notepadDefaultsPromise;
  if (typeof fetch !== "function") return Promise.resolve(null);
  notepadDefaultsPromise = fetch("../../CAMPAIGN_SETTINGS.txt", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && typeof data === "object") {
        notepadDefaultsCache = data;
        const cs = ctx?.campaignState;
        if (cs && !cs.devSettingsACustomized) {
          cs.devSettingsA = { ...getDefaultDevSettingsA(), ...data };
          if (typeof ctx.render === "function") ctx.render();
        }
      }
      return notepadDefaultsCache;
    })
    .catch(() => null);
  return notepadDefaultsPromise;
}

function getDefaultDevSettingsA() {
  const base = {
    firstTeamBalance: "natural",
    draftOfferSize: 2,
    benchSize: 1,
    guaranteeGk: false,
    draftTierFilter: "all",
    startingBucsPoints: 0,
    bucsPointsPerWin: 3,
    maxTacticalSubs: 1,
    socialSkipCost: 2,
    respinCost: 2,
    balloonBarCost: 2,
    tieAcquisitionCost: 2,
    rarityPrimeCost: 4,
    rarityTalismanCost: 5,
    chemDrillCost: 3,
    benchUpgradeCost: 2,
    aiDifficultyOverride: "escalating",
    maxLives: 1,
  };
  return notepadDefaultsCache ? { ...base, ...notepadDefaultsCache } : base;
}

function buildCampaignAConfigFromDev(ctx) {
  const base = ctx.getRuntimeConfig();
  const s = ctx.campaignState.devSettingsA || getDefaultDevSettingsA();
  const weight = s.firstTeamBalance === "natural" ? null : Number(s.firstTeamBalance) / 100;
  return {
    ...base,
    campaign: {
      ...base.campaign,
      campaignAFirstTeamWeight: weight,
      campaignADraftOfferSize: Number(s.draftOfferSize) || 2,
      campaignABenchSize: Math.max(0, Number(s.benchSize ?? 3)),
      campaignAGuaranteeGk: Boolean(s.guaranteeGk),
      campaignADraftTierFilter: s.draftTierFilter || "all",
      campaignAStartingBucsPoints: Math.max(0, Number(s.startingBucsPoints) || 0),
      bucsPointsPerWin: Math.max(1, Number(s.bucsPointsPerWin) || 3),
      campaignAMaxTacticalSubs: Math.max(0, Number(s.maxTacticalSubs ?? 1)),
      socialSkipCost: Math.max(0, Number(s.socialSkipCost ?? 2)),
      campaignAAiDifficultyOverride: s.aiDifficultyOverride || "escalating",
      campaignAMaxLives: Math.max(1, Number(s.maxLives) || 1),
      shopCosts: {
        ...base.campaign.shopCosts,
        respinPlayer: Math.max(1, Number(s.respinCost) || 2),
        balloonBar: Math.max(1, Number(s.balloonBarCost) || 2),
        tieAcquisition: Math.max(1, Number(s.tieAcquisitionCost) || 2),
        buyRarityPrime: Math.max(1, Number(s.rarityPrimeCost) || 4),
        buyRarityEusa: Math.max(1, Number(s.rarityPrimeCost) || 4),
        buyRarityTalisman: Math.max(1, Number(s.rarityTalismanCost) || 5),
        buyRarityImmortal: Math.max(1, Number(s.rarityTalismanCost) || 5),
        chemistryDrill: Math.max(1, Number(s.chemDrillCost) || 3),
        benchUpgrade: Math.max(1, Number(s.benchUpgradeCost) || 2),
      },
    },
  };
}

function renderCampaignADevSettingsHtml(cs) {
  const s = cs.devSettingsA || getDefaultDevSettingsA();
  const def = getDefaultDevSettingsA();
  const modifiedCount = Object.keys(def).filter((k) => s[k] !== def[k]).length;

  return `
    <details id="campADevDetails" style="margin-top:8px;" ${cs.devSettingsAOpen ? "open" : ""}>
      <summary>Pre-Launch Dev Balance Settings ${modifiedCount > 0 ? `<span class="badge badge-warn">${modifiedCount} custom</span>` : `<span class="badge">Defaults</span>`}</summary>
      <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);">
        <div class="row" style="margin-bottom:8px;">
          <strong>Draft:</strong>
          <label>1s vs 2s Balance:
            <select id="devA1sBal">
              <option value="natural" ${s.firstTeamBalance === "natural" ? "selected" : ""}>Natural Pool</option>
              <option value="0" ${s.firstTeamBalance === "0" ? "selected" : ""}>0% (2s Only)</option>
              <option value="25" ${s.firstTeamBalance === "25" ? "selected" : ""}>25% 1s / 75% 2s</option>
              <option value="50" ${s.firstTeamBalance === "50" ? "selected" : ""}>50% 1s / 50% 2s</option>
              <option value="75" ${s.firstTeamBalance === "75" ? "selected" : ""}>75% 1s / 25% 2s</option>
              <option value="100" ${s.firstTeamBalance === "100" ? "selected" : ""}>100% (1s Only)</option>
            </select>
          </label>
          <label>Choices / Spot:
            <select id="devAOfferSize">
              ${[2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(s.draftOfferSize) === n ? "selected" : ""}>1 of ${n}</option>`).join("")}
            </select>
          </label>
          <label>Subs:
            <select id="devABenchSize">
              ${[0, 1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${Number(s.benchSize) === n ? "selected" : ""}>${n} subs</option>`).join("")}
            </select>
          </label>
          <span class="badge badge-gk">Pick #1: 1-of-2 GK (Locked)</span>
          <label>Card Pool:
            <select id="devATierFilter">
              <option value="all" ${s.draftTierFilter === "all" ? "selected" : ""}>All Tiers</option>
              <option value="career_only" ${s.draftTierFilter === "career_only" ? "selected" : ""}>Career Only</option>
              <option value="no_elite" ${s.draftTierFilter === "no_elite" ? "selected" : ""}>Career + Prime Only</option>
            </select>
          </label>
        </div>

        <div class="row" style="margin-bottom:8px;">
          <strong>Run &amp; Rules:</strong>
          <label>Starting BUCS Pts: <input id="devAStartPts" type="number" min="0" max="20" value="${esc(s.startingBucsPoints)}" style="width:60px;" /></label>
          <label>Pts / Win: <input id="devAPtsWin" type="number" min="1" max="10" value="${esc(s.bucsPointsPerWin)}" style="width:55px;" /></label>
          <label>Tactical Subs / Match: <input id="devATacSubs" type="number" min="0" max="3" value="${esc(s.maxTacticalSubs)}" style="width:55px;" /></label>
          <label>Lives:
            <select id="devALives">
              <option value="1" ${Number(s.maxLives) === 1 ? "selected" : ""}>1 (Sudden Death)</option>
              <option value="2" ${Number(s.maxLives) === 2 ? "selected" : ""}>2 Lives</option>
              <option value="3" ${Number(s.maxLives) === 3 ? "selected" : ""}>3 Lives</option>
            </select>
          </label>
          <label>AI Difficulty:
            <select id="devAAiDiff">
              <option value="escalating" ${s.aiDifficultyOverride === "escalating" ? "selected" : ""}>Escalating (Spec)</option>
              <option value="campaign_easy" ${s.aiDifficultyOverride === "campaign_easy" ? "selected" : ""}>All Easy</option>
              <option value="campaign_medium" ${s.aiDifficultyOverride === "campaign_medium" ? "selected" : ""}>All Medium</option>
              <option value="campaign_hard" ${s.aiDifficultyOverride === "campaign_hard" ? "selected" : ""}>All Hard</option>
            </select>
          </label>
        </div>

        <div class="row">
          <strong>Shop &amp; Social Costs:</strong>
          <label>Social Skip: <input id="devASocialCost" type="number" min="0" max="10" value="${esc(s.socialSkipCost)}" style="width:55px;" /></label>
          <label>Re-spin: <input id="devARespinCost" type="number" min="1" max="10" value="${esc(s.respinCost)}" style="width:55px;" /></label>
          <label>Balloon Bar: <input id="devABalloonCost" type="number" min="1" max="10" value="${esc(s.balloonBarCost)}" style="width:55px;" /></label>
          <label>Tie Acq: <input id="devATieCost" type="number" min="1" max="10" value="${esc(s.tieAcquisitionCost)}" style="width:55px;" /></label>
          <label>Prime/EUSA: <input id="devAPrimeCost" type="number" min="1" max="10" value="${esc(s.rarityPrimeCost)}" style="width:55px;" /></label>
          <label>Talisman: <input id="devATalCost" type="number" min="1" max="10" value="${esc(s.rarityTalismanCost)}" style="width:55px;" /></label>
          <label>Chem Drill: <input id="devADrillCost" type="number" min="1" max="10" value="${esc(s.chemDrillCost)}" style="width:55px;" /></label>
          <label>Bench Upgrade: <input id="devABenchCost" type="number" min="1" max="10" value="${esc(s.benchUpgradeCost)}" style="width:55px;" /></label>
          <button id="btnDevAResetDefaults">Reset Defaults</button>
        </div>
      </div>
    </details>
  `;
}

function bindCampaignADevSettingsEvents(cs, ctx) {
  const s = cs.devSettingsA;
  document.getElementById("campADevDetails")?.addEventListener("toggle", (e) => {
    cs.devSettingsAOpen = e.target.open;
  });
  const bindVal = (id, key, parseFn = (v) => v) => {
    document.getElementById(id)?.addEventListener("change", (e) => {
      s[key] = parseFn(e.target.type === "checkbox" ? e.target.checked : e.target.value);
      ctx.onRender();
    });
  };
  bindVal("devA1sBal", "firstTeamBalance");
  bindVal("devAOfferSize", "draftOfferSize", Number);
  bindVal("devABenchSize", "benchSize", Number);
  bindVal("devAGuaranteeGk", "guaranteeGk", Boolean);
  bindVal("devATierFilter", "draftTierFilter");
  bindVal("devAStartPts", "startingBucsPoints", Number);
  bindVal("devAPtsWin", "bucsPointsPerWin", Number);
  bindVal("devATacSubs", "maxTacticalSubs", Number);
  bindVal("devALives", "maxLives", Number);
  bindVal("devAAiDiff", "aiDifficultyOverride");
  bindVal("devASocialCost", "socialSkipCost", Number);
  bindVal("devARespinCost", "respinCost", Number);
  bindVal("devABalloonCost", "balloonBarCost", Number);
  bindVal("devATieCost", "tieAcquisitionCost", Number);
  bindVal("devAPrimeCost", "rarityPrimeCost", Number);
  bindVal("devATalCost", "rarityTalismanCost", Number);
  bindVal("devADrillCost", "chemDrillCost", Number);
  bindVal("devABenchCost", "benchUpgradeCost", Number);
  document.getElementById("btnDevAResetDefaults")?.addEventListener("click", () => {
    cs.devSettingsA = getDefaultDevSettingsA();
    ctx.onRender();
  });
}

function extractFixtureYear(fx) {
  const dateStr = String(fx?.date || "");
  const dateMatch = dateStr.match(/\b(\d{4})\b/);
  if (dateMatch) return dateMatch[1];
  const seasonStr = String(fx?.season || "");
  const eusaMatch = seasonStr.match(/\b(\d{4})\b/);
  if (eusaMatch) return eusaMatch[1];
  const spanMatch = seasonStr.match(/^(\d{2})-\d{2}$/);
  if (spanMatch) return `20${spanMatch[1]}`;
  return "";
}

function formatRetroCalendarEvent(d, run) {
  if (d.eventType === "match") {
    const fx = run?.ladder?.[d.matchIndex];
    if (fx) {
      const club = fx.oppClub || fx.opponent || "Opponent";
      const year = extractFixtureYear(fx);
      return `Bristol vs ${club}${year ? ` ${year}` : ""}`;
    }
    return `Match ${(d.matchIndex ?? 0) + 1}`;
  }
  if (d.eventType === "training") return "Training";
  if (d.eventType === "social") return "Social";
  if (d.day === 1 || d.eventType === "draft") return "Preseason";
  return "";
}

function renderRetroLauncherPhone(viewportPreset) {
  const [vw, vh] = String(viewportPreset || "390x780").split("x");
  return `
    <div class="bm-stage-wrap">
      <div class="bm-phone bm-phone-styled" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        <div class="ca-launcher-arena">
          <button type="button" id="btnCampALaunchRetro" class="ca-retro-btn">Draft Campaign</button>
        </div>
      </div>
    </div>
  `;
}

function renderRetroCalendarPhone(run, viewportPreset, actionMode) {
  const [vw, vh] = String(viewportPreset || "390x780").split("x");
  const currentDay = Math.max(1, Math.min(28, Number(run.currentDay) || 1));
  const weekNum = Math.ceil(currentDay / 7);
  const weekStartDay = (weekNum - 1) * 7 + 1;
  const rows = [];
  for (let i = 0; i < 7; i += 1) {
    const dayNum = weekStartDay + i;
    const calDay = run.calendar.days.find((d) => d.day === dayNum);
    if (!calDay) {
      rows.push(`<div class="ca-cal-row ca-cal-row-rest"><span class="ca-cal-row-day">—</span><span class="ca-cal-row-evt"></span></div>`);
      continue;
    }
    const isToday = dayNum === currentDay;
    const evtText = formatRetroCalendarEvent(calDay, run);
    const typeCls =
      calDay.eventType === "match"
        ? "ca-cal-row-match"
        : calDay.eventType === "training"
          ? "ca-cal-row-training"
          : calDay.eventType === "social"
            ? "ca-cal-row-social"
            : "ca-cal-row-rest";
    rows.push(`
      <div class="ca-cal-row ${typeCls} ${isToday ? "ca-cal-row-today" : ""}">
        <span class="ca-cal-row-day">${esc(calDay.weekday)} ${calDay.day}</span>
        <span class="ca-cal-row-evt">${esc(evtText)}</span>
      </div>
    `);
  }
  const btnLabel = actionMode === "train" ? "TRAIN" : "PLAY";
  const btnId = actionMode === "train" ? "btnCampACalTrain" : "btnCampAPlayMatch";
  return `
    <div class="bm-stage-wrap">
      <div class="bm-phone ca-phone-calendar" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        <div class="ca-cal-week-hdr">Week ${weekNum}</div>
        <div class="ca-cal-rows">${rows.join("")}</div>
        <div class="ca-cal-footer">
          <button type="button" id="${btnId}" class="ca-retro-btn ca-cal-action-btn">${btnLabel}</button>
        </div>
      </div>
    </div>
  `;
}

function renderRetroMatchBlackboardPhone(run, viewportPreset) {
  const [vw, vh] = String(viewportPreset || "390x780").split("x");
  const fx = run?.ladder?.[run.matchIndex];
  const squad = sortMatchSquadForBlackboard(fx?.squad || []);
  const hasPureGk = squad.some((e) => Boolean(e?.isPureGk));
  const oppLabel = fx?.oppClub || fx?.opponent || "Opponent";
  const resultText = fx ? `Bristol ${fx.bristolScore} - ${fx.oppScore} ${oppLabel}` : "Match Sheet";
  const metaParts = [];
  if (fx?.season === "EUSA 2023") {
    metaParts.push("EUSA 2023");
  } else if (fx?.season) {
    metaParts.push(`${fx.season} ${fx.teamLabel || ""}`.trim());
  }
  if (fx?.isCup) metaParts.push("Cup");
  const subText = metaParts.join(" · ");

  const rowsHtml = squad.length > 0
    ? [
        ...squad.map((entry) => {
          const isLeadGk = hasPureGk ? Boolean(entry?.isPureGk) : Boolean(entry?.isGk);
          return `<div class="ca-ms-row${isLeadGk ? " ca-ms-row-gk" : ""}">${esc(formatBlackboardSquadLine(entry, { isLeadGk }))}</div>`;
        }),
        ...(fx?.hasScorers === false
          ? [`<div class="ca-ms-row ca-ms-row-note">(Scorers not recorded)</div>`]
          : []),
      ].join("")
    : `<div class="ca-ms-row ca-ms-row-empty">No squad sheet recorded</div>`;

  return `
    <div class="bm-stage-wrap">
      <div class="bm-phone ca-phone-calendar ca-phone-matchsheet" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        <div class="ca-ms-hdr">
          <div class="ca-ms-result">${esc(resultText)}</div>
          ${subText ? `<div class="ca-ms-sub">${esc(subText)}</div>` : ""}
        </div>
        <div class="ca-ms-list">${rowsHtml}</div>
        <div class="ca-cal-footer">
          <button type="button" id="btnCampABlackboardContinue" class="ca-retro-btn ca-cal-action-btn">CONTINUE</button>
        </div>
      </div>
    </div>
  `;
}

function renderRetroPostWinSpinPhone(run, ctx) {
  preloadCardSilhouettes(getActiveSilhouetteGroup());
  const cs = ctx.campaignState;
  const { cardsById, setup } = ctx;
  const [vw, vh] = String(getMobileViewportPreset() || "390x780").split("x");
  const spin = run.pendingPostWinSpin;
  const gkId = run.gkCardId || run.starterIds[0];

  let arenaHtml = "";
  let dockHtml = "";

  if (spin?.status === "ready") {
    const shufCls = cs.postWinSpinAnimatingA ? "ca-shuffle-deck is-shuffling" : "ca-shuffle-deck";
    arenaHtml = `
      <div class="ca-spin-arena">
        <div class="ca-spin-title">MATCH ${run.lastMatchSummary?.matchNumber || ""} WON!<br/>BEATEN ROSTER SPIN</div>
        <div class="${shufCls}" aria-hidden="true">
          <div class="ca-shuffle-card"></div>
          <div class="ca-shuffle-card"></div>
          <div class="ca-shuffle-card"></div>
          <div class="ca-shuffle-card"></div>
          <div class="ca-shuffle-card"></div>
        </div>
        <div class="ca-spin-btn-row">
          <button type="button" id="btnCampAPostWinSpinRetro" class="ca-retro-btn" ${cs.postWinSpinAnimatingA ? "disabled" : ""}>${cs.postWinSpinAnimatingA ? "SHUFFLING..." : "SPIN ROSTER"}</button>
          <button type="button" id="btnCampAPostWinSkipDirect" class="ca-retro-btn ca-retro-btn-secondary" ${cs.postWinSpinAnimatingA ? "disabled" : ""}>SKIP</button>
        </div>
      </div>
    `;
  } else if (spin?.status === "spun" && spin.spunCardId) {
    const rawSpun = cardsById.get(spin.spunCardId);
    const spunCard = sanitizeCard(rawSpun, { revealStats: setup.revealOwnStats });
    const replaceableIds = new Set(
      spin.spunIsPureGk
        ? [gkId].filter(Boolean)
        : spin.spunIsGk
          ? [...run.starterIds, ...run.benchIds]
          : [...run.starterIds.filter((id) => id !== gkId), ...run.benchIds]
    );
    const selId = cs.postWinSwapSelectedIdA && replaceableIds.has(cs.postWinSwapSelectedIdA)
      ? cs.postWinSwapSelectedIdA
      : null;
    cs.postWinSwapSelectedIdA = selId;

    const cardMarkup = renderCardHtml(spunCard, getCardDesignOpts(spunCard), {
      compact: true,
      hideStats: !setup.revealOwnStats,
      footerHtml: "",
      cardClass: "bm-draft-cl-card",
    });

    arenaHtml = `
      <div class="ca-spin-arena">
        <div class="ca-reveal-card-wrap">${cardMarkup}</div>
        <div class="ca-spin-btn-row">
          <button type="button" id="btnCampAPostWinSwapRetro" class="ca-retro-btn" ${selId ? "" : "disabled"}>SWAP</button>
          <button type="button" id="btnCampAPostWinSkipRetro" class="ca-retro-btn ca-retro-btn-secondary">SKIP</button>
        </div>
      </div>
    `;

    const allSlots = [
      ...run.starterIds.map((id) => ({ id, isSub: false })),
      ...run.benchIds.map((id) => ({ id, isSub: true })),
    ];
    const miniHtml = allSlots.map(({ id, isSub }) => {
      const c = cardsById.get(id);
      if (!c) return "";
      const eligible = replaceableIds.has(id);
      const isSelected = id === selId;
      const mini = renderMiniCardTopHtml(c, getCardDesignOpts(c), {
        selected: isSelected,
        disabled: !eligible,
        isStatic: false,
        forceRect: true,
        fullName: true,
      }).replace("<button ", `<button data-spin-slot="${esc(id)}" `);
      if (isSub) {
        return `<span class="ca-swap-sub-slot"><span class="ca-swap-sub-badge">SUB</span>${mini}</span>`;
      }
      return mini;
    }).join("");

    dockHtml = `
      <div class="bm-hand-dock bm-hand-dock-styled ca-swap-dock">
        <div class="bm-hand-grid bm-hand-grid-styled" style="--bm-hand-count:${Math.max(1, allSlots.length)};">
          ${miniHtml}
        </div>
      </div>
    `;
  } else {
    arenaHtml = `
      <div class="ca-spin-arena">
        <div class="ca-spin-title">MATCH ${run.lastMatchSummary?.matchNumber || ""} WON!<br/>NO NEW PLAYERS ON SHEET</div>
        <button type="button" id="btnCampANextNode" class="ca-retro-btn">CONTINUE</button>
      </div>
    `;
  }

  return `
    <div class="bm-stage-wrap">
      <div class="bm-phone bm-phone-styled" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        <div class="bm-arena">${arenaHtml}</div>
        ${dockHtml}
      </div>
    </div>
  `;
}

function renderRetroWhiteboardPhone(run, ctx) {
  preloadCardSilhouettes(getActiveSilhouetteGroup());
  const cs = ctx.campaignState;
  const { cardsById, setup } = ctx;
  const [vw, vh] = String(getMobileViewportPreset() || "390x780").split("x");
  const shop = getCampaignAShopState(run, ctx.cardsData);
  const respinDrill = shop.drills.find((d) => d.id === "respin_player");
  const skipSocialDrill = shop.drills.find((d) => d.id === "skip_social");
  const balloonBarDrill = shop.drills.find((d) => d.id === "balloon_bar");
  const tieAcqDrill = shop.drills.find((d) => d.id === "tie_acquisition");
  const tieEligibleSet = new Set(tieAcqDrill?.eligibleCardIds || []);
  const allSquad = [...run.starterIds, ...run.benchIds].map((id) => cardsById.get(id)).filter(Boolean);
  const gkId = run.gkCardId || run.starterIds[0];
  const pickMode = cs.shopPickModeA || null;

  let bodyContent = "";
  if (shop.pendingShopAction?.type === "respin_choice") {
    const p = shop.pendingShopAction;
    const oldC = cardsById.get(p.targetCardId);
    const newC = sanitizeCard(cardsById.get(p.candidateCardId), { revealStats: setup.revealOwnStats });
    const cardMarkup = renderCardHtml(newC, getCardDesignOpts(newC), {
      compact: true,
      hideStats: !setup.revealOwnStats,
      footerHtml: "",
      cardClass: "bm-draft-cl-card",
    });
    bodyContent = `
      <div class="ca-wb-respin-result">
        <div class="ca-wb-heading">Replace ${esc(oldC?.name || "player")}?</div>
        ${cardMarkup}
        <div class="ca-wb-btn-row">
          <button type="button" id="btnShopRespinSwap" class="ca-wb-action-btn ca-wb-action-swap">Swap</button>
          <button type="button" id="btnShopRespinKeep" class="ca-wb-action-btn ca-wb-action-secondary">Keep</button>
        </div>
      </div>
    `;
  } else if (pickMode === "respin") {
    const listHtml = allSquad.map((c) => {
      const slotTag = c.id === gkId ? "GK" : run.starterIds.includes(c.id) ? "Starter" : "Sub";
      return `
        <button type="button" class="ca-wb-pick-btn" data-wb-respin-id="${esc(c.id)}">
          <span>${esc(c.name)}</span>
          <span class="ca-wb-pick-role">${slotTag}</span>
        </button>
      `;
    }).join("");
    bodyContent = `
      <div class="ca-wb-heading">Pick player to re-spin:</div>
      <div class="ca-wb-pick-list">${listHtml}</div>
      <div class="ca-wb-footer">
        <button type="button" id="btnWbCancelPick" class="ca-wb-action-btn ca-wb-action-secondary">Back</button>
      </div>
    `;
  } else if (pickMode === "balloon_bar") {
    const starterSet = new Set(run.starterIds);
    const starterCards = run.starterIds.map((id) => cardsById.get(id)).filter(Boolean);
    const handChem = evaluateHandChemistry(starterCards, ctx.chemistryData, {
      runPlayerChemBonus: run.runPlayerChemBonus,
    });
    const listHtml = allSquad.map((c) => {
      const isStarter = starterSet.has(c.id);
      const slotTag = c.id === gkId ? "GK" : isStarter ? "Starter" : "Sub";
      const bonus = Math.max(0, Number(run.runPlayerChemBonus?.[c.playerId] || 0));
      const tag = bonus > 0 ? `${slotTag} (+${bonus})` : slotTag;
      const tier = isStarter ? Math.max(0, Math.min(3, handChem?.byCardId?.[c.id]?.tier || 0)) : 0;
      const dotsHtml = isStarter
        ? `<span class="ca-wb-chem-dots" aria-hidden="true">${[0, 1, 2]
            .map((i) => `<span class="ca-wb-chem-dot${i < tier ? " is-filled" : ""}"></span>`)
            .join("")}</span>`
        : "";
      return `
        <button type="button" class="ca-wb-pick-btn" data-wb-balloon-id="${esc(c.id)}">
          <span class="ca-wb-pick-name-wrap"><span>${esc(c.name)}</span>${dotsHtml}</span>
          <span class="ca-wb-pick-role">${tag}</span>
        </button>
      `;
    }).join("");
    bodyContent = `
      <div class="ca-wb-heading">Balloon Bar (+1 chem):</div>
      <div class="ca-wb-pick-list">${listHtml}</div>
      <div class="ca-wb-footer">
        <button type="button" id="btnWbCancelPick" class="ca-wb-action-btn ca-wb-action-secondary">Back</button>
      </div>
    `;
  } else if (pickMode === "tie_acquisition") {
    const listHtml = allSquad.map((c) => {
      const eligible = tieEligibleSet.has(c.id);
      const statusTag = c.tier === "Prime" ? "Prime" : eligible ? "→ Prime" : "No Prime";
      const showTierParen = c.tier && c.tier !== "Career" && c.tier !== "Prime";
      const displayName = showTierParen ? `${c.name} (${c.tier})` : c.name;
      return `
        <button type="button" class="ca-wb-pick-btn" data-wb-tie-id="${esc(c.id)}" ${eligible ? "" : "disabled"}>
          <span>${esc(displayName)}</span>
          <span class="ca-wb-pick-role">${statusTag}</span>
        </button>
      `;
    }).join("");
    bodyContent = `
      <div class="ca-wb-heading">Tie Acquisition (Prime):</div>
      <div class="ca-wb-pick-list">${listHtml}</div>
      <div class="ca-wb-footer">
        <button type="button" id="btnWbCancelPick" class="ca-wb-action-btn ca-wb-action-secondary">Back</button>
      </div>
    `;
  } else {
    const respinDisabled = !respinDrill?.affordable;
    const skipBought = Boolean(skipSocialDrill?.purchased);
    const skipDisabled = skipBought || !skipSocialDrill?.affordable;
    const balloonDisabled = !balloonBarDrill?.affordable;
    const tieNoEligible = (tieAcqDrill?.eligibleCardIds?.length || 0) === 0;
    const tieDisabled = !tieAcqDrill?.affordable;
    bodyContent = `
      <div class="ca-wb-drills">
        <button type="button" id="btnWbOpenRespin" class="ca-wb-drill" ${respinDisabled ? "disabled" : ""}>
          <div class="ca-wb-drill-top">
            <span class="ca-wb-drill-name">Give it a go</span>
            <span class="ca-wb-drill-cost">${respinDrill?.cost ?? 2} pts</span>
          </div>
          <div class="ca-wb-drill-desc">Re-spin 1 player (keep or swap)</div>
        </button>
        <button type="button" id="btnWbBuySkipSocial" class="ca-wb-drill" ${skipDisabled ? "disabled" : ""}>
          <div class="ca-wb-drill-top">
            <span class="ca-wb-drill-name">Skip social</span>
            <span class="ca-wb-drill-cost ${skipBought ? "ca-wb-drill-cost-ok" : ""}">${skipBought ? "Bought" : `${skipSocialDrill?.cost ?? 2} pts`}</span>
          </div>
          <div class="ca-wb-drill-desc">Protect squad from Match 6 Social</div>
        </button>
        <button type="button" id="btnWbOpenBalloonBar" class="ca-wb-drill" ${balloonDisabled ? "disabled" : ""}>
          <div class="ca-wb-drill-top">
            <span class="ca-wb-drill-name">Pre-training Balloon Bar</span>
            <span class="ca-wb-drill-cost">${balloonBarDrill?.cost ?? 2} pts</span>
          </div>
          <div class="ca-wb-drill-desc">+1 permanent chem to 1 player</div>
        </button>
        <button type="button" id="btnWbOpenTieAcq" class="ca-wb-drill" ${tieDisabled ? "disabled" : ""}>
          <div class="ca-wb-drill-top">
            <span class="ca-wb-drill-name">Tie Acquisition</span>
            <span class="ca-wb-drill-cost">${tieNoEligible ? "None" : `${tieAcqDrill?.cost ?? 2} pts`}</span>
          </div>
          <div class="ca-wb-drill-desc">Upgrade 1 player to Prime card</div>
        </button>
      </div>
      <div class="ca-wb-footer">
        <button type="button" id="btnCampALeaveShop" class="ca-wb-action-btn">Done</button>
      </div>
    `;
  }

  return `
    <div class="bm-stage-wrap">
      <div class="bm-phone ca-phone-whiteboard" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
        <div class="ca-wb-surface">
          <div class="ca-wb-header">
            <span class="ca-wb-title">Training</span>
            <span class="ca-wb-pts">BUCS Pts: ${run.bucsPoints}</span>
          </div>
          ${bodyContent}
        </div>
      </div>
    </div>
  `;
}

export function renderCampaignATab(container, ctx) {
  preloadCampaignBackgrounds();
  const cs = ctx.campaignState;
  if (!cs.devSettingsA) cs.devSettingsA = getDefaultDevSettingsA();
  loadNotepadDefaults(ctx);
  const { cardsById, statMeta, chemistryData, setup } = ctx;
  const run = cs.runA;
  const styled = getStyledCardsEnabled();

  const setupHtml = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;">Campaign A: Monthly Calendar Campaign (6-Game Bo7 Roguelike)</h3>
          <div class="muted">Cross-era real match-day ladder · 1-of-2 Draft (7+1 sub) · Poolside Training · Match 6 Wednesday Social</div>
        </div>
        <div class="row">
          <label>Pool:
            <select id="campAPool">
              <option value="Mixed" ${cs.poolA === "Mixed" ? "selected" : ""}>Mixed</option>
              <option value="Open" ${cs.poolA === "Open" ? "selected" : ""}>Men's (Open)</option>
              <option value="Female" ${cs.poolA === "Female" ? "selected" : ""}>Women's (Female)</option>
            </select>
          </label>
          <label>Seed: <input id="campASeed" type="text" value="${esc(cs.seedA)}" style="width:80px;" /></label>
          <button id="btnCampAStart" class="primary">${run ? "New Monthly Run" : "Start Monthly Run"}</button>
        </div>
      </div>
      ${renderCampaignADevSettingsHtml(cs)}
    </div>
  `;

  if (!run) {
    const launcherHtml = styled
      ? renderRetroLauncherPhone(getMobileViewportPreset())
      : `<div class="panel muted">Configure optional <strong>Pre-Launch Dev Balance Settings</strong> above and click <strong>Start Monthly Run</strong>.</div>`;
    container.innerHTML = setupHtml + launcherHtml;
    document.getElementById("campAPool")?.addEventListener("change", (e) => { cs.poolA = e.target.value; });
    document.getElementById("campASeed")?.addEventListener("change", (e) => { cs.seedA = e.target.value; });
    bindCampaignADevSettingsEvents(cs, ctx);
    const launchRun = () => {
      clearMobileScopeState("campaign-a");
      cs.seedA = String(Math.floor(Math.random() * 1e9));
      cs.trainingCalendarGateA = false;
      cs.postWinSpinAnimatingA = false;
      cs.postWinSwapSelectedIdA = null;
      cs.shopPickModeA = null;
      cs.socialDismissedMatchA = false;
      cs.preMatchBlackboardA = false;
      cs.runA = createCampaignARun({
        pool: cs.poolA,
        cardsData: ctx.cardsData,
        chemistryData,
        seed: cs.seedA,
        config: buildCampaignAConfigFromDev(ctx),
      });
      ctx.onRender();
    };
    document.getElementById("btnCampAStart")?.addEventListener("click", launchRun);
    document.getElementById("btnCampALaunchRetro")?.addEventListener("click", () => {
      triggerHaptic(8);
      launchRun();
    });
    return;
  }

  const livesBadge =
    (run.maxLives || 1) > 1
      ? `<span class="badge ${run.livesRemaining === 1 ? "badge-warn" : "badge-ok"}">Lives: <strong>${run.livesRemaining}/${run.maxLives}</strong></span>`
      : "";
  const cfgTags = [];
  if (run.draftState?.offerSize && run.draftState.offerSize !== 3) cfgTags.push(`1-of-${run.draftState.offerSize}`);
  if (run.config.campaign.campaignABenchSize !== 3) cfgTags.push(`${run.config.campaign.campaignABenchSize} subs`);
  if (run.firstTeamWeight !== null && run.firstTeamWeight !== undefined) {
    cfgTags.push(`${Math.round(run.firstTeamWeight * 100)}% 1s`);
  }
  if (run.draftState?.guaranteeGk) cfgTags.push("GK Guaranteed");
  if (run.draftTierFilter && run.draftTierFilter !== "all") cfgTags.push(run.draftTierFilter);

  const statusBarHtml = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div class="row">
          <span class="badge ${run.status === "won" ? "badge-ok" : run.status === "lost" ? "badge-err" : ""}">Status: <strong>${esc(run.status.toUpperCase())}</strong> (${esc(run.phase)})</span>
          <span class="badge">Wins: <strong>${run.wins} / 6</strong></span>
          ${livesBadge}
          <span class="badge badge-cap">Run BUCS Points: <strong>${run.bucsPoints}</strong></span>
          <span class="badge">Run Packs: <strong>${run.rewardsEarned.packs}</strong></span>
          <span class="badge">Day ${run.currentDay}/28</span>
          ${cfgTags.map((t) => `<span class="badge">${esc(t)}</span>`).join("")}
        </div>
        <div class="row">
          ${run.starterIds.length > 0 ? `<button id="btnCampAToggleSquad">${cs.inspectSquadA ? "Hide" : "Inspect"} Squad</button>` : ""}
          ${run.status === "active" ? `<button id="btnCampASkipMatch">Dev: Skip / Auto-Win Next Match</button>` : ""}
        </div>
      </div>
      <div style="margin-top:8px;">${renderCampaignACalendarHtml(run)}</div>
      ${renderCrossEraLadderDetails(run)}
    </div>
  `;

  const lifeRetryNotice =
    run.status === "active" &&
    run.phase === "pre_match" &&
    run.lastMatchSummary &&
    !run.lastMatchSummary.won &&
    (run.maxLives || 1) > 1
      ? `<div class="alert"><strong>Life Used!</strong> Lost Match ${run.lastMatchSummary.matchNumber} (${run.lastMatchSummary.score.A}–${run.lastMatchSummary.score.B}). <strong>${run.livesRemaining}</strong> life remaining — adjust your bench and retry!</div>`
      : "";

  const squadDrawerHtml = cs.inspectSquadA && run.starterIds.length > 0 ? renderCampaignASquadDrawer(run, ctx) : "";
  let bodyHtml = "";

  const showMatchA =
    run.phase === "in_match" ||
    (campaignBattleViewMode === "mobile" && Boolean(run.activeMatch) && hasPendingMobileResult("campaign-a", run.activeMatch));

  if (run.phase === "draft") {
    const d = run.draftState;
    const isBenchDraft = run.draftStage === "bench";
    if (styled) {
      const prePicked = isBenchDraft
        ? (run.starterIds || []).map((id) => cardsById.get(id)).filter(Boolean)
        : [];
      bodyHtml = renderPubDraftPhoneHtml({
        draft: d,
        prePickedCards: prePicked,
        cardsById,
        statMeta,
        chemistryData,
        config: run.config,
        revealOwnStats: setup.revealOwnStats,
        viewportPreset: getMobileViewportPreset(),
        pickAttr: "data-card-id",
        pickBtnClass: "campA-draft-pick",
      });
    } else {
      const pickedCards = d.pickedIds.map((id) => cardsById.get(id)).filter(Boolean);
      const offerCards = d.currentOffer.map((id) => cardsById.get(id)).filter(Boolean);
      const offerCount = d.offerSize || 2;
      const isGkPick = !isBenchDraft && d.pickedIds.length === 0;
      const draftHeading = isBenchDraft
        ? `Draft Day (Day 1) — Bench Sub Pick ${d.pickedIds.length + 1} of ${d.deckSize} (1-of-${offerCount}, Outfield)`
        : isGkPick
          ? `Draft Day (Day 1) — Pick 1 of 7: Goalkeeper (1-of-2 GK · Locked Slot)`
          : `Draft Day (Day 1) — Outfield Pick ${d.pickedIds.length + 1} of 7 (1-of-${offerCount}, Pure GKs Excluded)`;
      const offersHtml = `
        <div class="grid-3" style="margin-top:10px;">
          ${offerCards
            .map((raw) => {
              const card = sanitizeCard(raw, { revealStats: setup.revealOwnStats });
              const ov = getCardChemistryOverview(raw, [...pickedCards, raw], statMeta, chemistryData, run.config);
              return `
                <div class="panel">
                  <div><strong>${esc(card.name)}</strong></div>
                  <div style="margin:4px 0;">${roleBadgesHtml(card)}</div>
                  <div class="muted" style="margin:4px 0;">With starters: ${formatChemSummary(ov)}</div>
                  ${renderStatsGrid(card, statMeta)}
                  <div style="margin-top:8px;"><button class="primary campA-draft-pick" data-card-id="${esc(card.id)}">Draft Starter</button></div>
                </div>
              `;
            })
            .join("")}
        </div>
      `;
      const pickedHtml = `<ol>${pickedCards.map((c, idx) => `<li><strong>${esc(c.name)}</strong> ${idx === 0 ? '<span class="badge badge-gk">GK Locked</span> ' : ""}${roleBadgesHtml(c)}</li>`).join("") || '<li class="muted">None drafted yet.</li>'}</ol>`;
      bodyHtml = `
        <div class="panel">
          <div class="row" style="justify-content:space-between;">
            <h3>${draftHeading}</h3>
          </div>
          ${offersHtml}
          <h4 style="margin-top:10px;">Drafted Starters (${pickedCards.length}/7)</h4>
          ${pickedHtml}
        </div>
      `;
    }
  } else if (run.phase === "pre_match" && cs.preMatchBlackboardA) {
    bodyHtml = renderRetroMatchBlackboardPhone(run, getMobileViewportPreset());
  } else if (run.phase === "pre_match" && styled) {
    bodyHtml = renderRetroCalendarPhone(run, getMobileViewportPreset(), "play");
  } else if (run.phase === "pre_match") {
    const sc = getCampaignAScoutingForecast(run, ctx.cardsData, chemistryData);
    const starters = run.starterIds.map((id) => cardsById.get(id)).filter(Boolean);
    const gkId = run.gkCardId || run.starterIds[0];
    const gkStarter = cardsById.get(gkId) || starters[0];
    const swappableStarters = starters.filter((c) => c.id !== gkId);
    const bench = run.benchIds.map((id) => cardsById.get(id)).filter(Boolean);
    const tacCount = run.config.campaign.campaignAMaxTacticalSubs ?? 1;

    bodyHtml = `
      ${lifeRetryNotice}
      ${renderForecastComparisonHtml(`Match ${sc.fixture.matchNumber} of 6 — Pre-Match Scouting Forecast`, sc.fixture, sc.comparison)}
      <div class="panel">
        <div class="row" style="justify-content:space-between;">
          <div>
            <h4 style="margin:0;">Pre-Match Lineup (${starters.length} Starters / ${bench.length} Subs)</h4>
            <div class="muted">
              ${gkStarter ? `<strong>GK (${esc(gkStarter.name)})</strong> is locked and cannot be subbed out. ` : ""}
              ${bench.length > 0 ? `Swap any of the 6 outfield starters with a bench sub, plus ${tacCount} mid-match tactical sub${tacCount === 1 ? "" : "s"}.` : "No bench subs configured for this run."}
            </div>
          </div>
          <button id="btnCampAPlayMatch" class="primary">Kick Off Match ${sc.fixture.matchNumber} (Best of 7)</button>
        </div>
        ${bench.length > 0 && swappableStarters.length > 0 ? `
          <div class="row" style="margin-top:10px;">
            <label>Outfield Starter out:
              <select id="campASwapStarter">
                ${swappableStarters.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
              </select>
            </label>
            <label>Bench in:
              <select id="campASwapBench">
                ${bench.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
              </select>
            </label>
            <button id="btnCampASwap">Swap Starter &amp; Sub</button>
          </div>
        ` : ""}
      </div>
    `;
  } else if (showMatchA) {
    if (campaignBattleViewMode === "mobile") {
      bodyHtml = `${renderCampaignViewToggleBar("campA", setup)}<div id="campAMobileMount"></div>`;
    } else {
      const view = getPublicMatchView(run.activeMatch, "A", ctx.cardsData, chemistryData, {
        revealOwnStats: setup.revealOwnStats,
        revealOpponent: setup.peekAiHand,
      });
      let tacPanel = "";
      if (view.canTacticalSub) {
        const lockedIds = new Set(view.lockedHandCardIdsA || []);
        const subOutChoices = view.ownHand.filter((c) => !lockedIds.has(c.id));
        tacPanel = `
          <div class="panel" style="border-color:var(--accent);">
            <h4>Mid-Match Tactical Sub Available (${view.tacticalSubsRemainingA} of ${view.maxTacticalSubsA} remaining · Question Revealed · GK Locked)</h4>
            <div class="row">
              <label>Outfield Hand Out:
                <select id="campATacOut">
                  ${subOutChoices.map((c) => `<option value="${esc(c.id)}" ${cs.tacticalSubOutId === c.id ? "selected" : ""}>${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
                </select>
              </label>
              <label>Bench In:
                <select id="campATacIn">
                  ${view.benchA.map((c) => `<option value="${esc(c.id)}" ${cs.tacticalSubInId === c.id ? "selected" : ""}>${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
                </select>
              </label>
              <button id="btnCampATacSub">Use Tactical Sub</button>
            </div>
          </div>
        `;
      } else if (view.maxTacticalSubsA > 0) {
        tacPanel = `<div class="panel muted">Mid-match tactical subs used: ${view.tacticalSubsUsedA} / ${view.maxTacticalSubsA} (usable only after the round's stat question is revealed and before locking your card).</div>`;
      }
      bodyHtml = renderCampaignViewToggleBar("campA", setup) + renderMatchShell(view, ctx, { idPrefix: "campA", tacticalSubPanelHtml: tacPanel });
    }
  } else if (run.phase === "post_match" && styled) {
    bodyHtml = renderRetroPostWinSpinPhone(run, ctx);
  } else if (run.phase === "post_match") {
    const ms = run.lastMatchSummary;
    const nextNode = run.calendar.nodes[run.nodeIndex + 1];
    const spin = run.pendingPostWinSpin;
    const spinPendingChoice = spin?.status === "spun";

    let spinPanelHtml = "";
    if (spin?.status === "ready") {
      spinPanelHtml = `
        <div class="panel" style="border-color:var(--accent);">
          <div class="row" style="justify-content:space-between;">
            <div>
              <h4 style="margin:0;">Post-Win Roster Spin (Campaign A Reward)</h4>
              <div class="muted">
                Spin <strong>1</strong> random eligible player from <strong>${esc(spin.opponentName)}</strong>'s full
                <strong>${spin.rosterSize}</strong>-player match sheet (${spin.eligibleCardIds.length} new eligible, duplicates excluded).
              </div>
            </div>
            <button id="btnCampAPostWinSpin" class="primary">Spin Beaten Roster</button>
          </div>
        </div>
      `;
    } else if (spin?.status === "spun" && spin.spunCardId) {
      const rawSpun = cardsById.get(spin.spunCardId);
      const spunCard = sanitizeCard(rawSpun, { revealStats: setup.revealOwnStats });
      const squadCards = [...run.starterIds, ...run.benchIds].map((id) => cardsById.get(id)).filter(Boolean);
      const ov = getCardChemistryOverview(rawSpun, [...squadCards, rawSpun], statMeta, chemistryData, run.config);
      const gkId = run.gkCardId || run.starterIds[0];
      const replaceableIds = spin.spunIsPureGk
        ? [gkId].filter(Boolean)
        : spin.spunIsGk
          ? [...run.starterIds, ...run.benchIds]
          : [...run.starterIds.filter((id) => id !== gkId), ...run.benchIds];
      const replaceableCards = replaceableIds.map((id) => cardsById.get(id)).filter(Boolean);

      let cardPreviewHtml = "";
      if (getStyledCardsEnabled()) {
        const chemTier = ov?.tier || 0;
        const chemPct = Math.round((ov?.pct || 0) * 100);
        const chemShort = chemTier > 0 ? `Chem ${chemTier}/3 (+${chemPct}%)` : "Chem 0/3";
        cardPreviewHtml = `
          <div style="display:flex;flex-wrap:wrap;gap:14px;align-items:flex-start;margin-top:8px;">
            <div>
              ${renderCardHtml(spunCard, getCardDesignOpts(spunCard), {
                compact: false,
                hideStats: !setup.revealOwnStats,
                footerHtml: `<span class="cl-battle-chem">${esc(chemShort)}</span>`,
                cardClass: "dt-draft-card",
                wrapClass: "dt-draft-card-wrap",
              })}
            </div>
            <div style="flex:1 1 240px;">
              <div><strong>${esc(spunCard.name)}</strong> ${roleBadgesHtml(spunCard)}</div>
              <div class="muted" style="margin-top:4px;">With squad: ${formatChemSummary(ov)}</div>
              ${setup.revealOwnStats ? renderStatsGrid(spunCard, statMeta) : `<div class="muted" style="margin-top:4px;">Stats hidden (enable Dev: Reveal Own Stats to inspect).</div>`}
            </div>
          </div>
        `;
      } else {
        cardPreviewHtml = `
          <div class="panel" style="margin-top:8px;">
            <div><strong>${esc(spunCard.name)}</strong> ${roleBadgesHtml(spunCard)}</div>
            <div class="muted" style="margin:4px 0;">With squad: ${formatChemSummary(ov)}</div>
            ${renderStatsGrid(spunCard, statMeta)}
          </div>
        `;
      }

      const originBadge = spin.spunFromOpponentHand
        ? `<span class="badge">In Opponent's Hand</span>`
        : `<span class="badge badge-ok">Off Opponent's Match Sheet</span>`;
      const gkHint = spin.spunIsPureGk
        ? `<span class="badge badge-gk">Pure GK — Can only replace GK slot (#1)</span>`
        : spin.spunIsGk
          ? `<span class="badge badge-gk">Hybrid GK — Can replace GK or any Outfield/Bench slot</span>`
          : `<span class="badge">Outfield — GK slot (#1) stays locked</span>`;

      spinPanelHtml = `
        <div class="alert">
          <div class="row" style="justify-content:space-between;">
            <h4 style="margin:0;">Roster Spin Result: ${esc(spunCard.name)}</h4>
            <div class="row">${originBadge}${gkHint}</div>
          </div>
          ${cardPreviewHtml}
          <div class="row" style="margin-top:10px;">
            <label>Swap into squad (replaces):
              <select id="campAPostWinReplace">
                ${replaceableCards
                  .map((c) => {
                    const slotLbl = c.id === gkId ? "GK · Locked" : run.starterIds.includes(c.id) ? "Starter" : "Sub";
                    return `<option value="${esc(c.id)}">${esc(c.name)} (${slotLbl} · ${esc(c.tier)})</option>`;
                  })
                  .join("")}
              </select>
            </label>
            <button id="btnCampAPostWinSwap" class="primary" ${replaceableCards.length === 0 ? "disabled" : ""}>Swap Into Squad</button>
            <button id="btnCampAPostWinSkip">Skip / Keep Squad</button>
          </div>
        </div>
      `;
    } else if (spin?.status === "resolved" && run.lastPostWinSpinOutcome) {
      const out = run.lastPostWinSpinOutcome;
      const spunName = cardsById.get(out.spunCardId)?.name || out.spunCardId;
      const repName = out.replacedCardId ? cardsById.get(out.replacedCardId)?.name || out.replacedCardId : "";
      spinPanelHtml = `
        <div class="panel">
          <strong>Post-Win Roster Spin:</strong> ${
            out.decision === "swap"
              ? `Swapped in <strong>${esc(spunName)}</strong> for <strong>${esc(repName)}</strong> (${esc(out.slotType === "bench" ? "Bench" : out.slotType === "gk" ? "GK" : "Starter")}).`
              : `Skipped <strong>${esc(spunName)}</strong> and kept your current squad.`
          }
        </div>
      `;
    } else if (spin?.status === "empty") {
      spinPanelHtml = `
        <div class="panel muted">
          <strong>Post-Win Roster Spin:</strong> All players on ${esc(spin.opponentName)}'s match sheet are already in your squad — spin skipped automatically.
        </div>
      `;
    }

    bodyHtml = `
      <div class="panel">
        <h3>Match ${ms.matchNumber} Won! (${ms.score.A}–${ms.score.B} vs ${esc(ms.opponentName)})</h3>
        <div class="row" style="margin:6px 0;">
          <span class="badge badge-ok">+${run.config.campaign.bucsPointsPerWin} BUCS Points (Run Total: ${run.bucsPoints})</span>
          <span class="badge badge-ok">+1 Campaign Pack added to Inventory</span>
        </div>
        <button id="btnCampANextNode" class="primary" ${spinPendingChoice ? "disabled" : ""}>Continue to ${esc(nextNode?.label || "Next Day")}</button>
        ${spinPendingChoice ? `<span class="muted" style="margin-left:8px;">Swap or skip your spun player before continuing.</span>` : ""}
      </div>
      ${spinPanelHtml}
      ${renderForecastComparisonHtml(`Post-Match Squad Comparison`, run.ladder[run.matchIndex], ms.comparison)}
    `;
  } else if (run.phase === "training" && styled && cs.trainingCalendarGateA) {
    bodyHtml = renderRetroCalendarPhone(run, getMobileViewportPreset(), "train");
  } else if (run.phase === "training" && styled) {
    bodyHtml = renderRetroWhiteboardPhone(run, ctx);
  } else if (run.phase === "training") {
    const shop = getCampaignAShopState(run, ctx.cardsData);
    const allSquad = [...run.starterIds, ...run.benchIds].map((id) => cardsById.get(id)).filter(Boolean);
    const benchCards = run.benchIds.map((id) => cardsById.get(id)).filter(Boolean);

    let pendingHtml = "";
    if (shop.pendingShopAction) {
      const p = shop.pendingShopAction;
      if (p.type === "respin_choice") {
        const oldC = cardsById.get(p.targetCardId);
        const newC = sanitizeCard(cardsById.get(p.candidateCardId), { revealStats: setup.revealOwnStats });
        pendingHtml = `
          <div class="alert">
            <h4>Re-spin Choice: Keep ${esc(oldC.name)} or Swap for ${esc(newC.name)}?</h4>
            <div class="panel"><strong>${esc(newC.name)}</strong> ${roleBadgesHtml(newC)} ${renderStatsGrid(newC, statMeta)}</div>
            <div class="row" style="margin-top:8px;">
              <button id="btnShopRespinSwap" class="primary">Swap In ${esc(newC.name)}</button>
              <button id="btnShopRespinKeep">Keep ${esc(oldC.name)}</button>
            </div>
          </div>
        `;
      } else if (p.type === "rarity_placement") {
        const newC = sanitizeCard(cardsById.get(p.candidateCardId), { revealStats: setup.revealOwnStats });
        const gkId = run.gkCardId || run.starterIds[0];
        const replaceable = p.candidateIsGk
          ? allSquad
          : allSquad.filter((c) => c.id !== gkId);
        pendingHtml = `
          <div class="alert">
            <h4>${esc(p.rarity)} Trial Card Drawn: ${esc(newC.name)}</h4>
            <div class="panel"><strong>${esc(newC.name)}</strong> ${roleBadgesHtml(newC)} ${renderStatsGrid(newC, statMeta)}</div>
            <div class="row" style="margin-top:8px;">
              <label>Replace squad card:
                <select id="shopRarityReplace">
                  ${replaceable.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${c.id === gkId ? "GK · Locked" : run.starterIds.includes(c.id) ? "Starter" : "Sub"} · ${esc(c.tier)})</option>`).join("")}
                </select>
              </label>
              <button id="btnShopRarityPlace" class="primary">Add to Squad</button>
              <button id="btnShopRarityDiscard">Discard</button>
            </div>
          </div>
        `;
      } else if (p.type === "bench_upgrade_pick") {
        const oldC = cardsById.get(p.benchCardId);
        const offers = p.offerCardIds.map((id) => sanitizeCard(cardsById.get(id), { revealStats: setup.revealOwnStats }));
        pendingHtml = `
          <div class="alert">
            <h4>Bench Upgrade (1-of-3) replacing ${esc(oldC.name)}</h4>
            <div class="grid-3">
              ${offers
                .map(
                  (c) => `
                  <div class="panel">
                    <div><strong>${esc(c.name)}</strong></div>
                    <div style="margin:4px 0;">${roleBadgesHtml(c)}</div>
                    ${renderStatsGrid(c, statMeta)}
                    <button class="primary btn-shop-bench-pick" data-card-id="${esc(c.id)}" style="margin-top:8px;">Pick ${esc(c.name)}</button>
                  </div>`
                )
                .join("")}
            </div>
            <button id="btnShopBenchKeep" style="margin-top:8px;">Keep Original Sub (${esc(oldC.name)})</button>
          </div>
        `;
      }
    }

    const rDrill = shop.drills.find((d) => d.id === "buy_rarity");
    const balloonBarDrill = shop.drills.find((d) => d.id === "balloon_bar");
    const tieAcqDrill = shop.drills.find((d) => d.id === "tie_acquisition");
    const tieEligibleSet = new Set(tieAcqDrill?.eligibleCardIds || []);
    const costs = run.config.campaign.shopCosts;
    const locked = Boolean(shop.pendingShopAction);

    bodyHtml = `
      <div class="panel">
        <div class="row" style="justify-content:space-between;">
          <div>
            <h3 style="margin:0;">Training Shop (Day ${run.currentDay}) — BUCS Points: ${run.bucsPoints}</h3>
            <div class="muted">Active + legacy drills shown. Buy as many as you can afford!</div>
          </div>
          <button id="btnCampALeaveShop" class="primary" ${locked ? "disabled" : ""}>Finish Training → Next Match</button>
        </div>
        ${pendingHtml}
        <div class="grid-2" style="margin-top:10px;">
          <div class="panel">
            <h4>1. Give it a go — Re-spin Player (${costs.respinPlayer} BUCS Pts)</h4>
            <div class="row">
              <select id="shopRespinTarget">
                ${allSquad.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${run.starterIds.includes(c.id) ? "Starter" : "Sub"} · ${esc(c.tier)})</option>`).join("")}
              </select>
              <button id="btnShopRespin" ${locked || run.bucsPoints < costs.respinPlayer ? "disabled" : ""}>Re-spin (${costs.respinPlayer} Pts)</button>
            </div>
          </div>

          <div class="panel">
            <h4>2. Pre-training Balloon Bar — +1 Chem (${balloonBarDrill?.cost ?? 2} BUCS Pts)</h4>
            <div class="row">
              <select id="shopBalloonTarget">
                ${allSquad.map((c) => {
                  const bb = Math.max(0, Number(run.runPlayerChemBonus?.[c.playerId] || 0));
                  return `<option value="${esc(c.id)}">${esc(c.name)} (${run.starterIds.includes(c.id) ? "Starter" : "Sub"}${bb > 0 ? ` · +${bb}` : ""})</option>`;
                }).join("")}
              </select>
              <button id="btnShopBalloon" ${locked || !balloonBarDrill?.affordable ? "disabled" : ""}>Give +1 Chem (${balloonBarDrill?.cost ?? 2} Pts)</button>
            </div>
          </div>

          <div class="panel">
            <h4>3. Tie Acquisition — Upgrade to Prime (${tieAcqDrill?.cost ?? 2} BUCS Pts)</h4>
            <div class="row">
              <select id="shopTieTarget">
                ${allSquad.map((c) => {
                  const ok = tieEligibleSet.has(c.id);
                  const note = c.tier === "Prime" ? "Already Prime" : ok ? `${c.tier} → Prime` : "No Prime card";
                  const showTierParen = c.tier && c.tier !== "Career" && c.tier !== "Prime";
                  const displayName = showTierParen ? `${c.name} (${c.tier})` : c.name;
                  return `<option value="${esc(c.id)}" ${ok ? "" : "disabled"}>${esc(displayName)} (${note})</option>`;
                }).join("")}
              </select>
              <button id="btnShopTie" ${locked || !tieAcqDrill?.affordable ? "disabled" : ""}>Upgrade (${tieAcqDrill?.cost ?? 2} Pts)</button>
            </div>
          </div>

          <div class="panel">
            <h4>4. Trial Specific Rarity</h4>
            <div class="row">
              ${rDrill.rarities
                .map(
                  (r) => `<button class="btn-shop-rarity" data-rarity="${esc(r.rarity)}" ${locked || !r.affordable ? "disabled" : ""} title="${r.eligibleCount} eligible in pool">${esc(r.rarity)} (${r.cost} Pts · ${r.eligibleCount})</button>`
                )
                .join("")}
            </div>
          </div>

          <div class="panel">
            <h4>5. Chemistry Drill — +2 Run Adjacency Link (${costs.chemistryDrill} BUCS Pts)</h4>
            <div class="row">
              <select id="shopDrillA">
                ${allSquad.map((c) => `<option value="${esc(c.playerId)}" ${cs.shopDrillPlayerA === c.playerId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
              </select>
              <select id="shopDrillB">
                ${allSquad.map((c, idx) => `<option value="${esc(c.playerId)}" ${(cs.shopDrillPlayerB ? cs.shopDrillPlayerB === c.playerId : idx === 1) ? "selected" : ""}>${esc(c.name)}</option>`).join("")}
              </select>
              <button id="btnShopDrill" ${locked || run.bucsPoints < costs.chemistryDrill ? "disabled" : ""}>Run Drill (${costs.chemistryDrill} Pts)</button>
            </div>
          </div>

          <div class="panel">
            <h4>6. Bench Upgrade — 1-of-3 Sub Re-roll (${costs.benchUpgrade} BUCS Pts)</h4>
            ${benchCards.length > 0 ? `
              <div class="row">
                <select id="shopBenchTarget">
                  ${benchCards.map((c) => `<option value="${esc(c.id)}">${esc(c.name)} (${esc(c.tier)})</option>`).join("")}
                </select>
                <button id="btnShopBench" ${locked || run.bucsPoints < costs.benchUpgrade ? "disabled" : ""}>Upgrade Sub (${costs.benchUpgrade} Pts)</button>
              </div>
            ` : `<div class="muted">No bench subs in this run.</div>`}
          </div>
        </div>
      </div>
    `;
  } else if (run.phase === "social") {
    const skipCost = run.config.campaign.socialSkipCost;
    bodyHtml = `
      <div class="panel">
        <h3>Wednesday Social (Day ${run.currentDay} — Before Match 6 Final)</h3>
        <p>Pay <strong>${skipCost} BUCS Points</strong> (you have <strong>${run.bucsPoints}</strong>) to skip the Social and protect your squad, or attend — attending removes <strong>1 random squad player and auto-respins them</strong> into a replacement.</p>
        <div class="row">
          <button id="btnCampASocialSkip" class="primary" ${run.bucsPoints < skipCost ? "disabled" : ""}>Pay ${skipCost} BUCS Pts to Skip</button>
          <button id="btnCampASocialAttend">Attend Wednesday Social (Lose + Re-spin 1 Random Player)</button>
        </div>
      </div>
    `;
  } else if (run.phase === "finished") {
    if (ctx.fullscreenPlay && !showMatchA) {
      window.location.href = "../../index.html";
      return;
    }
    const ms = run.lastMatchSummary;
    const excl = run.rewardsEarned.exclusiveCards[0];
    if (styled) {
      const [vw, vh] = String(getMobileViewportPreset() || "390x780").split("x");
      const title = run.status === "won" ? "CAMPAIGN COMPLETE!" : "KNOCKED OUT";
      const sub = ms ? `Final Score: ${ms.score.A} - ${ms.score.B}` : "";
      bodyHtml = `
        <div class="bm-stage-wrap">
          <div class="bm-phone bm-phone-styled" style="--bm-w:${esc(vw)}px;--bm-h:${esc(vh)}px;">
            <div class="ca-launcher-arena">
              <div class="ca-spin-title">${esc(title)}${sub ? `<br/>${esc(sub)}` : ""}</div>
              <button type="button" id="btnCampAReturnMenu" class="ca-retro-btn">Return to Menu</button>
            </div>
          </div>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="panel">
          <h3>${run.status === "won" ? "MONTHLY CAMPAIGN COMPLETE! (6 / 6 Wins)" : `SUDDEN-DEATH ELIMINATION (Match ${ms?.matchNumber || run.wins + 1})`}</h3>
          ${ms ? `<div>Last Result: You ${ms.score.A} – ${ms.score.B} ${esc(ms.opponentName)}</div>` : ""}
          <div style="margin-top:8px;">
            <span class="badge">Packs Earned This Run: ${run.rewardsEarned.packs}</span>
            <span class="badge">Remaining BUCS Points Cleared: 0</span>
            ${excl ? `<span class="badge badge-cap">Exclusive Card Unlocked: ${esc(excl.name)} (${esc(excl.tier)})</span>` : ""}
          </div>
          <div style="margin-top:10px;">
            <button type="button" id="btnCampAReturnMenu" class="primary">Return to Menu</button>
          </div>
        </div>
      `;
    }
  }

  const socialNotice =
    run.lastSocialOutcome && run.phase === "pre_match"
      ? `<div class="alert"><strong>Wednesday Social Result:</strong> ${
          run.lastSocialOutcome.decision === "skip"
            ? `Skipped for ${run.lastSocialOutcome.costPaid} BUCS Points.`
            : `Attended — lost <strong>${esc(cardsById.get(run.lastSocialOutcome.lostCardId)?.name)}</strong>, auto-respun into <strong>${esc(cardsById.get(run.lastSocialOutcome.replacementCardId)?.name)}</strong>.`
        }</div>`
      : "";

  const isRetroCalendarView =
    (run.phase === "pre_match" && cs.preMatchBlackboardA) ||
    (styled && (run.phase === "pre_match" || (run.phase === "training" && cs.trainingCalendarGateA)));
  container.innerHTML = setupHtml + (isRetroCalendarView ? "" : statusBarHtml + squadDrawerHtml) + (styled ? "" : socialNotice) + bodyHtml;

  if (showMatchA) {
    bindCampaignViewToggleBar("campA", ctx);
    if (campaignBattleViewMode === "mobile") {
      mountEmbeddedMobileBattle(document.getElementById("campAMobileMount"), {
        scopeKey: "campaign-a",
        match: run.activeMatch,
        cardsData: ctx.cardsData,
        cardsById: ctx.cardsById,
        chemistryData,
        statMeta,
        revealOwnStats: setup.revealOwnStats,
        viewportPreset: getMobileViewportPreset(),
        socialOutcome: run.matchIndex === 5 && !cs.socialDismissedMatchA ? run.lastSocialOutcome : null,
        onDismissSocial: () => {
          cs.socialDismissedMatchA = true;
        },
        onSetDeckOrder: (orderedCardIds) => {
          cs.runA = setCampaignADeckOrder(cs.runA, orderedCardIds);
        },
        onLockDeckOrder: () => {
          cs.runA = lockCampaignADeckOrder(cs.runA, ctx.cardsData, chemistryData);
        },
        onChoosePowerUp: (powerUpId) => {
          cs.runA = chooseCampaignAPowerUp(cs.runA, powerUpId, ctx.cardsData, chemistryData);
        },
        onArrangeBenchSwap: (outId, inId) => {
          cs.runA = swapCampaignAArrangeBench(cs.runA, outId, inId, ctx.cardsData);
        },
        onChooseCategory: (statKey) => {
          cs.runA = chooseCampaignACategory(cs.runA, statKey, ctx.cardsData, chemistryData);
        },
        onPlayCard: (cardId) => {
          const prevWins = cs.runA.wins;
          cs.runA = playCampaignACard(cs.runA, cardId, ctx.cardsData, chemistryData);
          if (cs.runA.wins > prevWins && cs.runA.lastRewardDelta) {
            ctx.applyRewardDelta(`Campaign A Match ${cs.runA.wins}`, cs.runA.lastRewardDelta);
          }
          return cs.runA.activeMatch;
        },
        onTacticalSub: (outId, inId) => {
          cs.runA = useCampaignATacticalSub(cs.runA, outId, inId, ctx.cardsData);
        },
        onActivatePowerUp: (powerUpId, payload) => {
          cs.runA = useCampaignAPowerUp(cs.runA, powerUpId, payload, ctx.cardsData, chemistryData);
        },
        onResolveTimeout: (statKey) => {
          cs.runA = resolveCampaignATimeout(cs.runA, statKey);
        },
        onResolveOneFivePick: (chosenCardId) => {
          cs.runA = resolveCampaignAOneFivePick(cs.runA, chosenCardId, ctx.cardsData);
        },
        onRender: ctx.onRender,
      });
    }
  }

  // Bind events
  document.getElementById("campAPool")?.addEventListener("change", (e) => { cs.poolA = e.target.value; });
  document.getElementById("campASeed")?.addEventListener("change", (e) => { cs.seedA = e.target.value; });
  bindCampaignADevSettingsEvents(cs, ctx);
  document.getElementById("btnCampAStart")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-a");
    cs.seedA = String(Math.floor(Math.random() * 1e9));
    cs.trainingCalendarGateA = false;
    cs.postWinSpinAnimatingA = false;
    cs.postWinSwapSelectedIdA = null;
    cs.shopPickModeA = null;
    cs.socialDismissedMatchA = false;
    cs.preMatchBlackboardA = false;
    cs.runA = createCampaignARun({
      pool: cs.poolA,
      cardsData: ctx.cardsData,
      chemistryData,
      seed: cs.seedA,
      config: buildCampaignAConfigFromDev(ctx),
    });
    ctx.onRender();
  });
  document.getElementById("btnCampAReturnMenu")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-a");
    cs.preMatchBlackboardA = false;
    if (ctx.fullscreenPlay) {
      window.location.href = "../../index.html";
      return;
    }
    cs.runA = null;
    ctx.onRender();
  });
  document.getElementById("btnCampACalTrain")?.addEventListener("click", () => {
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.trainingCalendarGateA = false;
    cs.shopPickModeA = null;
    ctx.onRender();
  });
  document.getElementById("btnCampAToggleSquad")?.addEventListener("click", () => {
    cs.inspectSquadA = !cs.inspectSquadA;
    ctx.onRender();
  });
  document.getElementById("btnCampASkipMatch")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-a");
    cs.preMatchBlackboardA = false;
    const prevWins = cs.runA.wins;
    cs.runA = devAutoWinCampaignAMatch(cs.runA, ctx.cardsData, chemistryData);
    if (cs.runA.wins > prevWins && cs.runA.lastRewardDelta) {
      ctx.applyRewardDelta(`Campaign A Match ${cs.runA.wins}`, cs.runA.lastRewardDelta);
    }
    ctx.onRender();
  });

  container.querySelectorAll(".campA-draft-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(8);
      cs.runA = pickCampaignADraftCard(cs.runA, btn.dataset.cardId, ctx.cardsData);
      ctx.onRender();
    });
  });
  document.getElementById("btnCampAAutoDraft")?.addEventListener("click", () => {
    cs.runA = autoDraftCampaignA(cs.runA, ctx.cardsData);
    ctx.onRender();
  });

  document.getElementById("btnCampASwap")?.addEventListener("click", () => {
    const sId = document.getElementById("campASwapStarter")?.value;
    const bId = document.getElementById("campASwapBench")?.value;
    if (sId && bId) {
      cs.runA = swapCampaignAStarterAndBench(cs.runA, sId, bId);
      ctx.onRender();
    }
  });
  document.getElementById("btnCampAPlayMatch")?.addEventListener("click", () => {
    triggerHaptic(8);
    cs.preMatchBlackboardA = true;
    ctx.onRender();
  });
  document.getElementById("btnCampABlackboardContinue")?.addEventListener("click", () => {
    triggerHaptic(8);
    cs.preMatchBlackboardA = false;
    clearMobileScopeState("campaign-a");
    markMobilePhaseTransition(250);
    cs.socialDismissedMatchA = false;
    cs.runA = startCampaignAMatch(cs.runA, ctx.cardsData, chemistryData);
    const lockedId = setup.lockedPowerUpA || getLockedPowerUpA();
    if (lockedId && cs.runA?.activeMatch) {
      cs.runA = { ...cs.runA, activeMatch: applyLockedPowerUp(cs.runA.activeMatch, lockedId) };
    }
    ctx.onRender();
  });

  document.getElementById("campATacOut")?.addEventListener("change", (e) => { cs.tacticalSubOutId = e.target.value; });
  document.getElementById("campATacIn")?.addEventListener("change", (e) => { cs.tacticalSubInId = e.target.value; });
  document.getElementById("btnCampATacSub")?.addEventListener("click", () => {
    const outId = document.getElementById("campATacOut")?.value;
    const inId = document.getElementById("campATacIn")?.value;
    if (outId && inId) {
      cs.runA = useCampaignATacticalSub(cs.runA, outId, inId, ctx.cardsData);
      ctx.onRender();
    }
  });

  if (showMatchA && campaignBattleViewMode !== "mobile") {
    bindTableArrangeEvents(container, "campA", cs.runA?.activeMatch, {
      onSetOrder: (orderedCardIds) => {
        cs.runA = setCampaignADeckOrder(cs.runA, orderedCardIds);
      },
      onLockOrder: () => {
        cs.runA = lockCampaignADeckOrder(cs.runA, ctx.cardsData, chemistryData);
      },
      onChoosePowerUp: (powerUpId) => {
        cs.runA = chooseCampaignAPowerUp(cs.runA, powerUpId, ctx.cardsData, chemistryData);
      },
      onRender: ctx.onRender,
    });
  }

  container.querySelectorAll(".campA-choose-cat").forEach((btn) => {
    btn.addEventListener("click", () => {
      cs.runA = chooseCampaignACategory(cs.runA, btn.dataset.stat, ctx.cardsData, chemistryData);
      ctx.onRender();
    });
  });
  container.querySelectorAll(".campA-play-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prevWins = cs.runA.wins;
      cs.runA = playCampaignACard(cs.runA, btn.dataset.cardId, ctx.cardsData, chemistryData);
      if (cs.runA.wins > prevWins && cs.runA.lastRewardDelta) {
        ctx.applyRewardDelta(`Campaign A Match ${cs.runA.wins}`, cs.runA.lastRewardDelta);
      }
      ctx.onRender();
    });
  });

  document.getElementById("btnCampAPostWinSpin")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    cs.runA = spinCampaignAPostWinRoster(cs.runA, ctx.cardsData);
    markMobilePhaseTransition(250);
    ctx.onRender();
  });
  document.getElementById("btnCampAPostWinSpinRetro")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded() || cs.postWinSpinAnimatingA) return;
    triggerHaptic(8);
    cs.postWinSpinAnimatingA = true;
    cs.postWinSwapSelectedIdA = null;
    ctx.onRender();
    setTimeout(() => {
      cs.postWinSpinAnimatingA = false;
      if (cs.runA?.phase === "post_match" && cs.runA?.pendingPostWinSpin?.status === "ready") {
        cs.runA = spinCampaignAPostWinRoster(cs.runA, ctx.cardsData);
        markMobilePhaseTransition(250);
      }
      ctx.onRender();
    }, 750);
  });
  document.getElementById("btnCampAPostWinSkipDirect")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    clearMobileScopeState("campaign-a");
    cs.postWinSwapSelectedIdA = null;
    cs.runA = advanceCampaignAFromPostMatch(cs.runA);
    if (cs.runA.phase === "training") cs.trainingCalendarGateA = true;
    markMobilePhaseTransition(250);
    ctx.onRender();
  });
  container.querySelectorAll("[data-spin-slot]").forEach((btn) => {
    btn.addEventListener("click", () => {
      triggerHaptic(8);
      const id = btn.dataset.spinSlot;
      cs.postWinSwapSelectedIdA = cs.postWinSwapSelectedIdA === id ? null : id;
      ctx.onRender();
    });
  });
  document.getElementById("btnCampAPostWinSwapRetro")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded() || !cs.postWinSwapSelectedIdA) return;
    triggerHaptic(8);
    clearMobileScopeState("campaign-a");
    cs.runA = resolveCampaignAPostWinSpin(cs.runA, { replaceCardId: cs.postWinSwapSelectedIdA });
    cs.postWinSwapSelectedIdA = null;
    cs.runA = advanceCampaignAFromPostMatch(cs.runA);
    if (cs.runA.phase === "training") cs.trainingCalendarGateA = true;
    markMobilePhaseTransition(250);
    ctx.onRender();
  });
  document.getElementById("btnCampAPostWinSkipRetro")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    clearMobileScopeState("campaign-a");
    cs.runA = resolveCampaignAPostWinSpin(cs.runA, { skip: true });
    cs.postWinSwapSelectedIdA = null;
    cs.runA = advanceCampaignAFromPostMatch(cs.runA);
    if (cs.runA.phase === "training") cs.trainingCalendarGateA = true;
    markMobilePhaseTransition(250);
    ctx.onRender();
  });
  document.getElementById("btnCampAPostWinSwap")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    const replaceCardId = document.getElementById("campAPostWinReplace")?.value;
    if (replaceCardId) {
      cs.runA = resolveCampaignAPostWinSpin(cs.runA, { replaceCardId });
      markMobilePhaseTransition(250);
      ctx.onRender();
    }
  });
  document.getElementById("btnCampAPostWinSkip")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    cs.runA = resolveCampaignAPostWinSpin(cs.runA, { skip: true });
    markMobilePhaseTransition(250);
    ctx.onRender();
  });

  document.getElementById("btnCampANextNode")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    clearMobileScopeState("campaign-a");
    cs.runA = advanceCampaignAFromPostMatch(cs.runA);
    if (cs.runA.phase === "training") cs.trainingCalendarGateA = true;
    markMobilePhaseTransition(250);
    ctx.onRender();
  });

  // Whiteboard Retro Shop handlers
  document.getElementById("btnWbOpenRespin")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.shopPickModeA = "respin";
    ctx.onRender();
  });
  document.getElementById("btnWbOpenBalloonBar")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.shopPickModeA = "balloon_bar";
    ctx.onRender();
  });
  document.getElementById("btnWbOpenTieAcq")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.shopPickModeA = "tie_acquisition";
    ctx.onRender();
  });
  document.getElementById("btnWbCancelPick")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.shopPickModeA = null;
    ctx.onRender();
  });
  container.querySelectorAll("[data-wb-respin-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isMobilePhaseGuarded()) return;
      triggerHaptic(8);
      markMobilePhaseTransition(300);
      cs.shopPickModeA = null;
      cs.runA = buyCampaignAShopRespin(cs.runA, btn.dataset.wbRespinId, ctx.cardsData);
      ctx.onRender();
    });
  });
  container.querySelectorAll("[data-wb-balloon-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isMobilePhaseGuarded()) return;
      triggerHaptic(8);
      markMobilePhaseTransition(300);
      cs.shopPickModeA = null;
      cs.runA = buyCampaignAShopBalloonBar(cs.runA, btn.dataset.wbBalloonId, ctx.cardsData);
      ctx.onRender();
    });
  });
  container.querySelectorAll("[data-wb-tie-id]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (isMobilePhaseGuarded() || btn.disabled) return;
      triggerHaptic(8);
      markMobilePhaseTransition(300);
      cs.shopPickModeA = null;
      cs.runA = buyCampaignAShopTieAcquisition(cs.runA, btn.dataset.wbTieId, ctx.cardsData);
      ctx.onRender();
    });
  });
  document.getElementById("btnWbBuySkipSocial")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.runA = buyCampaignAShopSkipSocial(cs.runA);
    ctx.onRender();
  });

  // Shop handlers
  document.getElementById("btnShopRespin")?.addEventListener("click", () => {
    const tid = document.getElementById("shopRespinTarget")?.value;
    cs.runA = buyCampaignAShopRespin(cs.runA, tid, ctx.cardsData);
    ctx.onRender();
  });
  document.getElementById("btnShopBalloon")?.addEventListener("click", () => {
    const tid = document.getElementById("shopBalloonTarget")?.value;
    if (tid) {
      cs.runA = buyCampaignAShopBalloonBar(cs.runA, tid, ctx.cardsData);
      ctx.onRender();
    }
  });
  document.getElementById("btnShopTie")?.addEventListener("click", () => {
    const tid = document.getElementById("shopTieTarget")?.value;
    if (tid) {
      try {
        cs.runA = buyCampaignAShopTieAcquisition(cs.runA, tid, ctx.cardsData);
        ctx.onRender();
      } catch (err) {
        alert(err.message);
      }
    }
  });
  document.getElementById("btnShopRespinSwap")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.runA = resolveCampaignAShopAction(cs.runA, { decision: "swap" });
    ctx.onRender();
  });
  document.getElementById("btnShopRespinKeep")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.runA = resolveCampaignAShopAction(cs.runA, { decision: "keep" });
    ctx.onRender();
  });
  container.querySelectorAll(".btn-shop-rarity").forEach((btn) => {
    btn.addEventListener("click", () => {
      cs.runA = buyCampaignAShopRarity(cs.runA, btn.dataset.rarity, ctx.cardsData);
      ctx.onRender();
    });
  });
  document.getElementById("btnShopRarityPlace")?.addEventListener("click", () => {
    const replaceCardId = document.getElementById("shopRarityReplace")?.value;
    cs.runA = resolveCampaignAShopAction(cs.runA, { replaceCardId });
    ctx.onRender();
  });
  document.getElementById("btnShopRarityDiscard")?.addEventListener("click", () => {
    cs.runA = resolveCampaignAShopAction(cs.runA, { discard: true });
    ctx.onRender();
  });
  document.getElementById("shopDrillA")?.addEventListener("change", (e) => { cs.shopDrillPlayerA = e.target.value; });
  document.getElementById("shopDrillB")?.addEventListener("change", (e) => { cs.shopDrillPlayerB = e.target.value; });
  document.getElementById("btnShopDrill")?.addEventListener("click", () => {
    const pA = document.getElementById("shopDrillA")?.value;
    const pB = document.getElementById("shopDrillB")?.value;
    try {
      cs.runA = buyCampaignAShopChemistryDrill(cs.runA, pA, pB);
      ctx.onRender();
    } catch (err) {
      alert(err.message);
    }
  });
  document.getElementById("btnShopBench")?.addEventListener("click", () => {
    const bid = document.getElementById("shopBenchTarget")?.value;
    cs.runA = buyCampaignAShopBenchUpgrade(cs.runA, bid, ctx.cardsData);
    ctx.onRender();
  });
  container.querySelectorAll(".btn-shop-bench-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      cs.runA = resolveCampaignAShopAction(cs.runA, { pickedCardId: btn.dataset.cardId });
      ctx.onRender();
    });
  });
  document.getElementById("btnShopBenchKeep")?.addEventListener("click", () => {
    cs.runA = resolveCampaignAShopAction(cs.runA, { keep: true });
    ctx.onRender();
  });
  document.getElementById("btnCampALeaveShop")?.addEventListener("click", () => {
    if (isMobilePhaseGuarded()) return;
    triggerHaptic(8);
    markMobilePhaseTransition(300);
    cs.runA = leaveCampaignATrainingShop(cs.runA);
    ctx.onRender();
  });

  // Social handlers
  document.getElementById("btnCampASocialSkip")?.addEventListener("click", () => {
    cs.runA = resolveCampaignASocial(cs.runA, "skip", ctx.cardsData);
    ctx.onRender();
  });
  document.getElementById("btnCampASocialAttend")?.addEventListener("click", () => {
    cs.runA = resolveCampaignASocial(cs.runA, "attend", ctx.cardsData);
    ctx.onRender();
  });
}

// ============================================================
// Campaign B: Collection Campaign
// ============================================================

export function renderCampaignBTab(container, ctx) {
  const cs = ctx.campaignState;
  const { devState, cardsById, statMeta, chemistryData, setup } = ctx;
  const elig = validateCollectionCampaignEligibility(
    devState.ownedCardIds,
    ctx.cardsData,
    cs.poolB,
    ctx.getRuntimeConfig()
  );
  const run = cs.runB;

  const setupHtml = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;">Campaign B: Collection Campaign (6-Game Best-of-5)</h3>
          <div class="muted">Requires &ge; 20 distinct owned players · Fresh 5-card 1-of-2 collection draft every 2 games (no GK guarantee) · All-or-nothing +2 Keys</div>
        </div>
        <div class="row">
          <label>Pool:
            <select id="campBPool">
              <option value="Mixed" ${cs.poolB === "Mixed" ? "selected" : ""}>Mixed</option>
              <option value="Open" ${cs.poolB === "Open" ? "selected" : ""}>Men's (Open)</option>
              <option value="Female" ${cs.poolB === "Female" ? "selected" : ""}>Women's (Female)</option>
            </select>
          </label>
          <label>Seed: <input id="campBSeed" type="text" value="${esc(cs.seedB)}" style="width:80px;" /></label>
          <button id="btnCampBStart" class="primary" ${elig.ok ? "" : "disabled"}>${run ? "New Collection Run" : "Start Collection Run"}</button>
        </div>
      </div>
      <div style="margin-top:8px;">
        <span class="badge ${elig.ok ? "badge-ok" : "badge-err"}">Eligibility: ${elig.ownedPlayerCount}/20 distinct players overall · ${elig.poolPlayerCount}/5 in ${esc(cs.poolB)} pool</span>
        ${!elig.ok ? `<div class="alert alert-err" style="margin-top:6px;">${elig.errors.map(esc).join("<br/>")}</div>` : ""}
      </div>
    </div>
  `;

  if (!run) {
    container.innerHTML = setupHtml + `<div class="panel muted">Use "Manage Test Collection" in the top bar to test &lt;20 vs &ge;20 owned players, or start a run above.</div>`;
    document.getElementById("campBPool")?.addEventListener("change", (e) => { cs.poolB = e.target.value; ctx.onRender(); });
    document.getElementById("campBSeed")?.addEventListener("change", (e) => { cs.seedB = e.target.value; });
    document.getElementById("btnCampBStart")?.addEventListener("click", () => {
      cs.runB = createCampaignBRun({
        ownedCardIds: devState.ownedCardIds,
        pool: cs.poolB,
        cardsData: ctx.cardsData,
        chemistryData,
        seed: cs.seedB,
        config: ctx.getRuntimeConfig(),
      });
      ctx.onRender();
    });
    return;
  }

  const statusHtml = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div class="row">
          <span class="badge ${run.status === "won" ? "badge-ok" : run.status === "lost" ? "badge-err" : ""}">Status: <strong>${esc(run.status.toUpperCase())}</strong> (${esc(run.phase)})</span>
          <span class="badge">Wins: <strong>${run.wins} / 6</strong></span>
          <span class="badge">Draft Block: <strong>${run.draftBlock} / 3</strong> (Games ${(run.draftBlock - 1) * 2 + 1}–${run.draftBlock * 2})</span>
          <span class="badge badge-ok">Reward Target: +2 Keys (All-or-Nothing)</span>
        </div>
        ${run.status === "active" ? `<button id="btnCampBSkipMatch">Dev: Skip / Auto-Win Next Match</button>` : ""}
      </div>
      ${renderCrossEraLadderDetails(run)}
    </div>
  `;

  let bodyHtml = "";
  const showMatchB =
    run.phase === "in_match" ||
    (campaignBattleViewMode === "mobile" && Boolean(run.activeMatch) && hasPendingMobileResult("campaign-b", run.activeMatch));

  if (run.phase === "draft") {
    const d = run.draftState;
    const styled = getStyledCardsEnabled();
    if (styled) {
      bodyHtml = renderPubDraftPhoneHtml({
        draft: d,
        cardsById,
        statMeta,
        chemistryData,
        config: run.config,
        revealOwnStats: setup.revealOwnStats,
        viewportPreset: getMobileViewportPreset(),
        pickAttr: "data-card-id",
        pickBtnClass: "campB-draft-pick",
      });
    } else {
      const picked = d.pickedIds.map((id) => cardsById.get(id)).filter(Boolean);
      const offers = d.currentOffer.map((id) => cardsById.get(id)).filter(Boolean);
      const offersHtml = `
        <div class="grid-2" style="margin-top:10px;">
          ${offers
            .map((raw) => {
              const card = sanitizeCard(raw, { revealStats: setup.revealOwnStats });
              const ov = getCardChemistryOverview(raw, [...picked, raw], statMeta, chemistryData, run.config);
              return `
                <div class="panel">
                  <div><strong>${esc(card.name)}</strong></div>
                  <div style="margin:4px 0;">${roleBadgesHtml(card)}</div>
                  <div class="muted">${formatChemSummary(ov)}</div>
                  ${renderStatsGrid(card, statMeta)}
                  <div style="margin-top:8px;"><button class="primary campB-draft-pick" data-card-id="${esc(card.id)}">Draft Card</button></div>
                </div>`;
            })
            .join("")}
        </div>
      `;
      const pickedHtml = `<ol>${picked.map((c) => `<li><strong>${esc(c.name)}</strong> ${roleBadgesHtml(c)}</li>`).join("") || '<li class="muted">None selected yet.</li>'}</ol>`;
      bodyHtml = `
        <div class="panel">
          <div class="row" style="justify-content:space-between;">
            <h3>Collection Draft Block #${run.draftBlock} — Pick ${d.pickedIds.length + 1} of 5 (1-of-2, No GK Guarantee)</h3>
          </div>
          ${offersHtml}
          <h4 style="margin-top:10px;">Active 5-Card Team (${picked.length}/5)</h4>
          ${pickedHtml}
        </div>
      `;
    }
  } else if (run.phase === "pre_match") {
    const sc = getCampaignBScoutingForecast(run, ctx.cardsData, chemistryData);
    bodyHtml = `
      ${renderForecastComparisonHtml(`Match ${sc.fixture.matchNumber} of 6 (Draft Block #${run.draftBlock}) — Scouting Forecast`, sc.fixture, sc.comparison)}
      <div class="panel">
        <button id="btnCampBPlayMatch" class="primary">Kick Off Match ${sc.fixture.matchNumber} (Best of 5)</button>
      </div>
    `;
  } else if (showMatchB) {
    if (campaignBattleViewMode === "mobile") {
      bodyHtml = `${renderCampaignViewToggleBar("campB", setup)}<div id="campBMobileMount"></div>`;
    } else {
      const view = getPublicMatchView(run.activeMatch, "A", ctx.cardsData, chemistryData, {
        revealOwnStats: setup.revealOwnStats,
        revealOpponent: setup.peekAiHand,
      });
      bodyHtml = renderCampaignViewToggleBar("campB", setup) + renderMatchShell(view, ctx, { idPrefix: "campB" });
    }
  } else if (run.phase === "post_match" && styled) {
    bodyHtml = renderRetroPostWinSpinPhone(run, ctx);
  } else if (run.phase === "post_match") {
    const ms = run.lastMatchSummary;
    const redraftNext = (run.matchIndex + 1) % 2 === 0;
    bodyHtml = `
      <div class="panel">
        <h3>Match ${ms.matchNumber} Won! (${ms.score.A}–${ms.score.B} vs ${esc(ms.opponentName)})</h3>
        <div class="muted" style="margin-bottom:8px;">${redraftNext ? "2 games complete — next step opens a fresh 1-of-2 collection draft!" : "1 more game with this 5-card team before the next redraft."}</div>
        <button id="btnCampBNext" class="primary">${redraftNext ? "Start Next 1-of-2 Draft" : `Continue to Match ${ms.matchNumber + 1}`}</button>
      </div>
    `;
  } else if (run.phase === "finished") {
    const ms = run.lastMatchSummary;
    bodyHtml = `
      <div class="panel">
        <h3>${run.status === "won" ? "COLLECTION CAMPAIGN CLEARED! (6 / 6 Wins)" : `SUDDEN-DEATH LOSS (Match ${ms?.matchNumber || run.wins + 1})`}</h3>
        <div>Final Match Score: ${ms ? `${ms.score.A}–${ms.score.B} vs ${esc(ms.opponentName)}` : "—"}</div>
        <div style="margin-top:8px;">
          ${run.status === "won"
            ? `<span class="badge badge-ok">Reward Claimed: +2 Keys!</span>`
            : `<span class="badge badge-err">All-or-Nothing Loss: +0 Keys</span>`}
        </div>
      </div>
    `;
  }

  container.innerHTML = setupHtml + statusHtml + bodyHtml;

  if (showMatchB) {
    bindCampaignViewToggleBar("campB", ctx);
    if (campaignBattleViewMode === "mobile") {
      mountEmbeddedMobileBattle(document.getElementById("campBMobileMount"), {
        scopeKey: "campaign-b",
        match: run.activeMatch,
        cardsData: ctx.cardsData,
        cardsById: ctx.cardsById,
        chemistryData,
        statMeta,
        revealOwnStats: setup.revealOwnStats,
        viewportPreset: getMobileViewportPreset(),
        onSetDeckOrder: (orderedCardIds) => {
          cs.runB = setCampaignBDeckOrder(cs.runB, orderedCardIds);
        },
        onLockDeckOrder: () => {
          cs.runB = lockCampaignBDeckOrder(cs.runB, ctx.cardsData, chemistryData);
        },
        onChoosePowerUp: (powerUpId) => {
          cs.runB = chooseCampaignBPowerUp(cs.runB, powerUpId, ctx.cardsData, chemistryData);
        },
        onChooseCategory: (statKey) => {
          cs.runB = chooseCampaignBCategory(cs.runB, statKey, ctx.cardsData, chemistryData);
        },
        onPlayCard: (cardId) => {
          const prevStatus = cs.runB.status;
          cs.runB = playCampaignBCard(cs.runB, cardId, ctx.cardsData, chemistryData);
          if (prevStatus !== "won" && cs.runB.status === "won" && cs.runB.lastRewardDelta) {
            ctx.applyRewardDelta("Campaign B Cleared (6/6)", cs.runB.lastRewardDelta);
          }
          return cs.runB.activeMatch;
        },
        onActivatePowerUp: (powerUpId, payload) => {
          cs.runB = useCampaignBPowerUp(cs.runB, powerUpId, payload, ctx.cardsData, chemistryData);
        },
        onResolveTimeout: (statKey) => {
          cs.runB = resolveCampaignBTimeout(cs.runB, statKey);
        },
        onResolveOneFivePick: (chosenCardId) => {
          cs.runB = resolveCampaignBOneFivePick(cs.runB, chosenCardId, ctx.cardsData);
        },
        onRender: ctx.onRender,
      });
    }
  }

  document.getElementById("campBPool")?.addEventListener("change", (e) => { cs.poolB = e.target.value; ctx.onRender(); });
  document.getElementById("campBSeed")?.addEventListener("change", (e) => { cs.seedB = e.target.value; });
  document.getElementById("btnCampBStart")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-b");
    cs.runB = createCampaignBRun({
      ownedCardIds: devState.ownedCardIds,
      pool: cs.poolB,
      cardsData: ctx.cardsData,
      chemistryData,
      seed: cs.seedB,
      config: ctx.getRuntimeConfig(),
    });
    ctx.onRender();
  });
  document.getElementById("btnCampBSkipMatch")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-b");
    const prevStatus = cs.runB.status;
    cs.runB = devAutoWinCampaignBMatch(cs.runB, ctx.cardsData, chemistryData);
    if (prevStatus !== "won" && cs.runB.status === "won" && cs.runB.lastRewardDelta) {
      ctx.applyRewardDelta("Campaign B Cleared (6/6)", cs.runB.lastRewardDelta);
    }
    ctx.onRender();
  });

  container.querySelectorAll(".campB-draft-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      cs.runB = pickCampaignBDraftCard(cs.runB, btn.dataset.cardId, ctx.cardsData);
      ctx.onRender();
    });
  });
  document.getElementById("btnCampBAutoDraft")?.addEventListener("click", () => {
    cs.runB = autoDraftCampaignB(cs.runB, ctx.cardsData);
    ctx.onRender();
  });
  document.getElementById("btnCampBPlayMatch")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-b");
    cs.runB = startCampaignBMatch(cs.runB, ctx.cardsData, chemistryData);
    const lockedId = setup.lockedPowerUpA || getLockedPowerUpA();
    if (lockedId && cs.runB?.activeMatch) {
      cs.runB = { ...cs.runB, activeMatch: applyLockedPowerUp(cs.runB.activeMatch, lockedId) };
    }
    ctx.onRender();
  });
  if (showMatchB && campaignBattleViewMode !== "mobile") {
    bindTableArrangeEvents(container, "campB", cs.runB?.activeMatch, {
      onSetOrder: (orderedCardIds) => {
        cs.runB = setCampaignBDeckOrder(cs.runB, orderedCardIds);
      },
      onLockOrder: () => {
        cs.runB = lockCampaignBDeckOrder(cs.runB, ctx.cardsData, chemistryData);
      },
      onChoosePowerUp: (powerUpId) => {
        cs.runB = chooseCampaignBPowerUp(cs.runB, powerUpId, ctx.cardsData, chemistryData);
      },
      onRender: ctx.onRender,
    });
  }

  container.querySelectorAll(".campB-choose-cat").forEach((btn) => {
    btn.addEventListener("click", () => {
      cs.runB = chooseCampaignBCategory(cs.runB, btn.dataset.stat, ctx.cardsData, chemistryData);
      ctx.onRender();
    });
  });
  container.querySelectorAll(".campB-play-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const prevStatus = cs.runB.status;
      cs.runB = playCampaignBCard(cs.runB, btn.dataset.cardId, ctx.cardsData, chemistryData);
      if (prevStatus !== "won" && cs.runB.status === "won" && cs.runB.lastRewardDelta) {
        ctx.applyRewardDelta("Campaign B Cleared (6/6)", cs.runB.lastRewardDelta);
      }
      ctx.onRender();
    });
  });
  document.getElementById("btnCampBNext")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-b");
    cs.runB = advanceCampaignBFromPostMatch(cs.runB, ctx.cardsData);
    ctx.onRender();
  });
}

// ============================================================
// Campaign C: Daily Challenge Match
// ============================================================

export function renderCampaignCTab(container, ctx) {
  const cs = ctx.campaignState;
  const { devState, cardsById, statMeta, chemistryData, setup } = ctx;
  const preview = getDailyChallengePreview(
    devState.simulatedDayKey,
    devState.dailyClaims,
    ctx.cardsData,
    chemistryData,
    ctx.getRuntimeConfig()
  );
  const f = preview.featured;
  const run = cs.runC && cs.runC.dayKey === devState.simulatedDayKey ? cs.runC : null;

  const headerHtml = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;">Campaign C: Daily Challenge Match (${esc(preview.dayKey)})</h3>
          <div class="muted">Featured Match #${f.rotationIndex + 1}/${f.totalThemedSquads}: <strong>${esc(f.name)}</strong> (${esc(f.season)} · ${esc(f.matchGender)} · AI: <code>${esc(f.aiDifficulty)}</code>) — ${esc(f.subtitle || f.theme)}</div>
        </div>
        <div class="row">
          <button id="btnCampCResetDaily">Reset Daily</button>
          <button id="btnCampCNextDay">Simulate Next Day</button>
          <button id="btnCampCStart" class="primary" ${preview.canAttempt ? "" : "disabled"}>${preview.canAttempt ? "Start Today's 1-of-3 Blind Draft (Bo7)" : "Attempt Used Today"}</button>
        </div>
      </div>
      <div style="margin-top:8px;">
        <span class="badge">${esc(f.season)}</span>
        <span class="badge">${esc(f.matchGender)} Match</span>
        <span class="badge">${f.sheetSize || 7} on sheet → ${f.deckSize} drawn</span>
        <span class="badge">Opp Rating: ${f.forecast.difficultyRating}/100</span>
        <span class="badge">Avg GPG: ${f.forecast.avgGpg}</span>
        <span class="badge">Avg WR: ${f.forecast.avgWinRate}%</span>
        <span class="badge">Avg Conc: ${f.forecast.avgConceded}</span>
        <span class="badge ${preview.canAttempt ? "badge-ok" : "badge-warn"}">${preview.canAttempt ? "1 Attempt Available" : "Locked until Next Day / Reset"}</span>
      </div>
      <details style="margin-top:8px;">
        <summary>4-Tier Daily Reward Table (Best of 7)</summary>
        <div class="muted" style="margin-top:4px;">
          4–0 / 4–1: <strong>+3 Keys + 1 Bonus Pack</strong> ·
          4–2 / 4–3: <strong>+3 Keys</strong> ·
          3–4 Close Loss: <strong>1 Consolation Pack</strong> ·
          0–4 / 1–4 / 2–4 Heavy Loss: <strong>No Reward</strong>
        </div>
      </details>
    </div>
  `;

  let bodyHtml = "";
  const showMatchC = Boolean(
    run &&
      (run.phase === "in_match" ||
        (campaignBattleViewMode === "mobile" && run.activeMatch && hasPendingMobileResult("campaign-c", run.activeMatch)))
  );

  if (run && run.phase === "draft") {
    const d = run.draftState;
    const styled = getStyledCardsEnabled();
    if (styled) {
      bodyHtml = `
        <div class="panel row" style="margin-bottom:8px;">
          <strong>Dev Sim:</strong>
          <button id="btnCampCSim40">4–0</button>
          <button id="btnCampCSim42">4–2</button>
          <button id="btnCampCSim34">3–4</button>
          <button id="btnCampCSim14">1–4</button>
        </div>
        ${renderPubDraftPhoneHtml({
          draft: d,
          cardsById,
          statMeta,
          chemistryData,
          config: run.config,
          revealOwnStats: setup.revealOwnStats,
          viewportPreset: getMobileViewportPreset(),
          pickAttr: "data-card-id",
          pickBtnClass: "campC-draft-pick",
        })}
      `;
    } else {
      const picked = d.pickedIds.map((id) => cardsById.get(id)).filter(Boolean);
      const offers = d.currentOffer.map((id) => cardsById.get(id)).filter(Boolean);
      const offersHtml = `
        <div class="grid-3" style="margin-top:10px;">
          ${offers
            .map((raw) => {
              const card = sanitizeCard(raw, { revealStats: setup.revealOwnStats });
              const ov = getCardChemistryOverview(raw, [...picked, raw], statMeta, chemistryData, run.config);
              return `
                <div class="panel">
                  <div><strong>${esc(card.name)}</strong></div>
                  <div style="margin:4px 0;">${roleBadgesHtml(card)}</div>
                  <div class="muted">${formatChemSummary(ov)}</div>
                  ${renderStatsGrid(card, statMeta)}
                  <div style="margin-top:8px;"><button class="primary campC-draft-pick" data-card-id="${esc(card.id)}">Draft Card</button></div>
                </div>`;
            })
            .join("")}
        </div>
      `;
      const pickedHtml = `<ol>${picked.map((c) => `<li><strong>${esc(c.name)}</strong> ${roleBadgesHtml(c)}</li>`).join("") || '<li class="muted">None drafted yet.</li>'}</ol>`;
      bodyHtml = `
        <div class="panel">
          <div class="row" style="justify-content:space-between;">
            <h3>Daily Blind Draft — Pick ${d.pickedIds.length + 1} of 7 (${esc(f.pool)} Pool)</h3>
            <div class="row">
              <button id="btnCampCSim40">Dev Sim: 4–0</button>
              <button id="btnCampCSim42">Dev Sim: 4–2</button>
              <button id="btnCampCSim34">Dev Sim: 3–4</button>
              <button id="btnCampCSim14">Dev Sim: 1–4</button>
            </div>
          </div>
          ${offersHtml}
          <h4 style="margin-top:10px;">Drafted Deck (${picked.length}/7)</h4>
          ${pickedHtml}
        </div>
      `;
    }
  } else if (showMatchC) {
    const devSimBarHtml = run.phase === "in_match"
      ? `
        <div class="panel row">
          <strong>Dev Quick-Finish Tiers:</strong>
          <button id="btnCampCSim40">Sim 4–0 (+3 Keys + Bonus Pack)</button>
          <button id="btnCampCSim42">Sim 4–2 (+3 Keys)</button>
          <button id="btnCampCSim34">Sim 3–4 (Consolation Pack)</button>
          <button id="btnCampCSim14">Sim 1–4 (No Reward)</button>
        </div>
      `
      : "";
    if (campaignBattleViewMode === "mobile") {
      bodyHtml = `${devSimBarHtml}${renderCampaignViewToggleBar("campC", setup)}<div id="campCMobileMount"></div>`;
    } else {
      const view = getPublicMatchView(run.activeMatch, "A", ctx.cardsData, chemistryData, {
        revealOwnStats: setup.revealOwnStats,
        revealOpponent: setup.peekAiHand,
      });
      bodyHtml = devSimBarHtml + renderCampaignViewToggleBar("campC", setup) + renderMatchShell(view, ctx, { idPrefix: "campC" });
    }
  } else if (preview.claim?.completed) {
    const c = preview.claim;
    const r = c.reward;
    bodyHtml = `
      <div class="panel">
        <h3>Daily Challenge Completed (${esc(c.dayKey)}) — Score: You ${c.score.A} – ${c.score.B} ${esc(c.squadName)}</h3>
        <div style="margin-top:8px;">
          <span class="badge ${r.keys > 0 || r.packs > 0 ? "badge-ok" : "badge-warn"}">Tier: ${esc(r.label)}</span>
          ${r.keys > 0 ? `<span class="badge badge-ok">+${r.keys} Key</span>` : ""}
          ${r.packs > 0 ? `<span class="badge badge-ok">+${r.packs} ${esc(r.packType)}</span>` : ""}
          ${r.keys === 0 && r.packs === 0 ? `<span class="badge">No reward earned</span>` : ""}
        </div>
      </div>
      ${run?.comparison ? renderForecastComparisonHtml("Post-Match Squad Comparison", f, run.comparison) : ""}
    `;
  } else {
    bodyHtml = `<div class="panel muted">Click <strong>Start Today's 1-of-3 Blind Draft</strong> to challenge <strong>${esc(f.name)}</strong>. Use <strong>Simulate Next Day</strong> to preview tomorrow's rotating squad.</div>`;
  }

  container.innerHTML = headerHtml + bodyHtml;

  const applyDailyClaim = (res) => {
    cs.runC = res.run;
    if (res.claimRecord) {
      devState.dailyClaims[res.claimRecord.dayKey] = res.claimRecord;
      if (res.claimRecord.reward) {
        ctx.applyRewardDelta(`Daily Challenge (${res.claimRecord.dayKey})`, res.claimRecord.reward);
      }
    }
  };

  if (showMatchC) {
    bindCampaignViewToggleBar("campC", ctx);
    if (campaignBattleViewMode === "mobile") {
      mountEmbeddedMobileBattle(document.getElementById("campCMobileMount"), {
        scopeKey: "campaign-c",
        match: run.activeMatch,
        cardsData: ctx.cardsData,
        cardsById: ctx.cardsById,
        chemistryData,
        statMeta,
        revealOwnStats: setup.revealOwnStats,
        viewportPreset: getMobileViewportPreset(),
        onSetDeckOrder: (orderedCardIds) => {
          cs.runC = setDailyDeckOrder(cs.runC, orderedCardIds);
        },
        onLockDeckOrder: () => {
          cs.runC = lockDailyDeckOrder(cs.runC, ctx.cardsData, chemistryData);
        },
        onChoosePowerUp: (powerUpId) => {
          cs.runC = chooseDailyPowerUp(cs.runC, powerUpId, ctx.cardsData, chemistryData);
        },
        onChooseCategory: (statKey) => {
          applyDailyClaim(chooseDailyCategory(cs.runC, statKey, ctx.cardsData, chemistryData));
        },
        onPlayCard: (cardId) => {
          applyDailyClaim(playDailyCard(cs.runC, cardId, ctx.cardsData, chemistryData));
          return cs.runC.activeMatch;
        },
        onActivatePowerUp: (powerUpId, payload) => {
          cs.runC = useDailyPowerUp(cs.runC, powerUpId, payload, ctx.cardsData, chemistryData);
        },
        onResolveTimeout: (statKey) => {
          cs.runC = resolveDailyTimeout(cs.runC, statKey);
        },
        onResolveOneFivePick: (chosenCardId) => {
          cs.runC = resolveDailyOneFivePick(cs.runC, chosenCardId, ctx.cardsData);
        },
        onRender: ctx.onRender,
      });
    }
  }

  document.getElementById("btnCampCResetDaily")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-c");
    delete devState.dailyClaims[devState.simulatedDayKey];
    cs.runC = null;
    ctx.onRender();
  });
  document.getElementById("btnCampCNextDay")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-c");
    devState.simulatedDayKey = shiftDayKey(devState.simulatedDayKey, 1);
    cs.runC = null;
    ctx.onRender();
  });
  document.getElementById("btnCampCStart")?.addEventListener("click", () => {
    clearMobileScopeState("campaign-c");
    const res = startDailyChallenge({
      dayKey: devState.simulatedDayKey,
      dailyClaims: devState.dailyClaims,
      cardsData: ctx.cardsData,
      chemistryData,
      seed: cs.seedC,
      config: ctx.getRuntimeConfig(),
    });
    devState.dailyClaims = res.updatedClaims;
    cs.runC = res.run;
    ctx.onRender();
  });

  container.querySelectorAll(".campC-draft-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      cs.runC = pickDailyDraftCard(cs.runC, btn.dataset.cardId, ctx.cardsData, chemistryData);
      const lockedId = setup.lockedPowerUpA || getLockedPowerUpA();
      if (lockedId && cs.runC?.activeMatch && cs.runC.phase === "in_match" && cs.runC.activeMatch.history.length === 0) {
        cs.runC = { ...cs.runC, activeMatch: applyLockedPowerUp(cs.runC.activeMatch, lockedId) };
      }
      ctx.onRender();
    });
  });
  document.getElementById("btnCampCAutoDraft")?.addEventListener("click", () => {
    cs.runC = autoDraftDailyChallenge(cs.runC, ctx.cardsData, chemistryData);
    ctx.onRender();
  });

  const handleDailyOutcome = (res) => {
    cs.runC = res.run;
    if (res.claimRecord) {
      devState.dailyClaims[res.claimRecord.dayKey] = res.claimRecord;
      if (res.claimRecord.reward) {
        ctx.applyRewardDelta(`Daily Challenge (${res.claimRecord.dayKey})`, res.claimRecord.reward);
      }
    }
    ctx.onRender();
  };

  if (showMatchC && campaignBattleViewMode !== "mobile") {
    bindTableArrangeEvents(container, "campC", cs.runC?.activeMatch, {
      onSetOrder: (orderedCardIds) => {
        cs.runC = setDailyDeckOrder(cs.runC, orderedCardIds);
      },
      onLockOrder: () => {
        cs.runC = lockDailyDeckOrder(cs.runC, ctx.cardsData, chemistryData);
      },
      onChoosePowerUp: (powerUpId) => {
        cs.runC = chooseDailyPowerUp(cs.runC, powerUpId, ctx.cardsData, chemistryData);
      },
      onRender: ctx.onRender,
    });
  }

  container.querySelectorAll(".campC-choose-cat").forEach((btn) => {
    btn.addEventListener("click", () => {
      handleDailyOutcome(chooseDailyCategory(cs.runC, btn.dataset.stat, ctx.cardsData, chemistryData));
    });
  });
  container.querySelectorAll(".campC-play-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      handleDailyOutcome(playDailyCard(cs.runC, btn.dataset.cardId, ctx.cardsData, chemistryData));
    });
  });

  for (const [id, sA, sB] of [
    ["btnCampCSim40", 4, 0],
    ["btnCampCSim42", 4, 2],
    ["btnCampCSim34", 3, 4],
    ["btnCampCSim14", 1, 4],
  ]) {
    document.getElementById(id)?.addEventListener("click", () => {
      clearMobileScopeState("campaign-c");
      handleDailyOutcome(devFinishDailyWithScore(cs.runC, sA, sB, ctx.cardsData, chemistryData));
    });
  }
}

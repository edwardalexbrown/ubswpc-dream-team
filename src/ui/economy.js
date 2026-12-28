/**
 * Stage 4 Plain-UI Economy & Test Tools tab.
 * Includes:
 * - Draggable Men | Mixed | Women horizontal toggle (remembered per section in localStorage)
 * - Pack opening with 4s sequential stat-tease reveal (Appearances -> Teams & Seasons -> GPG / Avg Goals Conceded)
 * - Player Pick claimer (1 of 3, 1 of 5)
 * - Key-Unlocked Rotating Store (2-5 Keys, zero Prime)
 * - SBC Workbench (Standard Bin, Key SBCs, 2 Eras, Daily, Mixed-only GK/Cap, Prime Upgrade, EUSA)
 * - Daily Spin (1/day lock + reel animation + +1 Key jackpot)
 * - Key Roulette (20-slot, EV = 0.90 < 1.0 Key sink)
 * - Deck Spin (5 Keys, Career card + reel spin animation)
 * - Dev Free Pack Tester (1 free pack w/ tease + 100/1000 Monte Carlo sims)
 */

import {
  ECONOMY_POOLS,
  ECONOMY_POOL_LABELS,
  DECK_SPIN_COST_KEYS,
  PACK_TEASE_STEP_MS,
  PACK_CATALOG,
  PACK_ORDER,
  STORE_PACK_IDS,
  DAILY_SPIN_TILES,
  KEY_ROULETTE_CONFIG,
  buildPackTeaseClues,
  openPack,
  buyAndOpenPack,
  openUnopenedPack,
  claimPlayerPick,
  simulatePackBatch,
  executeDeckSpin,
  getRotatingStoreOffers,
  purchaseStoreOffer,
  canClaimDailySpin,
  spinDailyWheel,
  computeKeyRouletteEV,
  spinKeyRoulette,
  simulateKeyRoulette,
  setSectionPool,
  getSbcCatalog,
  validateSbcSubmission,
  completeSbc,
  findAutoFillSbcCards,
  verifyKeySbcAntiLoop,
  shuffleArray,
  normalizeSeed,
} from "../engine/index.js";
import { renderCardHtml } from "./card-renderer.js";
import { getCardDesignOpts, getStyledCardsEnabled } from "./card-designs.js";

const STORAGE_POOLS_KEY = "ubswpc_eco_section_pools_v1";

function loadSavedPools() {
  try {
    const raw = window.localStorage?.getItem(STORAGE_POOLS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveSectionPool(section, pool) {
  try {
    const cur = loadSavedPools();
    cur[section] = pool;
    window.localStorage?.setItem(STORAGE_POOLS_KEY, JSON.stringify(cur));
  } catch {
    // Ignore storage errors
  }
}

const uiState = {
  subTab: "packs", // "packs" | "sbcs" | "casino" | "deckspin" | "devtester"
  fastTease: false,
  statusMsg: "",
  statusTone: "ok", // "ok" | "warn" | "err"
  // Pack Reveal state
  reveal: null, // { result, sourceLabel, isDuplicate, newCount, stepIndex (0..3), stepDurationMs, isFreeTest }
  // SBC workbench
  sbcCategory: "all", // "all" | "standard_bin" | "key_sbc" | "era" | "daily" | "mixed_special" | "prime_upgrade" | "eusa"
  activeSbcId: "sbc_standard_bin",
  sbcSelectedIds: [],
  sbcSearch: "",
  sbcTierFilter: "All",
  // Daily Spin animation
  dailySpinAnim: null, // { tile, tileIndex, spinning }
  // Key Roulette state
  rouletteBet: "red",
  rouletteWager: 1,
  rouletteResult: null,
  rouletteSim: null,
  // Deck Spin state
  sampleDeckMatch: null,
  deckSpinAnim: null, // { candidates, winningIndex, rewardCard, costKeys, isDuplicate, newCount, spinning }
  // Dev Free Pack Tester
  devPackId: "regular_single",
  devSimReport: null,
};

let teaseTimerId = null;

function clearTeaseTimer() {
  if (teaseTimerId !== null) {
    window.clearTimeout(teaseTimerId);
    teaseTimerId = null;
  }
}

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function setStatus(msg, tone = "ok") {
  uiState.statusMsg = msg;
  uiState.statusTone = tone;
}

function getPoolForSection(eco, section) {
  const saved = loadSavedPools();
  const val = eco?.sectionPools?.[section] || saved[section] || "Mixed";
  return ECONOMY_POOLS.includes(val) ? val : "Mixed";
}

function renderCardVisual(card, styled, small = false) {
  if (!card) return "";
  if (styled) {
    return renderCardHtml(card, getCardDesignOpts(card), {
      hideStats: false,
      cardClass: small ? "eco-cl-card eco-cl-card-sm" : "eco-cl-card",
      wrapClass: small ? "eco-cl-wrap eco-cl-wrap-sm" : "eco-cl-wrap",
    });
  }
  const statLine = card.isGK
    ? `Conc/g: ${card.stats?.concededPerGame ?? "—"}`
    : `GPG: ${card.stats?.gpg ?? "—"}`;
  return `
    <div class="eco-plain-card ${small ? "" : "eco-plain-card-lg"}">
      <div class="eco-plain-tier">${esc(card.tier)}</div>
      <div class="eco-plain-name">${esc(card.name)}</div>
      <div class="eco-plain-meta">${esc(card.gender)}${card.isGK ? " · GK" : ""}${card.isCaptainCard ? " · Cap" : ""}</div>
      <div class="eco-plain-meta">${esc(card.season)} · ${esc(card.team)}</div>
      <div class="eco-plain-meta">Apps: ${esc(card.stats?.appearances ?? card.apps ?? 0)} · ${esc(statLine)} · WR: ${esc(card.stats?.winRate ?? "—")}%</div>
    </div>
  `;
}

/**
 * Reusable draggable horizontal Men | Mixed | Women toggle.
 */
export function renderGenderToggleHtml({ id, pool = "Mixed", locked = false, label = "Pool" }) {
  const effectivePool = locked ? "Mixed" : ECONOMY_POOLS.includes(pool) ? pool : "Mixed";
  const idx = ECONOMY_POOLS.indexOf(effectivePool);
  const pct = idx * 100;
  return `
    <div class="eco-gender-wrap">
      ${label ? `<span class="muted"><strong>${esc(label)}:</strong></span>` : ""}
      <div id="${esc(id)}" class="eco-gender-toggle ${locked ? "is-locked" : ""}" data-eco-pool="${esc(effectivePool)}" data-locked="${locked ? "1" : "0"}" role="radiogroup" aria-label="${esc(label || "Gender Pool")}">
        <span class="eco-gender-thumb" style="transform:translateX(${pct}%);"></span>
        ${ECONOMY_POOLS.map((p) => {
          const active = p === effectivePool;
          return `<button type="button" class="eco-gender-opt ${active ? "is-active" : ""}" data-pool-val="${esc(p)}" ${locked ? "disabled" : ""} role="radio" aria-checked="${active ? "true" : "false"}">${esc(ECONOMY_POOL_LABELS[p])}</button>`;
        }).join("")}
      </div>
      ${locked ? `<span class="badge badge-warn">Mixed Only</span>` : ""}
    </div>
  `;
}

/**
 * Bind pointer-drag + click-to-snap behavior on a Men | Mixed | Women toggle.
 */
export function bindGenderToggle(el, onChange) {
  if (!el || el.dataset.locked === "1") return;
  const thumb = el.querySelector(".eco-gender-thumb");
  let dragging = false;
  let moved = false;
  let startX = 0;

  const poolFromClientX = (clientX) => {
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    if (rel < 1 / 3) return "Open";
    if (rel < 2 / 3) return "Mixed";
    return "Female";
  };

  el.addEventListener("pointerdown", (e) => {
    dragging = true;
    moved = false;
    startX = e.clientX;
    el.classList.add("is-dragging");
    try { el.setPointerCapture(e.pointerId); } catch {}
  });

  el.addEventListener("pointermove", (e) => {
    if (!dragging || !thumb) return;
    if (Math.abs(e.clientX - startX) > 4) moved = true;
    const rect = el.getBoundingClientRect();
    const rel = Math.max(0, Math.min(2, ((e.clientX - rect.left) / Math.max(1, rect.width)) * 3 - 0.5));
    thumb.style.transform = `translateX(${rel * 100}%)`;
  });

  const finish = (e) => {
    if (!dragging) return;
    dragging = false;
    el.classList.remove("is-dragging");
    const nextPool = poolFromClientX(e.clientX);
    if (nextPool !== el.dataset.ecoPool || moved) {
      onChange(nextPool);
    }
  };

  el.addEventListener("pointerup", finish);
  el.addEventListener("pointercancel", finish);

  el.querySelectorAll("[data-pool-val]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const val = btn.dataset.poolVal;
      if (val && val !== el.dataset.ecoPool) onChange(val);
    });
  });
}

function scheduleNextTeaseStep(onRender) {
  clearTeaseTimer();
  const rev = uiState.reveal;
  if (!rev || rev.stepIndex >= 3) return;
  const delay = rev.stepDurationMs || PACK_TEASE_STEP_MS;
  teaseTimerId = window.setTimeout(() => {
    if (!uiState.reveal) return;
    uiState.reveal.stepIndex += 1;
    onRender();
    if (uiState.reveal.stepIndex < 3) {
      scheduleNextTeaseStep(onRender);
    }
  }, delay);
}

function startTeaseReveal(result, meta, onRender) {
  clearTeaseTimer();
  const durationMs = uiState.fastTease ? 400 : PACK_TEASE_STEP_MS;
  uiState.reveal = {
    result,
    sourceLabel: meta.sourceLabel || result.pack.name,
    isDuplicate: Boolean(meta.isDuplicate),
    newCount: Number(meta.newCount || 0),
    isFreeTest: Boolean(meta.isFreeTest),
    stepIndex: 0,
    stepDurationMs: durationMs,
  };
  onRender();
  scheduleNextTeaseStep(onRender);
}

function renderActiveRevealHtml(eco, styled) {
  // Pending Player Pick takes priority
  if (eco.pendingPick) {
    const pp = eco.pendingPick;
    return `
      <div class="eco-tease-stage">
        <h3 style="margin:0;">${esc(pp.packName)} — Choose 1 Card (${esc(ECONOMY_POOL_LABELS[pp.effectivePool] || pp.effectivePool)} Pool)</h3>
        <div class="muted">Existing collection does not skew odds. Prime cards are SBC-only.</div>
        <div class="eco-pick-grid">
          ${pp.candidates
            .map((card) => {
              const owned = eco.ownedCounts?.[card.id] || 0;
              return `
                <div class="eco-pick-item">
                  ${renderCardVisual(card, styled, true)}
                  <div><span class="badge ${owned > 0 ? "badge-warn" : "badge-ok"}">${owned > 0 ? `Duplicate (own ${owned})` : "NEW"}</span></div>
                  <button type="button" class="primary btn-eco-claim-pick" data-card-id="${esc(card.id)}">Claim ${esc(card.name)}</button>
                </div>
              `;
            })
            .join("")}
        </div>
      </div>
    `;
  }

  const rev = uiState.reveal;
  if (!rev || !rev.result?.card) return "";
  const clues = rev.result.teaseClues || [];
  const stepIdx = rev.stepIndex;

  if (stepIdx < 3 && clues[stepIdx]) {
    const clue = clues[stepIdx];
    const durationSec = (rev.stepDurationMs / 1000).toFixed(rev.stepDurationMs < 1000 ? 1 : 0);
    return `
      <div class="eco-tease-stage" data-tease-step="${clue.step}">
        <div class="row" style="justify-content:space-between;">
          <strong>${esc(rev.sourceLabel)} — Stat Tease (${clue.step}/3 · ${durationSec}s each)</strong>
          <div class="row">
            <button type="button" id="btnEcoTeaseNext">Next Clue</button>
            <button type="button" id="btnEcoTeaseSkip" class="primary">Skip / Reveal Now</button>
          </div>
        </div>
        <div class="eco-tease-clue-box">
          <div class="eco-tease-step">Clue ${clue.step} of 3</div>
          <div class="eco-tease-label">${esc(clue.label)}</div>
          <div class="eco-tease-value">${esc(clue.value)}</div>
          <div class="eco-tease-progress">
            <div class="eco-tease-bar" data-tease-duration="${rev.stepDurationMs}"></div>
          </div>
        </div>
      </div>
    `;
  }

  const card = rev.result.card;
  const dupBadge = rev.isFreeTest
    ? `<span class="badge">Dev Free Test (not added)</span>`
    : rev.isDuplicate
      ? `<span class="badge badge-warn">Duplicate (now own x${rev.newCount})</span>`
      : `<span class="badge badge-ok">NEW! Added to Collection</span>`;

  return `
    <div class="eco-tease-stage">
      <div class="row" style="justify-content:space-between;">
        <strong>${esc(rev.sourceLabel)} — Card Revealed!</strong>
        <button type="button" id="btnEcoTeaseClose">Dismiss</button>
      </div>
      <div class="eco-reveal-card-wrap">
        ${renderCardVisual(card, styled, false)}
        <div class="row" style="justify-content:center;">
          ${dupBadge}
          <span class="badge">${esc(card.tier)}</span>
          <span class="badge">${esc(ECONOMY_POOL_LABELS[rev.result.effectivePool] || rev.result.effectivePool)} Pool</span>
        </div>
      </div>
    </div>
  `;
}

function animateActiveTeaseBar(container) {
  const bar = container.querySelector(".eco-tease-bar");
  if (!bar) return;
  const ms = Number(bar.dataset.teaseDuration || PACK_TEASE_STEP_MS);
  bar.style.transitionDuration = "0ms";
  bar.style.width = "0%";
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      bar.style.transitionDuration = `${ms}ms`;
      bar.style.width = "100%";
    });
  });
}

function buildReelHtml({ id, items, winIdx, labelFn, isJackpotFn = null }) {
  const repeats = 6;
  const repeated = [];
  for (let r = 0; r < repeats; r += 1) {
    for (let i = 0; i < items.length; i += 1) {
      repeated.push({ item: items[i], origIdx: i, copy: r });
    }
  }
  const targetCopy = 4;
  const targetIndex = targetCopy * items.length + winIdx;
  const slotWidth = 120; // 112px + 8px margin
  return {
    targetIndex,
    slotWidth,
    html: `
      <div class="eco-reel-window" id="${esc(id)}" data-target-index="${targetIndex}" data-slot-width="${slotWidth}">
        <div class="eco-reel-pointer"></div>
        <div class="eco-reel-track">
          ${repeated
            .map(({ item, origIdx, copy }) => {
              const isWinner = copy === targetCopy && origIdx === winIdx;
              const isJp = isJackpotFn ? isJackpotFn(item) : false;
              return `<div class="eco-reel-slot ${isJp ? "is-jackpot" : ""} ${isWinner ? "is-winner" : ""}">${labelFn(item)}</div>`;
            })
            .join("")}
        </div>
      </div>
    `,
  };
}

function triggerReelAnimation(container, id, animate) {
  const win = container.querySelector(`#${id}`);
  if (!win) return;
  const track = win.querySelector(".eco-reel-track");
  if (!track) return;
  const targetIdx = Number(win.dataset.targetIndex || 0);
  const slotWidth = Number(win.dataset.slotWidth || 120);
  const centerOffset = win.clientWidth / 2 - slotWidth / 2;
  const endX = -(targetIdx * slotWidth - centerOffset);

  if (!animate) {
    track.style.transition = "none";
    track.style.transform = `translateX(${endX}px)`;
    return;
  }

  track.style.transition = "none";
  track.style.transform = `translateX(0px)`;
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      track.style.transition = "transform 2.2s cubic-bezier(0.12, 0.78, 0.16, 1)";
      track.style.transform = `translateX(${endX}px)`;
    });
  });
}

// ---------- Sub-Tab 1: Packs & Rotating Store ----------

function renderPacksAndStoreHtml(ctx, eco, styled) {
  const packPool = getPoolForSection(eco, "packs");
  const storePool = getPoolForSection(eco, "store");
  const dayKey = ctx.devState.simulatedDayKey;
  const offers = getRotatingStoreOffers(dayKey, storePool, ctx.cardsData);
  const boughtToday = new Set(eco.storePurchases?.[dayKey] || []);

  const unopenedHtml =
    eco.unopenedPacks.length === 0
      ? `<div class="muted">No unopened packs. Earn packs from Matches, Daily Spin, or SBCs.</div>`
      : `
        <div class="eco-card-grid">
          ${eco.unopenedPacks
            .map((inst) => {
              const p = PACK_CATALOG[inst.packId];
              return `
                <div class="eco-item-box">
                  <div>
                    <div class="eco-item-title">${esc(p?.name || inst.packId)}</div>
                    <div class="muted">Pool: <strong>${esc(ECONOMY_POOL_LABELS[inst.pool] || inst.pool)}</strong>${p?.lockedPool ? " (Locked)" : ""} · ${esc(inst.source)}</div>
                  </div>
                  <button type="button" class="primary btn-eco-open-unopened" data-instance-id="${esc(inst.instanceId)}">Open Pack</button>
                </div>
              `;
            })
            .join("")}
        </div>
      `;

  const packStoreHtml = STORE_PACK_IDS.map((pid) => {
    const p = PACK_CATALOG[pid];
    const effectivePool = p.lockedPool || packPool;
    const canAfford = eco.keys >= p.costKeys && !eco.pendingPick;
    return `
      <div class="eco-item-box">
        <div>
          <div class="eco-item-title">${esc(p.name)}</div>
          <div class="muted">${esc(p.sourceNote)}</div>
          <div style="margin-top:4px;">
            <span class="badge">${esc(p.costKeys)} Key${p.costKeys === 1 ? "" : "s"}</span>
            <span class="badge ${p.lockedPool ? "badge-warn" : ""}">${esc(ECONOMY_POOL_LABELS[effectivePool] || effectivePool)}${p.lockedPool ? " Only" : ""}</span>
            ${p.isPlayerPick ? `<span class="badge">Pick 1/${p.offerCount}</span>` : ""}
          </div>
        </div>
        <button type="button" class="primary btn-eco-buy-pack" data-pack-id="${esc(pid)}" ${canAfford ? "" : "disabled"}>
          Buy &amp; Open (${p.costKeys}K)
        </button>
      </div>
    `;
  }).join("");

  const rotatingHtml = offers
    .map((offer) => {
      const bought = boughtToday.has(offer.offerId);
      const canBuy = !bought && eco.keys >= offer.costKeys;
      const ownedCount = eco.ownedCounts?.[offer.card.id] || 0;
      return `
        <div class="eco-item-box ${bought ? "is-bought" : ""}">
          <div class="muted"><strong>${esc(offer.label)}</strong> · ${offer.costKeys} Keys</div>
          ${renderCardVisual(offer.card, styled, true)}
          <div class="row" style="justify-content:space-between;">
            <span class="badge ${ownedCount > 0 ? "badge-warn" : "badge-ok"}">${ownedCount > 0 ? `Own x${ownedCount}` : "Unowned"}</span>
            <button type="button" class="primary btn-eco-buy-store" data-offer-id="${esc(offer.offerId)}" ${canBuy ? "" : "disabled"}>
              ${bought ? "Purchased" : `Unlock (${offer.costKeys}K)`}
            </button>
          </div>
        </div>
      `;
    })
    .join("");

  return `
    ${renderActiveRevealHtml(eco, styled)}
    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <h3 style="margin:0;">Unopened Packs (${eco.unopenedPacks.length})</h3>
        <label><input type="checkbox" id="chkEcoFastTease" ${uiState.fastTease ? "checked" : ""} /> Dev: Fast Tease (0.4s/step)</label>
      </div>
      ${unopenedHtml}
    </div>

    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;">Direct Key Packs</h3>
          <div class="muted">Consistent odds (collection never skews drops). <strong>Prime cards are SBC-only.</strong></div>
        </div>
        ${renderGenderToggleHtml({ id: "ecoPoolPacks", pool: packPool, label: "Pack Pool" })}
      </div>
      <div class="eco-card-grid">${packStoreHtml}</div>
    </div>

    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;">Key-Unlocked Rotating Store (${esc(dayKey)})</h3>
          <div class="muted">4 daily rotating non-Prime cards unlocked directly with Keys (2–5 Keys).</div>
        </div>
        ${renderGenderToggleHtml({ id: "ecoPoolStore", pool: storePool, label: "Store Pool" })}
      </div>
      <div class="eco-card-grid">${rotatingHtml}</div>
    </div>
  `;
}

// ---------- Sub-Tab 2: SBC Workbench ----------

function renderSbcsHtml(ctx, eco) {
  const sbcPool = getPoolForSection(eco, "sbcs");
  const dayKey = ctx.devState.simulatedDayKey;
  const catalog = getSbcCatalog(ctx.cardsData, dayKey, sbcPool);
  const categories = [
    ["all", "All"],
    ["standard_bin", "Standard Bin"],
    ["key_sbc", "Key SBCs"],
    ["era", "2 Eras"],
    ["daily", "Daily"],
    ["mixed_special", "Mixed GK/Cap"],
    ["prime_upgrade", "Prime Upgrade"],
    ["eusa", "EUSA"],
  ];

  const filteredSbcs = catalog.filter(
    (s) => uiState.sbcCategory === "all" || s.category === uiState.sbcCategory
  );
  let activeSbc =
    filteredSbcs.find((s) => s.id === uiState.activeSbcId) || filteredSbcs[0] || catalog[0];
  if (activeSbc && activeSbc.id !== uiState.activeSbcId) {
    uiState.activeSbcId = activeSbc.id;
    uiState.sbcSelectedIds = [];
  }

  const check = validateSbcSubmission({
    sbc: activeSbc,
    submittedCardIds: uiState.sbcSelectedIds,
    economyState: eco,
    cardsData: ctx.cardsData,
  });

  // Compute remaining owned counts after current selections
  const usedInSelection = {};
  for (const id of uiState.sbcSelectedIds) {
    usedInSelection[id] = (usedInSelection[id] || 0) + 1;
  }

  const q = uiState.sbcSearch.trim().toLowerCase();
  const ownedEntries = Object.entries(eco.ownedCounts || {})
    .filter(([, count]) => count > 0)
    .map(([id, count]) => ({
      card: ctx.cardsById.get(id),
      owned: count,
      used: usedInSelection[id] || 0,
    }))
    .filter(({ card }) => {
      if (!card) return false;
      if (uiState.sbcTierFilter !== "All" && card.tier !== uiState.sbcTierFilter) return false;
      if (q && !card.name.toLowerCase().includes(q) && !card.playerId.toLowerCase().includes(q)) return false;
      return true;
    })
    .sort((a, b) => a.card.name.localeCompare(b.card.name));

  const antiLoopInfo = activeSbc?.reward?.kind === "keys" ? verifyKeySbcAntiLoop(activeSbc) : null;

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <div class="row">
          ${categories
            .map(
              ([id, lbl]) =>
                `<button type="button" class="btn-eco-sbc-cat ${uiState.sbcCategory === id ? "tab-active" : ""}" data-cat="${esc(id)}">${esc(lbl)}</button>`
            )
            .join("")}
        </div>
        ${renderGenderToggleHtml({
          id: "ecoPoolSbcs",
          pool: sbcPool,
          locked: Boolean(activeSbc?.lockedPool),
          label: activeSbc?.category === "prime_upgrade" ? "Prime Pool" : "SBC Pool",
        })}
      </div>

      <div class="eco-sbc-layout">
        <div class="eco-sbc-list">
          ${filteredSbcs
            .slice(0, 80)
            .map((s) => {
              const done = !s.repeatable && Boolean(eco.completedSbcs?.[s.id]);
              return `
                <button type="button" class="eco-sbc-list-item ${s.id === activeSbc?.id ? "is-active" : ""} ${done ? "is-done" : ""}" data-sbc-id="${esc(s.id)}">
                  <div class="row" style="justify-content:space-between;width:100%;">
                    <strong>${esc(s.title)}</strong>
                    ${done ? `<span class="badge badge-ok">Done</span>` : `<span class="badge">${s.requiredCount} cards</span>`}
                  </div>
                  <div class="muted">${esc(s.categoryLabel)} → <strong>${esc(s.reward.label)}</strong>${s.lockedPool ? " · Mixed Only" : ""}</div>
                </button>
              `;
            })
            .join("")}
          ${filteredSbcs.length > 80 ? `<div class="muted">Showing first 80 of ${filteredSbcs.length}.</div>` : ""}
        </div>

        <div class="panel" style="margin:0;">
          <div class="row" style="justify-content:space-between;">
            <div>
              <h3 style="margin:0;">${esc(activeSbc.title)}</h3>
              <div class="muted">${esc(activeSbc.description)}</div>
            </div>
            <div>
              <span class="badge badge-ok">Reward: ${esc(activeSbc.reward.label)}</span>
              ${activeSbc.repeatable ? `<span class="badge">Repeatable</span>` : `<span class="badge badge-warn">Fixed / 1-Time</span>`}
              ${antiLoopInfo ? `<span class="badge ${antiLoopInfo.ok ? "badge-ok" : "badge-err"}">Anti-loop: ${antiLoopInfo.inputCount} in &gt; ${antiLoopInfo.maxOutputCards} out</span>` : ""}
            </div>
          </div>

          <ul class="eco-req-list">
            ${check.checks
              .map(
                (ch) =>
                  `<li class="${ch.pass ? "eco-req-pass" : "eco-req-fail"}">${ch.pass ? "✓" : "✗"} <strong>${esc(ch.label)}</strong> — ${esc(ch.detail)}</li>`
              )
              .join("")}
          </ul>

          <div><strong>Selected Slots (${uiState.sbcSelectedIds.length}/${activeSbc.requiredCount}):</strong></div>
          <div class="eco-selected-slots">
            ${uiState.sbcSelectedIds
              .map((cid, idx) => {
                const c = ctx.cardsById.get(cid);
                return `<span class="eco-slot-chip">${esc(c?.name || cid)} (${esc(c?.tier || "")}) <button type="button" class="btn-eco-sbc-rm" data-idx="${idx}" style="padding:0 5px;">×</button></span>`;
              })
              .join("")}
            ${Array.from({ length: Math.max(0, activeSbc.requiredCount - uiState.sbcSelectedIds.length) })
              .map(() => `<span class="eco-slot-empty">Empty Slot</span>`)
              .join("")}
          </div>

          <div class="row" style="margin-bottom:10px;">
            <button type="button" id="btnEcoSbcSubmit" class="primary" ${check.ok ? "" : "disabled"}>Submit SBC</button>
            <button type="button" id="btnEcoSbcAutoFill" ${check.locked ? "disabled" : ""}>Auto-Fill Valid (Dev)</button>
            <button type="button" id="btnEcoSbcClear">Clear</button>
          </div>

          <div class="row" style="margin-bottom:6px;">
            <input id="ecoSbcSearch" type="text" placeholder="Search owned fodder..." value="${esc(uiState.sbcSearch)}" />
            <select id="ecoSbcTierFilter">
              ${["All", "Career", "Prime", "EUSA", "Talisman", "Debut", "Hattrick Hero", "Iron Man", "Fresher", "Anchor", "Wall", "Immortal"]
                .map((t) => `<option value="${t}" ${uiState.sbcTierFilter === t ? "selected" : ""}>Tier: ${t}</option>`)
                .join("")}
            </select>
            <span class="muted">Accepts duplicates &amp; non-duplicates</span>
          </div>

          <div class="scroll-table" style="max-height:280px;">
            <table>
              <thead><tr><th>Player</th><th>Tier / Era</th><th>Apps / GPG / WR</th><th>Copies</th><th>Add</th></tr></thead>
              <tbody>
                ${ownedEntries
                  .slice(0, 80)
                  .map(({ card, owned, used }) => {
                    const avail = owned - used;
                    const canAdd = avail > 0 && uiState.sbcSelectedIds.length < activeSbc.requiredCount && !check.locked;
                    const eras = Array.isArray(card.seasons) && card.seasons.length > 0 ? card.seasons.join(", ") : card.season;
                    return `
                      <tr>
                        <td><strong>${esc(card.name)}</strong>${card.isGK ? ` <span class="badge badge-gk">GK</span>` : ""}${card.isCaptainCard ? ` <span class="badge badge-cap">Cap</span>` : ""}</td>
                        <td>${esc(card.tier)} · <span class="muted">${esc(eras)}</span></td>
                        <td>${esc(card.stats?.appearances ?? card.apps ?? 0)} / ${esc(card.stats?.gpg ?? "—")} / ${esc(card.stats?.winRate ?? "—")}%</td>
                        <td><span class="badge ${owned > 1 ? "badge-warn" : ""}">x${owned}${used > 0 ? ` (${used} used)` : ""}</span></td>
                        <td><button type="button" class="btn-eco-sbc-add" data-card-id="${esc(card.id)}" ${canAdd ? "" : "disabled"}>Add</button></td>
                      </tr>
                    `;
                  })
                  .join("") || `<tr><td colspan="5" class="muted">No matching owned cards. Use Dev Collection presets or open packs.</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  `;
}

// ---------- Sub-Tab 3: Daily Spin & Key Roulette ----------

function renderCasinoHtml(ctx, eco) {
  const dayKey = ctx.devState.simulatedDayKey;
  const canSpin = canClaimDailySpin(eco, dayKey);
  const claim = eco.dailySpinClaims?.[dayKey] || null;
  const evRed = computeKeyRouletteEV("red");
  const evGreen = computeKeyRouletteEV("green");

  const dailyWinIdx = uiState.dailySpinAnim?.tileIndex ?? 0;
  const dailyReel = buildReelHtml({
    id: "ecoDailyReel",
    items: DAILY_SPIN_TILES,
    winIdx: dailyWinIdx,
    labelFn: (t) => `<strong>${esc(t.label)}</strong>${t.isJackpot ? `<div class="muted">Jackpot</div>` : ""}`,
    isJackpotFn: (t) => t.isJackpot,
  });

  const lastR = uiState.rouletteResult;
  const simR = uiState.rouletteSim;
  const wagerValid = Number.isInteger(uiState.rouletteWager) && uiState.rouletteWager >= 1 && eco.keys >= uiState.rouletteWager;

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;">Daily Spin (${esc(dayKey)})</h3>
          <div class="muted">Free 1/day spin awarding bonus packs, with a rare <strong>+1 Key Jackpot</strong> tile (1/8 odds).</div>
        </div>
        <button type="button" id="btnEcoDailySpin" class="primary" ${canSpin ? "" : "disabled"}>
          ${canSpin ? "Spin Free Daily Wheel" : `Claimed: ${esc(claim?.label || "Done")}`}
        </button>
      </div>
      ${dailyReel.html}
      ${uiState.dailySpinAnim ? `<div class="alert"><strong>Daily Spin Result:</strong> Won <strong>${esc(uiState.dailySpinAnim.tile.label)}</strong>!${uiState.dailySpinAnim.tile.kind === "pack" ? " (Added to Unopened Packs)" : " (Added to Keys)"}</div>` : ""}
    </div>

    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <h3 style="margin:0;">Key Roulette — Key Sink (EV &lt; 1.0)</h3>
          <div class="muted">20 slots: <strong>9 Red</strong> (2x) · <strong>9 Black</strong> (2x) · <strong>2 Green</strong> (9x). Exact EV: <strong>${evRed.expectedReturn.toFixed(2)}</strong> (Red/Black) · <strong>${evGreen.expectedReturn.toFixed(2)}</strong> (Green).</div>
        </div>
        <span class="badge badge-ok">EV = 0.90 &lt; 1.00 Verified</span>
      </div>

      <div class="eco-roulette-strip">
        ${KEY_ROULETTE_CONFIG.slots
          .map(
            (color, idx) =>
              `<div class="eco-r-cell eco-r-${color} ${lastR && lastR.slotIndex === idx ? "is-hit" : ""}">${idx}</div>`
          )
          .join("")}
      </div>

      <div class="row">
        <label>Bet:
          <select id="ecoRouletteBet">
            <option value="red" ${uiState.rouletteBet === "red" ? "selected" : ""}>Red (9/20 · pays 2x · EV 0.90)</option>
            <option value="black" ${uiState.rouletteBet === "black" ? "selected" : ""}>Black (9/20 · pays 2x · EV 0.90)</option>
            <option value="green" ${uiState.rouletteBet === "green" ? "selected" : ""}>Green (2/20 · pays 9x · EV 0.90)</option>
          </select>
        </label>
        <label>Wager (Keys):
          <input id="ecoRouletteWager" type="number" min="1" step="1" value="${esc(uiState.rouletteWager)}" style="width:72px;" />
        </label>
        <button type="button" id="btnEcoRouletteSpin" class="primary" ${wagerValid ? "" : "disabled"}>Spin Roulette</button>
        <button type="button" id="btnEcoRouletteSim">Simulate 1,000 Spins (Check EV)</button>
      </div>

      ${lastR
        ? `<div class="alert ${lastR.won ? "" : "alert-err"}" style="margin-top:8px;">
            Landed on <strong>Slot #${lastR.slotIndex} (${esc(lastR.slot.toUpperCase())})</strong> —
            ${lastR.won ? `WIN! +${lastR.payout} Keys (net +${lastR.netKeys})` : `LOSS (${lastR.netKeys} Keys)`}
          </div>`
        : ""}

      ${simR
        ? `<div class="panel" style="margin-top:8px;margin-bottom:0;background:#fafafa;">
            <strong>1,000-Spin EV Check (${esc(simR.betType.toUpperCase())}):</strong>
            Wins ${simR.wins}/${simR.spins} (${(simR.winRate * 100).toFixed(1)}%) ·
            Returned ${simR.totalReturned}/${simR.totalWagered} Keys ·
            Net ${simR.netKeys >= 0 ? "+" : ""}${simR.netKeys} Keys ·
            <strong>Empirical EV = ${simR.empiricalEV.toFixed(4)}</strong> (Theoretical ${simR.theoreticalEV.toFixed(2)})
          </div>`
        : ""}
    </div>
  `;
}

// ---------- Sub-Tab 4: Deck Spin (5 Keys, Career Card) ----------

function ensureSampleDeckMatch(ctx) {
  if (uiState.sampleDeckMatch) return uiState.sampleDeckMatch;
  const all = ctx.cardsData?.cards || [];
  const specials = shuffleArray(all.filter((c) => c.tier !== "Career" && c.tier !== "Prime"), normalizeSeed(ctx.setup.seed) + 77).items;
  const picked = [];
  const seenPlayers = new Set();
  for (const c of specials) {
    if (seenPlayers.has(c.playerId)) continue;
    picked.push(c.id);
    seenPlayers.add(c.playerId);
    if (picked.length === 5) break;
  }
  uiState.sampleDeckMatch = {
    mode: "blind_draft",
    phase: "finished",
    initialDeckA: picked,
    initialDeckB: picked,
    rngState: normalizeSeed(ctx.setup.seed) + 99,
  };
  return uiState.sampleDeckMatch;
}

function renderDeckSpinHtml(ctx, eco, styled) {
  const realMatch =
    ctx.matchState && ctx.matchState.mode === "blind_draft" && ctx.matchState.phase === "finished"
      ? ctx.matchState
      : null;
  const activeMatch = realMatch || ensureSampleDeckMatch(ctx);
  const draftedCards = activeMatch.initialDeckA.map((id) => ctx.cardsById.get(id)).filter(Boolean);
  const careerCandidates = draftedCards.map((c) => {
    if (c.tier === "Career") return c;
    return ctx.cardsData.cards.find((x) => x.playerId === c.playerId && x.tier === "Career") || c;
  });

  const winIdx = uiState.deckSpinAnim?.winningIndex ?? 0;
  const deckReel = buildReelHtml({
    id: "ecoDeckSpinReel",
    items: careerCandidates,
    winIdx,
    labelFn: (c) => `<strong>${esc(c.name)}</strong><div class="muted">${esc(c.tier)}</div>`,
  });

  const canAfford = eco.keys >= DECK_SPIN_COST_KEYS;

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <h3 style="margin:0;">Blind Draft Deck Spin (${DECK_SPIN_COST_KEYS} Keys — Career Card)</h3>
          <div class="muted">Awards 1 random player's <strong>Career</strong> card from the drafted deck (never special/Talisman/Prime versions). Source: <strong>${realMatch ? "Your last finished Blind Draft match" : "Sample Blind Draft deck (with non-Career cards)"}</strong></div>
        </div>
        <div class="row">
          <button type="button" id="btnEcoGenSampleDeck">New Sample Deck</button>
          <button type="button" id="btnEcoDeckSpin" class="primary" ${canAfford ? "" : "disabled"}>Spin (${DECK_SPIN_COST_KEYS} Keys)</button>
          <button type="button" id="btnEcoDeckSpinFree">Dev Free Spin</button>
        </div>
      </div>

      <div class="muted" style="margin-bottom:6px;">
        Drafted deck → Career mapping:
        ${draftedCards
          .map((d, i) => `<span class="badge">${esc(d.name)} [${esc(d.tier)} → <strong>${esc(careerCandidates[i]?.tier || "Career")}</strong>]</span>`)
          .join(" ")}
      </div>

      ${deckReel.html}

      ${uiState.deckSpinAnim?.rewardCard
        ? `<div class="eco-reveal-card-wrap">
            ${renderCardVisual(uiState.deckSpinAnim.rewardCard, styled, false)}
            <div class="row">
              <span class="badge badge-ok">Claimed ${esc(uiState.deckSpinAnim.rewardCard.name)} (${esc(uiState.deckSpinAnim.rewardCard.tier)})</span>
              <span class="badge">${uiState.deckSpinAnim.costKeys === 0 ? "Dev Free Spin" : `Paid ${uiState.deckSpinAnim.costKeys} Keys`}</span>
              <span class="badge ${uiState.deckSpinAnim.isDuplicate ? "badge-warn" : "badge-ok"}">${uiState.deckSpinAnim.isDuplicate ? `Duplicate (x${uiState.deckSpinAnim.newCount})` : "NEW!"}</span>
            </div>
          </div>`
        : ""}
    </div>
  `;
}

// ---------- Sub-Tab 5: Dev Free Pack Tester ----------

function renderDevTesterHtml(ctx, eco, styled) {
  const pool = getPoolForSection(eco, "devTester");
  const pack = PACK_CATALOG[uiState.devPackId] || PACK_CATALOG.regular_single;
  const report = uiState.devSimReport;

  return `
    ${renderActiveRevealHtml(eco, styled)}
    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:10px;">
        <div>
          <h3 style="margin:0;">Dev Free Pack Tester (Zero Keys Spent)</h3>
          <div class="muted">Test 4s sequential stat-tease animations and verify drop odds + <strong>0 Prime pulls</strong>.</div>
        </div>
        ${renderGenderToggleHtml({
          id: "ecoPoolDev",
          pool,
          locked: Boolean(pack.lockedPool),
          label: "Test Pool",
        })}
      </div>

      <div class="row" style="margin-bottom:10px;">
        <label>Pack Type:
          <select id="ecoDevPackSelect">
            ${PACK_ORDER.map((id) => {
              const p = PACK_CATALOG[id];
              return `<option value="${esc(id)}" ${uiState.devPackId === id ? "selected" : ""}>${esc(p.name)}${p.lockedPool ? " [Mixed Only]" : ""}</option>`;
            }).join("")}
          </select>
        </label>
        <label><input type="checkbox" id="chkEcoFastTeaseDev" ${uiState.fastTease ? "checked" : ""} /> Fast Tease (0.4s/step)</label>
        <button type="button" id="btnEcoDevOpenOne" class="primary">Open 1 Free Pack (Stat Tease)</button>
        <button type="button" id="btnEcoDevSim100">Simulate 100</button>
        <button type="button" id="btnEcoDevSim1000">Simulate 1,000</button>
      </div>

      ${report
        ? `<div class="panel" style="margin:0;background:#fafafa;">
            <div class="row" style="margin-bottom:8px;">
              <strong>${esc(report.pack.name)} — ${report.count} Simulated Opens (${esc(ECONOMY_POOL_LABELS[report.effectivePool] || report.effectivePool)} Pool)</strong>
              <span class="badge ${report.primeCount === 0 ? "badge-ok" : "badge-err"}">Prime Pulls: ${report.primeCount}</span>
              <span class="badge">GK: ${report.gkCount}</span>
              <span class="badge">Captains: ${report.captainCount}</span>
              <span class="badge">Open ${report.genderCounts.Open} / Female ${report.genderCounts.Female}</span>
              <span class="badge">Sim Dup Rate: ${(report.duplicateRate * 100).toFixed(1)}%</span>
            </div>
            <table>
              <thead><tr><th>Tier</th><th>Pulls</th><th>Share</th></tr></thead>
              <tbody>
                ${Object.entries(report.tierCounts)
                  .sort((a, b) => b[1] - a[1])
                  .map(
                    ([tier, cnt]) =>
                      `<tr><td>${esc(tier)}</td><td>${cnt}</td><td>${((cnt / report.count) * 100).toFixed(1)}%</td></tr>`
                  )
                  .join("")}
              </tbody>
            </table>
          </div>`
        : ""}
    </div>
  `;
}

// ---------- Main Export ----------

export function renderEconomyTab(container, ctx) {
  const eco = ctx.economyState;
  const styled = getStyledCardsEnabled();
  const subTabs = [
    ["packs", "Packs & Store"],
    ["sbcs", "SBCs"],
    ["casino", "Daily Spin & Roulette"],
    ["deckspin", `Deck Spin (${DECK_SPIN_COST_KEYS}K)`],
    ["devtester", "Dev Free Pack Tester"],
  ];

  let bodyHtml = "";
  if (uiState.subTab === "packs") bodyHtml = renderPacksAndStoreHtml(ctx, eco, styled);
  else if (uiState.subTab === "sbcs") bodyHtml = renderSbcsHtml(ctx, eco);
  else if (uiState.subTab === "casino") bodyHtml = renderCasinoHtml(ctx, eco);
  else if (uiState.subTab === "deckspin") bodyHtml = renderDeckSpinHtml(ctx, eco, styled);
  else if (uiState.subTab === "devtester") bodyHtml = renderDevTesterHtml(ctx, eco, styled);

  const statusHtml = uiState.statusMsg
    ? `<div class="alert ${uiState.statusTone === "err" ? "alert-err" : ""}">${esc(uiState.statusMsg)}</div>`
    : "";

  container.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:8px;">
        <div>
          <h2 style="margin:0;">Economy, Packs &amp; SBCs (Zero Coins — Keys Only)</h2>
          <div class="muted">Keys: <strong>${eco.keys}</strong> · Unopened Packs: <strong>${eco.unopenedPacks.length}</strong> · Owned Copies: <strong>${Object.values(eco.ownedCounts).reduce((a, b) => a + b, 0)}</strong> (${Object.keys(eco.ownedCounts).length} unique)</div>
        </div>
        <div class="eco-subtabs" style="margin:0;">
          ${subTabs
            .map(
              ([id, lbl]) =>
                `<button type="button" class="btn-eco-subtab ${uiState.subTab === id ? "eco-subtab-active" : ""}" data-subtab="${esc(id)}">${esc(lbl)}</button>`
            )
            .join("")}
        </div>
      </div>
    </div>
    ${statusHtml}
    ${bodyHtml}
  `;

  animateActiveTeaseBar(container);
  if (uiState.dailySpinAnim) {
    triggerReelAnimation(container, "ecoDailyReel", uiState.dailySpinAnim.spinning);
    uiState.dailySpinAnim.spinning = false;
  }
  if (uiState.deckSpinAnim) {
    triggerReelAnimation(container, "ecoDeckSpinReel", uiState.deckSpinAnim.spinning);
    uiState.deckSpinAnim.spinning = false;
  }

  const updateEco = (nextEco, logMsg = null) => {
    ctx.setEconomyState(nextEco, logMsg);
  };

  // Sub-tab navigation
  container.querySelectorAll(".btn-eco-subtab").forEach((btn) => {
    btn.addEventListener("click", () => {
      clearTeaseTimer();
      uiState.subTab = btn.dataset.subtab;
      uiState.statusMsg = "";
      ctx.onRender();
    });
  });

  // Fast tease toggle
  for (const id of ["chkEcoFastTease", "chkEcoFastTeaseDev"]) {
    container.querySelector(`#${id}`)?.addEventListener("change", (e) => {
      uiState.fastTease = e.target.checked;
    });
  }

  // Reveal controls
  container.querySelector("#btnEcoTeaseNext")?.addEventListener("click", () => {
    if (!uiState.reveal) return;
    uiState.reveal.stepIndex = Math.min(3, uiState.reveal.stepIndex + 1);
    ctx.onRender();
    if (uiState.reveal.stepIndex < 3) scheduleNextTeaseStep(ctx.onRender);
    else clearTeaseTimer();
  });
  container.querySelector("#btnEcoTeaseSkip")?.addEventListener("click", () => {
    clearTeaseTimer();
    if (uiState.reveal) uiState.reveal.stepIndex = 3;
    ctx.onRender();
  });
  container.querySelector("#btnEcoTeaseClose")?.addEventListener("click", () => {
    clearTeaseTimer();
    uiState.reveal = null;
    ctx.onRender();
  });

  // Player Pick claim
  container.querySelectorAll(".btn-eco-claim-pick").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        const res = claimPlayerPick({ economyState: ctx.economyState, chosenCardId: btn.dataset.cardId });
        setStatus(`Claimed ${res.card.name} (${res.card.tier})${res.isDuplicate ? ` — Duplicate x${res.newCount}` : " — NEW!"}`);
        updateEco(res.economyState, `Player Pick: ${res.card.name}`);
      } catch (err) {
        setStatus(err.message, "err");
        ctx.onRender();
      }
    });
  });

  // Gender toggles
  const bindSectionToggle = (elId, section) => {
    const el = container.querySelector(`#${elId}`);
    if (!el) return;
    bindGenderToggle(el, (nextPool) => {
      saveSectionPool(section, nextPool);
      updateEco(setSectionPool(ctx.economyState, section, nextPool));
    });
  };
  bindSectionToggle("ecoPoolPacks", "packs");
  bindSectionToggle("ecoPoolStore", "store");
  bindSectionToggle("ecoPoolSbcs", "sbcs");
  bindSectionToggle("ecoPoolDev", "devTester");

  // Buy & Open pack
  container.querySelectorAll(".btn-eco-buy-pack").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        const packId = btn.dataset.packId;
        const pool = getPoolForSection(ctx.economyState, "packs");
        const res = buyAndOpenPack({
          economyState: ctx.economyState,
          packId,
          pool,
          cardsData: ctx.cardsData,
          rngState: (ctx.economyState.rngState + Date.now()) >>> 0,
        });
        updateEco(res.economyState, `Bought ${res.result.pack.name} (-${res.result.pack.costKeys}K)`);
        if (!res.result.isPlayerPick) {
          startTeaseReveal(res.result, {
            sourceLabel: res.result.pack.name,
            isDuplicate: res.isDuplicate,
            newCount: res.newCount,
          }, ctx.onRender);
        }
      } catch (err) {
        setStatus(err.message, "err");
        ctx.onRender();
      }
    });
  });

  // Open unopened pack
  container.querySelectorAll(".btn-eco-open-unopened").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        const res = openUnopenedPack({
          economyState: ctx.economyState,
          instanceId: btn.dataset.instanceId,
          cardsData: ctx.cardsData,
          rngState: (ctx.economyState.rngState + Date.now()) >>> 0,
        });
        updateEco(res.economyState, `Opened ${res.result.pack.name}`);
        if (!res.result.isPlayerPick) {
          startTeaseReveal(res.result, {
            sourceLabel: res.result.pack.name,
            isDuplicate: res.isDuplicate,
            newCount: res.newCount,
          }, ctx.onRender);
        }
      } catch (err) {
        setStatus(err.message, "err");
        ctx.onRender();
      }
    });
  });

  // Rotating Store purchase
  container.querySelectorAll(".btn-eco-buy-store").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        const pool = getPoolForSection(ctx.economyState, "store");
        const res = purchaseStoreOffer({
          economyState: ctx.economyState,
          dayKey: ctx.devState.simulatedDayKey,
          offerId: btn.dataset.offerId,
          pool,
          cardsData: ctx.cardsData,
        });
        setStatus(`Unlocked ${res.offer.card.name} (${res.offer.card.tier}) for ${res.offer.costKeys} Keys!`);
        updateEco(res.economyState, `Store: ${res.offer.card.name} (-${res.offer.costKeys}K)`);
      } catch (err) {
        setStatus(err.message, "err");
        ctx.onRender();
      }
    });
  });

  // SBC controls
  container.querySelectorAll(".btn-eco-sbc-cat").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.sbcCategory = btn.dataset.cat;
      uiState.sbcSelectedIds = [];
      ctx.onRender();
    });
  });
  container.querySelectorAll(".eco-sbc-list-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.activeSbcId = btn.dataset.sbcId;
      uiState.sbcSelectedIds = [];
      ctx.onRender();
    });
  });
  container.querySelectorAll(".btn-eco-sbc-add").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.sbcSelectedIds.push(btn.dataset.cardId);
      ctx.onRender();
    });
  });
  container.querySelectorAll(".btn-eco-sbc-rm").forEach((btn) => {
    btn.addEventListener("click", () => {
      uiState.sbcSelectedIds.splice(Number(btn.dataset.idx), 1);
      ctx.onRender();
    });
  });
  container.querySelector("#btnEcoSbcClear")?.addEventListener("click", () => {
    uiState.sbcSelectedIds = [];
    ctx.onRender();
  });
  container.querySelector("#ecoSbcSearch")?.addEventListener("input", (e) => {
    uiState.sbcSearch = e.target.value;
    ctx.onRender();
    const inp = document.getElementById("ecoSbcSearch");
    if (inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
  });
  container.querySelector("#ecoSbcTierFilter")?.addEventListener("change", (e) => {
    uiState.sbcTierFilter = e.target.value;
    ctx.onRender();
  });
  container.querySelector("#btnEcoSbcAutoFill")?.addEventListener("click", () => {
    const sbcPool = getPoolForSection(ctx.economyState, "sbcs");
    const sbc = getSbcCatalog(ctx.cardsData, ctx.devState.simulatedDayKey, sbcPool).find((s) => s.id === uiState.activeSbcId);
    const auto = findAutoFillSbcCards({ sbc, economyState: ctx.economyState, cardsData: ctx.cardsData });
    if (!auto) {
      setStatus("Current owned collection cannot auto-fill a valid submission for this SBC.", "err");
    } else {
      uiState.sbcSelectedIds = auto;
      setStatus(`Auto-filled ${auto.length} valid cards for "${sbc.title}".`);
    }
    ctx.onRender();
  });
  container.querySelector("#btnEcoSbcSubmit")?.addEventListener("click", () => {
    try {
      const sbcPool = getPoolForSection(ctx.economyState, "sbcs");
      const sbc = getSbcCatalog(ctx.cardsData, ctx.devState.simulatedDayKey, sbcPool).find((s) => s.id === uiState.activeSbcId);
      const res = completeSbc({
        sbc,
        submittedCardIds: uiState.sbcSelectedIds,
        economyState: ctx.economyState,
        cardsData: ctx.cardsData,
        dayKey: ctx.devState.simulatedDayKey,
        pool: sbcPool,
      });
      uiState.sbcSelectedIds = [];
      setStatus(`Completed "${sbc.title}" → Reward: ${res.reward.label}!`);
      updateEco(res.economyState, `SBC Complete: ${sbc.title} -> ${res.reward.label}`);
    } catch (err) {
      setStatus(err.message, "err");
      ctx.onRender();
    }
  });

  // Daily Spin
  container.querySelector("#btnEcoDailySpin")?.addEventListener("click", () => {
    try {
      const pool = getPoolForSection(ctx.economyState, "packs");
      const res = spinDailyWheel({
        economyState: ctx.economyState,
        dayKey: ctx.devState.simulatedDayKey,
        pool,
        rngState: (ctx.economyState.rngState + Date.now()) >>> 0,
      });
      uiState.dailySpinAnim = { tile: res.tile, tileIndex: res.tileIndex, spinning: true };
      setStatus(`Daily Spin landed on: ${res.tile.label}!`);
      updateEco(res.economyState, `Daily Spin: ${res.tile.label}`);
    } catch (err) {
      setStatus(err.message, "err");
      ctx.onRender();
    }
  });

  // Key Roulette
  container.querySelector("#ecoRouletteBet")?.addEventListener("change", (e) => {
    uiState.rouletteBet = e.target.value;
    ctx.onRender();
  });
  container.querySelector("#ecoRouletteWager")?.addEventListener("change", (e) => {
    uiState.rouletteWager = Math.max(1, Math.floor(Number(e.target.value) || 1));
    ctx.onRender();
  });
  container.querySelector("#btnEcoRouletteSpin")?.addEventListener("click", () => {
    try {
      const res = spinKeyRoulette({
        economyState: ctx.economyState,
        betType: uiState.rouletteBet,
        wager: uiState.rouletteWager,
        rngState: (ctx.economyState.rngState + Date.now()) >>> 0,
      });
      uiState.rouletteResult = res;
      updateEco(res.economyState, `Roulette (${res.betType} ${res.wager}K): ${res.won ? `+${res.netKeys}K` : `${res.netKeys}K`}`);
    } catch (err) {
      setStatus(err.message, "err");
      ctx.onRender();
    }
  });
  container.querySelector("#btnEcoRouletteSim")?.addEventListener("click", () => {
    uiState.rouletteSim = simulateKeyRoulette({
      betType: uiState.rouletteBet,
      spins: 1000,
      seed: (Date.now() & 0xffffffff) >>> 0,
    });
    ctx.onRender();
  });

  // Deck Spin
  container.querySelector("#btnEcoGenSampleDeck")?.addEventListener("click", () => {
    uiState.sampleDeckMatch = null;
    uiState.deckSpinAnim = null;
    ensureSampleDeckMatch(ctx);
    ctx.onRender();
  });
  const runDeckSpin = (freeDevMode) => {
    try {
      const realMatch =
        ctx.matchState && ctx.matchState.mode === "blind_draft" && ctx.matchState.phase === "finished"
          ? ctx.matchState
          : null;
      const match = realMatch || ensureSampleDeckMatch(ctx);
      const res = executeDeckSpin({
        matchState: match,
        player: "A",
        cardsData: ctx.cardsData,
        economyState: ctx.economyState,
        rngState: (ctx.economyState.rngState + Date.now()) >>> 0,
        freeDevMode,
      });
      uiState.deckSpinAnim = { ...res, spinning: true };
      setStatus(`Deck Spin claimed ${res.rewardCard.name} (${res.rewardCard.tier})!`);
      updateEco(res.economyState, `Deck Spin: ${res.rewardCard.name} (${freeDevMode ? "Free" : "-5K"})`);
    } catch (err) {
      setStatus(err.message, "err");
      ctx.onRender();
    }
  };
  container.querySelector("#btnEcoDeckSpin")?.addEventListener("click", () => runDeckSpin(false));
  container.querySelector("#btnEcoDeckSpinFree")?.addEventListener("click", () => runDeckSpin(true));

  // Dev Free Pack Tester
  container.querySelector("#ecoDevPackSelect")?.addEventListener("change", (e) => {
    uiState.devPackId = e.target.value;
    ctx.onRender();
  });
  container.querySelector("#btnEcoDevOpenOne")?.addEventListener("click", () => {
    try {
      const pool = getPoolForSection(ctx.economyState, "devTester");
      const res = openPack({
        packId: uiState.devPackId,
        pool,
        cardsData: ctx.cardsData,
        rngState: (Date.now() & 0xffffffff) >>> 0,
      });
      if (res.isPlayerPick) {
        // Wrap as temporary non-persistent tease for the first candidate
        setStatus(`Free Tester drew Player Pick (${res.candidates.map((c) => `${c.name} [${c.tier}]`).join(", ")}). Showing tease for #1.`);
        startTeaseReveal({ ...res, card: res.candidates[0], teaseClues: buildPackTeaseClues(res.candidates[0], ctx.cardsData) }, {
          sourceLabel: `DEV TEST: ${res.pack.name}`,
          isFreeTest: true,
        }, ctx.onRender);
      } else {
        startTeaseReveal(res, {
          sourceLabel: `DEV TEST: ${res.pack.name}`,
          isFreeTest: true,
        }, ctx.onRender);
      }
    } catch (err) {
      setStatus(err.message, "err");
      ctx.onRender();
    }
  });
  const runDevSim = (count) => {
    const pool = getPoolForSection(ctx.economyState, "devTester");
    uiState.devSimReport = simulatePackBatch({
      packId: uiState.devPackId,
      pool,
      count,
      cardsData: ctx.cardsData,
      ownedCounts: ctx.economyState.ownedCounts,
      seed: (Date.now() & 0xffffffff) >>> 0,
    });
    ctx.onRender();
  };
  container.querySelector("#btnEcoDevSim100")?.addEventListener("click", () => runDevSim(100));
  container.querySelector("#btnEcoDevSim1000")?.addEventListener("click", () => runDevSim(1000));
}

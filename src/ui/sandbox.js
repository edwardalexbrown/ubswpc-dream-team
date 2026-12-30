import {
  DEFAULT_CONFIG,
  mergeConfig,
  normalizeSeed,
  shuffleArray,
  getCardChemistryOverview,
  evaluatePairLink,
  filterPool,
  sanitizeCard,
  createBlindDraftState,
  pickDraftCandidate,
  autoDraftDeck,
  validateClubSquadDeck,
  validateClubSquadCompDeck,
  drawFromClubSquadCompDeck,
  indexCards,
  createMatch,
  setDeckOrder,
  lockDeckOrder,
  choosePowerUp,
  chooseCategory,
  playCard,
  getPublicMatchView,
  getDeckSpinCandidates,
  spinDeckReward,
  executeDeckSpin,
  DECK_SPIN_COST_KEYS,
  POWERUP_CATALOG,
  getPowerUpDef,
  canActivatePowerUp,
  activatePowerUp,
  resolveTimeoutCategory,
  resolveOneFiveTeamPick,
  dealMatchPowerUps,
  createCampaignARun,
  createEconomyState,
  grantKeys,
  addUnopenedPack,
  getOwnedCardIds,
  stepAiTurn,
  formatDayKey,
} from "../engine/index.js";
import { runEngineTests } from "../engine/tests.js";
import { LAB_TIERS } from "./card-renderer.js";
import { renderCardLabTab } from "./card-lab.js";
import { renderStarting7Tab } from "./starting7.js";
import { renderCollectionTab } from "./collection.js";
import { renderEconomyTab } from "./economy.js";
import {
  renderBattleMobileTab,
  renderDraftOfferCardHtml,
  renderDraftPickedDeckHtml,
  renderPubDraftPhoneHtml,
  applyLockedPowerUp,
  setLockedPowerUpA,
  setHapticsEnabled,
  preloadAllPowerUpIconsIdle,
} from "./battle-mobile.js";
import { getStyledCardsEnabled } from "./card-designs.js";
import {
  renderDevInventoryBar,
  renderCampaignATab,
  renderCampaignBTab,
  renderCampaignCTab,
} from "./campaigns.js";

const appState = {
  cardsData: null,
  chemistryData: null,
  cardsById: new Map(),
  statMeta: {},
  activeTab: "play",
  fullscreenPlay: false,
  playLaunchOpts: null,
  setup: {
    mode: "blind_draft",
    deckSize: 7,
    pool: "Open",
    aiDifficulty: "club_knowledge",
    seed: String(Math.floor(Math.random() * 1e9)),
    lockedPowerUpA: "",
    revealOwnStats: false,
    peekAiHand: false,
    tier1Pct: 5,
    tier2Pct: 10,
    tier3Pct: 15,
    captainAuraTiers: 1,
    collectionSim: "full", // "full" | "25" | "15"
  },
  phase: "setup", // "setup" | "blind_draft" | "club_squad" | "match"
  draftState: null,
  aiDeckIds: [],
  squadState: {
    ownedIds: [],
    selectedIds: [],
    search: "",
    tierFilter: "All",
  },
  matchState: null,
  arrangeSelectedId: null,
  spinResult: null,
  inspector: {
    search: "",
    gender: "All",
    tier: "All",
    role: "All",
    season: "All",
    team: "All",
    sortKey: "name",
    sortDir: "asc",
    selectedCardId: null,
  },
  devState: {
    keys: 0,
    packs: { total: 0, campaign: 0, bonus: 0, consolation: 0 },
    exclusiveCards: [],
    rewardLog: [],
    simulatedDayKey: formatDayKey(new Date()),
    dailyClaims: {},
    ownedCardIds: [],
    collectionManagerOpen: false,
    collectionSearch: "",
    collectionTierFilter: "All",
  },
  economyState: createEconomyState({ keys: 0, rngState: 2026 }),
  campaignState: {
    poolA: "Mixed",
    seedA: String(Math.floor(Math.random() * 1e9)),
    runA: null,
    inspectSquadA: false,
    devSettingsAOpen: false,
    devSettingsA: {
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
      rarityPrimeCost: 4,
      rarityTalismanCost: 5,
      chemDrillCost: 3,
      benchUpgradeCost: 2,
      aiDifficultyOverride: "escalating",
      maxLives: 1,
    },
    tacticalSubOutId: "",
    tacticalSubInId: "",
    shopDrillPlayerA: "",
    shopDrillPlayerB: "",
    poolB: "Mixed",
    seedB: "2026",
    runB: null,
    seedC: "2026",
    runC: null,
  },
  testReport: null,
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getRuntimeConfig() {
  return mergeConfig({
    chemTierBoosts: {
      0: 0,
      1: Number(appState.setup.tier1Pct) / 100,
      2: Number(appState.setup.tier2Pct) / 100,
      3: Number(appState.setup.tier3Pct) / 100,
    },
    chemThresholds: {
      ...DEFAULT_CONFIG.chemThresholds,
    },
    captainAuraBonusTiers: Number(appState.setup.captainAuraTiers),
  });
}

function roleBadgesHtml(card) {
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

function formatStatVal(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return String(val);
}

function formatChemSummary(overview) {
  if (!overview) return "Chem 0/3 (+0%)";
  const pct = Math.round((overview.pct || 0) * 100);
  if ((overview.tier || 0) <= 0) return "Chem 0/3 (+0%)";
  const via = overview.partnerName ? ` · ${esc(overview.partnerName)}` : "";
  return `Chem ${overview.tier}/3 (+${pct}%${via})`;
}

function renderCardStatsBlock(card) {
  if (!card.stats) {
    return `<div class="muted">Stats hidden (toggle Dev "Reveal Own Hidden Stats" to inspect)</div>`;
  }
  const entries = Object.keys(appState.statMeta).map((k) => {
    const label = appState.statMeta[k].label;
    return `<span><code>${esc(k)}</code>: <strong>${esc(formatStatVal(card.stats[k]))}</strong> (${esc(label)})</span>`;
  });
  return `<div class="muted" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:3px 10px;margin-top:6px;">${entries.join("")}</div>`;
}

// ---------- Play vs AI Actions ----------

function startBlindDraftOrSquad() {
  const cfg = getRuntimeConfig();
  const seed = normalizeSeed(appState.setup.seed);
  const cards = appState.cardsData.cards;
  appState.spinResult = null;

  if (appState.setup.mode === "blind_draft") {
    const draft = createBlindDraftState({
      cards,
      pool: appState.setup.pool,
      deckSize: Number(appState.setup.deckSize),
      seed,
      config: cfg,
    });
    const aiDraft = autoDraftDeck({
      cards,
      pool: appState.setup.pool,
      deckSize: Number(appState.setup.deckSize),
      seed: seed + 997,
      config: cfg,
    });
    appState.draftState = draft;
    appState.aiDeckIds = aiDraft.deckIds;
    appState.phase = "blind_draft";
  } else {
    const allIds = cards.map((c) => c.id);
    let ownedIds = allIds;
    if (appState.setup.collectionSim === "25") {
      ownedIds = shuffleArray(allIds, seed + 41).items.slice(0, 25);
    } else if (appState.setup.collectionSim === "15") {
      ownedIds = shuffleArray(allIds, seed + 42).items.slice(0, 15);
    }
    appState.squadState = {
      ownedIds,
      selectedIds: [],
      search: "",
      tierFilter: "All",
    };
    appState.phase = "club_squad";
  }
  render();
}

function handleDraftPick(cardId) {
  const cfg = getRuntimeConfig();
  const next = pickDraftCandidate(appState.draftState, cardId, appState.cardsData.cards, cfg);
  appState.draftState = next;
  if (next.complete) {
    startMatchWithDecks(next.pickedIds, appState.aiDeckIds);
  } else {
    render();
  }
}

function handleAutoDraftRemaining() {
  const cfg = getRuntimeConfig();
  let d = appState.draftState;
  while (!d.complete) {
    const choice = d.currentOffer[0];
    d = pickDraftCandidate(d, choice, appState.cardsData.cards, cfg);
  }
  appState.draftState = d;
  startMatchWithDecks(d.pickedIds, appState.aiDeckIds);
}

function handleAutoPickClubSquad() {
  const cfg = getRuntimeConfig();
  const poolCards = filterPool(
    appState.squadState.ownedIds.map((id) => appState.cardsById.get(id)).filter(Boolean),
    appState.setup.pool
  );
  const picked = [];
  const seenPlayers = new Set();
  const shuffled = shuffleArray(poolCards, normalizeSeed(appState.setup.seed) + 123).items;
  for (const c of shuffled) {
    if (seenPlayers.has(c.playerId)) continue;
    picked.push(c.id);
    seenPlayers.add(c.playerId);
    if (picked.length === cfg.clubSquadCompDeckSize) break;
  }
  appState.squadState.selectedIds = picked;
  render();
}

function handleStartClubSquadMatch() {
  const cfg = getRuntimeConfig();
  const deckSize = Number(appState.setup.deckSize);
  const check = validateClubSquadCompDeck({
    compDeckCardIds: appState.squadState.selectedIds,
    ownedCardIds: appState.squadState.ownedIds,
    cardsById: appState.cardsById,
    pool: appState.setup.pool,
    config: cfg,
  });
  if (!check.ok) {
    alert(check.errors.join("\n"));
    return;
  }
  const drawn = drawFromClubSquadCompDeck({
    compDeckCardIds: appState.squadState.selectedIds,
    deckSize,
    seed: normalizeSeed(appState.setup.seed) + 555,
  });
  const aiDraft = autoDraftDeck({
    cards: appState.cardsData.cards,
    pool: appState.setup.pool,
    deckSize,
    seed: normalizeSeed(appState.setup.seed) + 997,
    config: cfg,
  });
  startMatchWithDecks(drawn.deckIds, aiDraft.deckIds);
}

function advanceAiIfNeeded(state) {
  let next = state;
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
      next = stepAiTurn(next, "B", appState.cardsData, appState.chemistryData, appState.setup.aiDifficulty);
      continue;
    }
    if (next.phase === "choose_powerup" && !next.powerUpPicks?.B) {
      next = stepAiTurn(next, "B", appState.cardsData, appState.chemistryData, appState.setup.aiDifficulty);
      continue;
    }
    if (next.phase === "choose_category" && next.currentRound.picker === "B") {
      next = stepAiTurn(next, "B", appState.cardsData, appState.chemistryData, appState.setup.aiDifficulty);
      continue;
    }
    if (
      next.phase === "select_cards" &&
      next.currentRound?.picks?.B === null &&
      !(next.currentRound?.picker === "A" && next.currentRound?.picks?.A === null)
    ) {
      next = stepAiTurn(next, "B", appState.cardsData, appState.chemistryData, appState.setup.aiDifficulty);
      continue;
    }
    break;
  }
  return next;
}

function startMatchWithDecks(deckA, deckB) {
  const cfg = getRuntimeConfig();
  let match = createMatch({
    mode: appState.setup.mode,
    deckSize: Number(appState.setup.deckSize),
    pool: appState.setup.pool,
    deckA,
    deckB,
    cardsData: appState.cardsData,
    chemistry: appState.chemistryData,
    seed: normalizeSeed(appState.setup.seed) + 333,
    config: cfg,
  });
  match = applyLockedPowerUp(match, appState.setup.lockedPowerUpA);
  match = advanceAiIfNeeded(match);
  appState.matchState = match;
  appState.arrangeSelectedId = null;
  appState.spinResult = null;
  appState.phase = "match";
  render();
}

function handleChooseCategory(statKey) {
  let next = chooseCategory(appState.matchState, "A", statKey);
  next = advanceAiIfNeeded(next);
  appState.matchState = next;
  render();
}

function handlePlayCard(cardId) {
  let next = playCard(appState.matchState, "A", cardId, appState.cardsData, appState.chemistryData);
  next = advanceAiIfNeeded(next);
  appState.matchState = next;
  render();
}

function handleDeckSpin(freeDevMode = false) {
  try {
    const res = executeDeckSpin({
      matchState: appState.matchState,
      player: "A",
      cardsData: appState.cardsData,
      economyState: appState.economyState,
      rngState: (appState.matchState.rngState + Date.now()) >>> 0,
      freeDevMode,
    });
    setEconomyState(res.economyState, `Deck Spin: ${res.rewardCard.name} (${res.rewardCard.tier}, ${freeDevMode ? "Free" : `-${DECK_SPIN_COST_KEYS}K`})`);
    appState.spinResult = res.rewardCard;
  } catch (err) {
    alert(err.message);
  }
  render();
}

// ---------- Rendering: Tab 1 (Play vs AI) ----------

function renderSetupPanel() {
  const s = appState.setup;
  return `
    <div class="panel">
      <h3>New Head-to-Head Match Setup</h3>
      <div class="row" style="margin-bottom:8px;">
        <label>Mode:
          <select id="cfgMode">
            <option value="blind_draft" ${s.mode === "blind_draft" ? "selected" : ""}>Blind Draft (Hidden Stats)</option>
            <option value="club_squad" ${s.mode === "club_squad" ? "selected" : ""}>Club Squad (Owned Collection >= 20)</option>
          </select>
        </label>
        <label>Match Length:
          <select id="cfgDeckSize">
            <option value="5" ${Number(s.deckSize) === 5 ? "selected" : ""}>5 Cards (Best of 5)</option>
            <option value="7" ${Number(s.deckSize) === 7 ? "selected" : ""}>7 Cards (Best of 7)</option>
          </select>
        </label>
        <label>Pool:
          <select id="cfgPool">
            <option value="Mixed" ${s.pool === "Mixed" ? "selected" : ""}>Mixed</option>
            <option value="Open" ${s.pool === "Open" ? "selected" : ""}>Men's (Open)</option>
            <option value="Female" ${s.pool === "Female" ? "selected" : ""}>Women's (Female)</option>
          </select>
        </label>
        <label>AI Difficulty:
          <select id="cfgAi">
            <option value="club_knowledge" ${s.aiDifficulty === "club_knowledge" ? "selected" : ""}>Club Knowledge</option>
            <option value="random" ${s.aiDifficulty === "random" ? "selected" : ""}>Random</option>
            <option value="optimal" ${s.aiDifficulty === "optimal" ? "selected" : ""}>Optimal</option>
          </select>
        </label>
        <label>Seed:
          <input id="cfgSeed" type="text" value="${esc(s.seed)}" style="width:90px;" />
        </label>
        ${s.mode === "club_squad" ? `
          <label>Simulated Collection:
            <select id="cfgColSim">
              <option value="full" ${s.collectionSim === "full" ? "selected" : ""}>Full Collection (${appState.cardsData?.cards?.length ?? "All"} Cards)</option>
              <option value="25" ${s.collectionSim === "25" ? "selected" : ""}>Random 25 Cards</option>
              <option value="15" ${s.collectionSim === "15" ? "selected" : ""}>Locked 15 Cards (&lt;20 Test)</option>
            </select>
          </label>` : ""}
      </div>

      <div class="row" style="margin-bottom:8px;">
        <label>Dev: Lock Power-Up:
          <select id="cfgLockPowerUp">
            <option value="" ${!s.lockedPowerUpA ? "selected" : ""}>Random (Default)</option>
            ${POWERUP_CATALOG.map((p) => `<option value="${esc(p.id)}" ${s.lockedPowerUpA === p.id ? "selected" : ""}>${esc(p.name)}</option>`).join("")}
          </select>
        </label>
        <label><input id="cfgRevealOwn" type="checkbox" ${s.revealOwnStats ? "checked" : ""} /> Dev: Reveal Own Hidden Stats</label>
        <label><input id="cfgPeekAi" type="checkbox" ${s.peekAiHand ? "checked" : ""} /> Dev: Peek AI Hand &amp; Stats</label>
        <button id="btnStartSetup" class="primary">${appState.phase === "setup" ? "Start" : "Restart"} ${s.mode === "blind_draft" ? "Blind Draft" : "Club Squad"}</button>
      </div>

      <details>
        <summary>Chemistry Balance Tuning (Playtest Knobs)</summary>
        <div class="row" style="margin-top:8px;">
          <label>Tier 1 %: <input id="cfgT1" type="number" step="1" min="0" max="50" value="${esc(s.tier1Pct)}" style="width:65px;" /></label>
          <label>Tier 2 %: <input id="cfgT2" type="number" step="1" min="0" max="50" value="${esc(s.tier2Pct)}" style="width:65px;" /></label>
          <label>Tier 3 %: <input id="cfgT3" type="number" step="1" min="0" max="50" value="${esc(s.tier3Pct)}" style="width:65px;" /></label>
          <label>Talisman Aura (+Pts): <input id="cfgCapAura" type="number" min="0" max="3" value="${esc(s.captainAuraTiers)}" style="width:65px;" /></label>
        </div>
      </details>
    </div>
  `;
}

function renderBlindDraftView() {
  const d = appState.draftState;
  const cfg = getRuntimeConfig();
  const styled = getStyledCardsEnabled();
  if (styled) {
    return renderPubDraftPhoneHtml({
      draft: d,
      cardsById: appState.cardsById,
      statMeta: appState.statMeta,
      chemistryData: appState.chemistryData,
      config: cfg,
      revealOwnStats: appState.setup.revealOwnStats,
      pickAttr: "data-card-id",
      pickBtnClass: "btn-draft-pick",
    });
  }

  const pickedCards = d.pickedIds.map((id) => appState.cardsById.get(id)).filter(Boolean);
  const offerCards = d.currentOffer.map((id) => appState.cardsById.get(id)).filter(Boolean);

  const offerHtml = offerCards
    .map((rawCard) => {
      const card = sanitizeCard(rawCard, { revealStats: appState.setup.revealOwnStats });
      const previewHand = [...pickedCards, rawCard];
      const overview = getCardChemistryOverview(rawCard, previewHand, appState.statMeta, appState.chemistryData, cfg);
      return `
        <div class="panel">
          <div><strong>${esc(card.name)}</strong></div>
          <div style="margin:4px 0;">${roleBadgesHtml(card)}</div>
          <div class="muted" style="margin:6px 0;">With drafted hand: ${formatChemSummary(overview)}</div>
          ${renderCardStatsBlock(card)}
          <div style="margin-top:8px;">
            <button class="primary btn-draft-pick" data-card-id="${esc(card.id)}">Draft Card</button>
          </div>
        </div>
      `;
    })
    .join("");

  const pickedHtml = pickedCards.length
    ? pickedCards
        .map((c) => {
          const ov = getCardChemistryOverview(c, pickedCards, appState.statMeta, appState.chemistryData, cfg);
          return `<li><strong>${esc(c.name)}</strong> ${roleBadgesHtml(c)} — <span class="muted">${formatChemSummary(ov)}</span></li>`;
        })
        .join("")
    : `<li class="muted">No cards drafted yet.</li>`;

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <h3>Blind Draft — Pick ${d.pickedIds.length + 1} of ${d.deckSize} (${esc(d.pool)} Pool)</h3>
      </div>
      <div class="muted">Stats are hidden during draft — use player names, tiers, seasons, GK/Captain tags, and chemistry previews.</div>
      <div class="grid-3" style="margin-top:10px;">${offerHtml}</div>
      <h4 style="margin-top:12px;">Your Drafted Deck (${pickedCards.length}/${d.deckSize})</h4>
      <ol>${pickedHtml}</ol>
    </div>
  `;
}

function renderClubSquadView() {
  const cfg = getRuntimeConfig();
  const s = appState.squadState;
  const deckSize = Number(appState.setup.deckSize);
  const compDeckSize = cfg.clubSquadCompDeckSize;
  const ownedCards = s.ownedIds.map((id) => appState.cardsById.get(id)).filter(Boolean);
  const poolOwned = filterPool(ownedCards, appState.setup.pool);
  const q = s.search.trim().toLowerCase();
  const filtered = poolOwned.filter((c) => {
    if (s.tierFilter !== "All" && c.tier !== s.tierFilter) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.season.toLowerCase().includes(q)) return false;
    return true;
  });

  const validation = validateClubSquadCompDeck({
    compDeckCardIds: s.selectedIds,
    ownedCardIds: s.ownedIds,
    cardsById: appState.cardsById,
    pool: appState.setup.pool,
    config: cfg,
  });

  const selectedCards = s.selectedIds.map((id) => appState.cardsById.get(id)).filter(Boolean);
  const selectedHtml = selectedCards
    .map((c) => {
      const ov = getCardChemistryOverview(c, selectedCards, appState.statMeta, appState.chemistryData, cfg);
      return `<li><strong>${esc(c.name)}</strong> ${roleBadgesHtml(c)} — <span class="muted">${formatChemSummary(ov)}</span> <button class="btn-squad-toggle" data-card-id="${esc(c.id)}">Remove</button></li>`;
    })
    .join("");

  const selectedPlayerIds = new Set(selectedCards.map((c) => c.playerId));
  const rowsHtml = filtered
    .slice(0, 120)
    .map((raw) => {
      const card = sanitizeCard(raw, { revealStats: appState.setup.revealOwnStats });
      const selected = s.selectedIds.includes(card.id);
      const samePlayerInSquad = !selected && selectedPlayerIds.has(card.playerId);
      return `
        <tr class="${selected ? "selected-row" : ""}">
          <td><strong>${esc(card.name)}</strong>${samePlayerInSquad ? ' <span class="badge badge-warn">Player in squad</span>' : ""}</td>
          <td>${roleBadgesHtml(card)}</td>
          <td>${card.stats ? `GPG ${formatStatVal(card.stats.gpg)} | WR ${formatStatVal(card.stats.winRate)}% | Conc ${formatStatVal(card.stats.concededPerGame)}` : '<span class="muted">Hidden</span>'}</td>
          <td><button class="btn-squad-toggle" data-card-id="${esc(card.id)}">${selected ? "Remove" : "Add"}</button></td>
        </tr>
      `;
    })
    .join("");

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <h3>Club Squad Comp Deck (${s.selectedIds.length}/${compDeckSize}) — Draws ${deckSize} for Match · Owned: ${s.ownedIds.length} (Eligible in ${esc(appState.setup.pool)}: ${poolOwned.length})</h3>
        <div class="row">
          <button id="btnAutoSquad">Auto-Pick 10-Card Comp Deck</button>
          <button id="btnStartSquadMatch" class="primary" ${validation.ok ? "" : "disabled"}>Draw ${deckSize} from 10 &amp; Start Match</button>
        </div>
      </div>

      ${validation.ok
        ? `<div class="badge badge-ok" style="margin:6px 0;">Comp Deck valid (${compDeckSize} unique players — ${deckSize} will be drawn at random)</div>`
        : `<div class="alert alert-err" style="margin:8px 0;">${validation.errors.map(esc).join("<br/>")}</div>`}

      <h4>Selected Comp Deck (10 Cards)</h4>
      <ol>${selectedHtml || '<li class="muted">None selected yet.</li>'}</ol>

      <div class="row" style="margin:10px 0;">
        <input id="squadSearch" type="text" placeholder="Search player or season..." value="${esc(s.search)}" />
        <select id="squadTierFilter">
          ${["All", ...LAB_TIERS]
            .map((t) => `<option value="${t}" ${s.tierFilter === t ? "selected" : ""}>Tier: ${t}</option>`)
            .join("")}
        </select>
        <span class="muted">Showing ${Math.min(filtered.length, 120)} of ${filtered.length} matching owned cards</span>
      </div>

      <div class="scroll-table" style="max-height:340px;">
        <table>
          <thead><tr><th>Player</th><th>Card Tags</th><th>Stats</th><th>Action</th></tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderMatchView() {
  const m = appState.matchState;
  const view = getPublicMatchView(m, "A", appState.cardsData, appState.chemistryData, {
    revealOwnStats: appState.setup.revealOwnStats,
    revealOpponent: appState.setup.peekAiHand,
  });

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

  if (view.phase === "arrange_deck") {
    const hand = view.ownHand || [];
    const edges = view.ownHandEdges || [];
    const summary = view.ownHandChemistrySummary || { totalTier: 0, maxPossibleTier: hand.length * 3 };
    const selId = appState.arrangeSelectedId && hand.some((c) => c.id === appState.arrangeSelectedId)
      ? appState.arrangeSelectedId
      : null;
    appState.arrangeSelectedId = selId;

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
          <div class="panel ${isSel ? "selected-row" : ""}" style="flex:1 1 0;min-width:135px;margin:0;border-color:${isSel ? "var(--accent)" : "var(--border)"};">
            <div><strong>${idx + 1}. ${esc(card.name)}</strong></div>
            <div style="margin:4px 0;">${roleBadgesHtml(card)}</div>
            <div>
              <span class="badge ${chem.tier >= 2 ? "badge-ok" : chem.tier === 1 ? "badge-warn" : ""}">Chem ${chem.tier}/3 (+${pct}%)</span>
              ${chem.talismanBonusPts > 0 ? `<span class="badge badge-cap">★ +${chem.talismanBonusPts}</span>` : ""}
            </div>
            <div class="muted" style="font-size:11px;margin-top:4px;">${esc(chem.reason)}</div>
            <div class="row" style="margin-top:6px;">
              <button class="btn-arrange-move" data-card-id="${esc(card.id)}" data-delta="-1" ${idx === 0 ? "disabled" : ""}>◀</button>
              <button class="btn-arrange-swap ${isSel ? "primary" : ""}" data-card-id="${esc(card.id)}">${isSel ? "Selected" : selId ? "Swap Here" : "Select"}</button>
              <button class="btn-arrange-move" data-card-id="${esc(card.id)}" data-delta="1" ${idx === hand.length - 1 ? "disabled" : ""}>▶</button>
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
            <strong>Pre-Battle Arrange (${esc(view.mode)} · Bo${view.deckSize} · ${esc(view.pool)})</strong>
            <span class="badge badge-ok">Total Chem: ${summary.totalTier}/${summary.maxPossibleTier}</span>
            <span class="badge">${view.arrangeLocks?.B ? "AI Ready" : "AI Arranging"}</span>
          </div>
          <button id="btnLockDeckOrder" class="primary">Lock Order &amp; Start Battle</button>
        </div>
        <div class="muted" style="margin-top:4px;">Arrange your straight-row hand before Round 1's category is drawn (stats stay hidden). Playing a card collapses left &amp; right neighbours together.</div>
        <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;align-items:stretch;">
          ${rowHtml}
        </div>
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
          <div class="panel" style="flex:1 1 240px;margin:0;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">
            <div>
              <div><strong>${esc(def.name)}</strong></div>
              <div style="margin:4px 0;display:flex;gap:4px;flex-wrap:wrap;">
                <span class="badge">${esc(def.turnScope)}</span>
                <span class="badge">${esc(def.categoryPhase)}</span>
              </div>
              <div class="muted" style="font-size:12px;">${esc(def.description)}</div>
            </div>
            <button type="button" class="primary btn-choose-powerup" data-powerup-id="${esc(pid)}">Choose ${esc(def.name)}</button>
          </div>
        `;
      })
      .join("");
    const handSummary = (view.ownHand || [])
      .map((c, idx) => `<span class="badge">${idx + 1}. ${esc(c.name)} (T${c.chemistry?.tier ?? 0})</span>`)
      .join(" ");
    return `
      <div class="panel">
        <div class="row" style="justify-content:space-between;">
          <div>
            <strong>Pre-Game Power-Up Draft (1 of 2 · 1 per match)</strong>
            <span class="badge">${view.opponentPowerUpPicked ? "AI Ready" : "AI Choosing"}</span>
          </div>
          <span class="muted">Bo${view.deckSize} · ${esc(view.pool)}</span>
        </div>
        <div class="muted" style="margin-top:4px;">Pick 1 of your 2 offered power-ups before Round 1's category is drawn.</div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:10px;">${offersHtml}</div>
        <div style="margin-top:10px;display:flex;flex-wrap:wrap;gap:4px;align-items:center;">
          <span class="muted" style="font-size:11px;">Arranged hand:</span> ${handSummary}
        </div>
      </div>
    `;
  }

  let roundBannerHtml = "";
  const pendingTimeoutA = view.currentRound?.pendingTimeout?.player === "A" && !view.currentRound.pendingTimeout.waiting;
  const pendingOneFiveA = view.currentRound?.pendingOneFiveTeam?.player === "A" && !view.currentRound.pendingOneFiveTeam.waiting;
  const catHidden = Boolean(view.currentRound?.categoryHidden);

  if (view.phase === "finished") {
    const outcomeText =
      view.winner === "A"
        ? "YOU WIN!"
        : view.winner === "B"
          ? "AI WINS"
          : "MATCH DRAWN";
    const spinCands = getDeckSpinCandidates(m, "A", appState.cardsData);
    roundBannerHtml = `
      <div class="panel">
        <h3>Match Finished — ${outcomeText} (Final Score: You ${view.score.A} – ${view.score.B} AI)</h3>
        <div class="row" style="margin-top:8px;">
          <button id="btnRematch" class="primary">Play Another Match</button>
          ${view.mode === "blind_draft" && spinCands.length > 0
            ? `<button id="btnDeckSpin" ${appState.devState.keys >= DECK_SPIN_COST_KEYS ? "" : "disabled"}>Deck Spin (${DECK_SPIN_COST_KEYS} Keys — Career Card)</button>
               <button id="btnDeckSpinFree">Dev Free Deck Spin (Career)</button>`
            : `<span class="muted">Deck Spin is available in Blind Draft mode only.</span>`}
        </div>
        ${appState.spinResult
          ? `<div class="alert" style="margin-top:8px;"><strong>Deck Spin Reward:</strong> You claimed <strong>${esc(appState.spinResult.name)}</strong> ${roleBadgesHtml(appState.spinResult)}</div>`
          : ""}
      </div>
    `;
  } else if (pendingTimeoutA) {
    const pt = view.currentRound.pendingTimeout;
    const optsHtml = (pt.options || []).map((sk) => {
      const meta = appState.statMeta[sk];
      return `<button class="primary btn-h2h-timeout" data-stat="${esc(sk)}">${esc(meta?.label || sk)} (${esc(meta?.bucket || "")})</button>`;
    }).join("");
    roundBannerHtml = `
      <div class="panel">
        <h3>Timeout — ${esc(appState.statMeta[pt.scrappedCategory]?.label || pt.scrappedCategory)} scrapped!</h3>
        <div class="muted" style="margin-bottom:8px;">AI's locked card stays locked face-down. Choose a fresh category:</div>
        <div class="row">${optsHtml}</div>
      </div>
    `;
  } else if (pendingOneFiveA) {
    const po = view.currentRound.pendingOneFiveTeam;
    const btnsHtml = (po.offerCardIds || []).map((cid) => {
      const c = appState.cardsById.get(cid);
      return `<button class="primary btn-h2h-onefive" data-card-id="${esc(cid)}">${esc(c?.name || cid)} (${esc(c?.tier || "")})</button>`;
    }).join("");
    roundBannerHtml = `
      <div class="panel">
        <h3>1.5s Team — Pick Replacement</h3>
        <div class="row">${btnsHtml}</div>
      </div>
    `;
  } else if (view.phase === "choose_category") {
    const optsHtml = view.currentRound.categoryOptions
      .map((statKey) => {
        const meta = appState.statMeta[statKey];
        const dirText = meta.direction === "lower" ? "Lower wins" : "Higher wins";
        return `<button class="primary btn-choose-cat" data-stat="${esc(statKey)}">${esc(meta.label)} (${esc(meta.bucket.toUpperCase())} · ${dirText})</button>`;
      })
      .join("");
    roundBannerHtml = `
      <div class="panel">
        <h3>Round ${view.resolvedRoundNumber} (Attempt #${view.attemptNumber}) — Your Turn to Pick Category</h3>
        <div class="muted" style="margin-bottom:8px;">Choose 1 of 2 cross-bucket categories before playing your card:</div>
        <div class="row">${optsHtml}</div>
      </div>
    `;
  } else {
    const cat = catHidden ? null : view.currentRound.category;
    const meta = cat ? appState.statMeta[cat] : null;
    const effDir = view.currentRound?.effectiveDirection || meta?.direction || "higher";
    const dirText = effDir === "lower" ? "Lower wins" : "Higher wins";
    const originText = view.currentRound.isTiebreaker
      ? `Tiebreaker Auto-Draw (${view.consecutiveDraws} consecutive draw${view.consecutiveDraws === 1 ? "" : "s"})`
      : view.currentRound.isAutoDraw
        ? "Neutral Final Round Auto-Draw"
        : `Picked by ${view.currentRound.picker === "A" ? "You" : "AI"}`;
    const bucketTxt = (view.currentRound?.categoryBucket || meta?.bucket || "attack").toUpperCase();

    roundBannerHtml = `
      <div class="panel">
        <h3>Round ${view.resolvedRoundNumber} (Attempt #${view.attemptNumber}) — Active Category: ${catHidden ? `${esc(bucketTxt)} Bucket (Stat Hidden · Empty Vessel)` : esc(meta?.label || cat)}</h3>
        <div>
          <span class="badge">${esc(bucketTxt)}</span>
          ${!catHidden ? `<span class="badge">${dirText}</span>` : ""}
          <span class="badge">${esc(originText)}</span>
          ${view.currentRound.reverseSocial ? `<span class="badge badge-warn">⇄ Reverse Social (N/A wins)</span>` : ""}
          ${view.currentRound.picks.B === "LOCKED" ? `<span class="badge badge-ok">AI card locked</span>` : ""}
        </div>
        ${view.currentRound.intel?.gameOfQuestions ? `<div class="alert" style="margin-top:6px;"><strong>Game of Questions:</strong> AI locked Battle Score <strong>${formatStatVal(view.currentRound.intel.gameOfQuestions.battleScore)}</strong> (Chem T${view.currentRound.intel.gameOfQuestions.chemTier})</div>` : ""}
        ${Array.isArray(view.currentRound.intel?.scoreSheet) ? `<div class="alert" style="margin-top:6px;"><strong>Score Sheet:</strong> ${view.currentRound.intel.scoreSheet.map((s) => `${esc(s.name)} (${esc(s.tier)}, T${s.chemTier})`).join(" · ")}</div>` : ""}
        ${view.currentRound.guaranteedWinnerMode
          ? `<div class="alert" style="margin-top:8px;"><strong>2-Draw Anti-Stall Active:</strong> This question is guaranteed to produce a definite winner!</div>`
          : ""}
        <div class="muted" style="margin-top:6px;">Select any remaining card from your hand below to resolve this round.</div>
      </div>
    `;
  }

  const powerUpBarHtml =
    view.phase === "choose_category" || view.phase === "select_cards"
      ? `
        <div class="panel">
          <div class="row" style="justify-content:space-between;">
            <strong>Power-Ups (${(view.ownPowerUps || []).length} yours · ${view.opponentPowerUpCount || 0} AI)</strong>
            <div class="row">
              ${(view.ownPowerUps || []).map((pid) => {
                const def = getPowerUpDef(pid);
                const chk = canActivatePowerUp(m, "A", pid, {}, appState.cardsData);
                return `<button class="btn-h2h-pu ${chk.ok ? "primary" : ""}" data-pu-id="${esc(pid)}" ${chk.ok ? "" : `disabled title="${esc(chk.reason || "")}"`}>${esc(def?.name || pid)}</button>`;
              }).join("") || '<span class="muted">None left</span>'}
            </div>
          </div>
        </div>
      `
      : "";

  const activeCat = catHidden ? null : view.currentRound?.category;
  const hasBucsPlayApp = Boolean(view.currentRound?.intel?.bucsPlayApp) && Boolean(activeCat);
  const chairmanSet = new Set(view.chairmanCardIds?.A || []);
  const ownEdges = view.ownHandEdges || [];
  const rowLinksSummary = ownEdges.length > 0
    ? ownEdges
        .map((e, i) => {
          const cls = e.pts >= 2 ? "badge-ok" : e.pts === 1 ? "badge-warn" : "";
          return `<span>${esc(view.ownHand[i]?.name)}</span> <span class="badge ${cls}" title="${esc(e.reason)}">+${e.pts}</span>`;
        })
        .join(" ") + ` <span>${esc(view.ownHand[view.ownHand.length - 1]?.name)}</span>`
    : "";

  const ownHandHtml = view.ownHand
    .map((card) => {
      const chem = card.activeChemistry || card.chemistry || card.chemistryOverview;
      const canPlay =
        view.phase === "select_cards" &&
        view.currentRound?.picks.A === null &&
        !pendingTimeoutA &&
        !pendingOneFiveA;
      const pct = Math.round((chem?.pct || 0) * 100);
      const chemLine = `<strong>Adjacency Chem:</strong> ${chem?.tier || 0}/3 (+${pct}%) ${chem?.partnerName ? `via <em>${esc(chem.partnerName)}</em>` : ""} <span class="muted">(${esc(chem?.reason || "No active link")})</span>`;

      const activeScoreLine =
        card.activeBattle && activeCat
          ? ` | <strong>${hasBucsPlayApp && !appState.setup.revealOwnStats ? "BUCS App:" : `Real ${esc(appState.statMeta[activeCat].label)}:`}</strong> ${formatStatVal(card.activeBattle.raw)} -> <strong>Battle Score: ${formatStatVal(card.activeBattle.battleScore)}</strong>`
          : "";
      const chmBadge = chairmanSet.has(card.id) ? ` <span class="badge badge-cap">★ Chairman</span>` : "";

      return `
        <div class="panel" style="margin-bottom:8px;">
          <div class="row" style="justify-content:space-between;">
            <div>
              <strong>${card.handIndex + 1}. ${esc(card.name)}</strong>${chmBadge} ${roleBadgesHtml(card)}
              ${chem?.talismanBonusPts > 0 ? `<span class="badge badge-cap">Talisman +${chem.talismanBonusPts}</span>` : ""}
              <div class="muted" style="margin-top:4px;">${chemLine}${activeScoreLine}</div>
              ${renderCardStatsBlock(card)}
            </div>
            <div>
              ${canPlay
                ? `<button class="primary btn-play-card" data-card-id="${esc(card.id)}">Play Card</button>`
                : ""}
            </div>
          </div>
        </div>
      `;
    })
    .join("");

  const aiPeekHtml = view.opponentHand
    ? `
      <div class="panel">
        <h4>Dev Peek — AI Remaining Hand (${view.opponentHand.length})</h4>
        <table>
          <thead><tr><th>Player</th><th>Tags</th><th>Hand Chem</th><th>${activeCat ? esc(appState.statMeta[activeCat].label) : "Sample Stats"}</th></tr></thead>
          <tbody>
            ${view.opponentHand
              .map((c) => {
                const statCol = activeCat
                  ? `${formatStatVal(c.stats?.[activeCat])} -> Battle ${formatStatVal(c.activeBattle?.battleScore)}`
                  : `GPG ${formatStatVal(c.stats?.gpg)} | WR ${formatStatVal(c.stats?.winRate)}% | Conc ${formatStatVal(c.stats?.concededPerGame)}`;
                return `<tr><td><strong>${esc(c.name)}</strong></td><td>${roleBadgesHtml(c)}</td><td class="muted">${formatChemSummary(c.chemistryOverview)}</td><td>${esc(statCol)}</td></tr>`;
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
        <h4>Last Resolved Attempt (#${lastRound.attemptNumber} · Round ${lastRound.roundNumber}) — ${esc(lastRound.categoryLabel)}${lastRound.reverseSocial ? " (⇄ Rev)" : ""}</h4>
        <div>
          <strong>You:</strong> ${esc(lastRound.A.name)} — Real <code>${formatStatVal(lastRound.A.rawStat)}</code> (+${Math.round((lastRound.A.effectiveChemPct ?? lastRound.A.chem.pct) * 100)}% Chem${lastRound.A.vuvuzelaBlocked ? " · Vuvuzela blocked" : lastRound.A.chem.partnerName ? ` via ${esc(lastRound.A.chem.partnerName)}` : ""})${lastRound.A.vk ? ` · VK ${esc(lastRound.A.vk.label)}` : ""} -> <strong>${formatStatVal(lastRound.A.battleScore)}</strong>${lastRound.A.powerUp ? ` <span class="badge">${esc(getPowerUpDef(lastRound.A.powerUp)?.name || lastRound.A.powerUp)}</span>` : ""}
        </div>
        <div>
          <strong>AI:</strong> ${esc(lastRound.B.name)} — Real <code>${formatStatVal(lastRound.B.rawStat)}</code> (+${Math.round((lastRound.B.effectiveChemPct ?? lastRound.B.chem.pct) * 100)}% Chem${lastRound.B.vuvuzelaBlocked ? " · Vuvuzela blocked" : lastRound.B.chem.partnerName ? ` via ${esc(lastRound.B.chem.partnerName)}` : ""})${lastRound.B.vk ? ` · VK ${esc(lastRound.B.vk.label)}` : ""} -> <strong>${formatStatVal(lastRound.B.battleScore)}</strong>${lastRound.B.powerUp ? ` <span class="badge">${esc(getPowerUpDef(lastRound.B.powerUp)?.name || lastRound.B.powerUp)}</span>` : ""}
        </div>
        <div style="margin-top:4px;">
          ${lastRound.winner === "tie"
            ? `<span class="badge badge-warn">TIE — Both cards returned to remaining decks; new category auto-drawn</span>`
            : `<span class="badge badge-ok">Winner: ${lastRound.winner === "A" ? "You" : "AI"} (Score: ${lastRound.scoreAfter.A}–${lastRound.scoreAfter.B})</span>`}
          ${lastRound.antiStallTiebreakStat ? `<span class="badge">Anti-stall tiebreak stat: ${esc(lastRound.antiStallTiebreakStat)}</span>` : ""}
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
        <td>${esc(h.categoryLabel)}<br/><span class="muted">${h.isTiebreaker ? "Tiebreak Auto" : h.isAutoDraw ? "Auto" : `Pick: ${h.picker === "A" ? "You" : "AI"}`}</span></td>
        <td><strong>${esc(h.A.name)}</strong><br/>${formatStatVal(h.A.rawStat)} (+${Math.round(h.A.chem.pct * 100)}%) -> <strong>${formatStatVal(h.A.battleScore)}</strong></td>
        <td><strong>${esc(h.B.name)}</strong><br/>${formatStatVal(h.B.rawStat)} (+${Math.round(h.B.chem.pct * 100)}%) -> <strong>${formatStatVal(h.B.battleScore)}</strong></td>
        <td>${h.winner === "tie" ? "TIE (Returned)" : h.winner === "A" ? "You" : "AI"} (${h.scoreAfter.A}–${h.scoreAfter.B})</td>
      </tr>`
    )
    .join("");

  return `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div>
          <strong>Scoreboard:</strong> You <strong>${view.score.A}</strong> – <strong>${view.score.B}</strong> AI
          <span class="muted">(First to ${view.targetWins} · Mode: ${esc(view.mode)} · Pool: ${esc(view.pool)})</span>
        </div>
        <div>
          <span class="badge">AI Remaining: ${view.opponentHandCount}</span>
          <span class="badge">Total Ties: ${view.totalTies}</span>
          ${view.consecutiveDraws > 0 ? `<span class="badge badge-warn">Consecutive Draws: ${view.consecutiveDraws}</span>` : ""}
        </div>
      </div>
      <div class="snake-bar">${snakeHtml}</div>
    </div>

    ${roundBannerHtml}
    ${powerUpBarHtml}
    ${lastRoundHtml}

    <div class="panel">
      <h4>Your Remaining Hand (${view.ownHand.length} cards · Total Chem ${view.ownHandChemistrySummary?.totalTier || 0}/${view.ownHand.length * 3})</h4>
      ${rowLinksSummary ? `<div style="margin-bottom:8px;font-size:12px;"><strong>Straight Row:</strong> ${rowLinksSummary}</div>` : ""}
      ${ownHandHtml || '<div class="muted">No cards remaining.</div>'}
    </div>

    ${aiPeekHtml}

    <div class="panel">
      <h4>Round History</h4>
      <div class="scroll-table" style="max-height:260px;">
        <table>
          <thead><tr><th>Attempt</th><th>Category</th><th>Your Card</th><th>AI Card</th><th>Result</th></tr></thead>
          <tbody>${historyRows || '<tr><td colspan="5" class="muted">No rounds played yet.</td></tr>'}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderPlayTab() {
  const el = document.getElementById("tabPlay");
  let body = renderSetupPanel();
  if (appState.phase === "blind_draft") body += renderBlindDraftView();
  else if (appState.phase === "club_squad") body += renderClubSquadView();
  else if (appState.phase === "match") body += renderMatchView();
  el.innerHTML = body;
  bindPlayEvents();
}

function bindPlayEvents() {
  const mapVal = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("change", (e) => fn(e.target));
  };

  mapVal("cfgMode", (t) => { appState.setup.mode = t.value; renderPlayTab(); });
  mapVal("cfgDeckSize", (t) => { appState.setup.deckSize = Number(t.value); });
  mapVal("cfgPool", (t) => { appState.setup.pool = t.value; });
  mapVal("cfgAi", (t) => { appState.setup.aiDifficulty = t.value; });
  mapVal("cfgSeed", (t) => { appState.setup.seed = t.value; });
  mapVal("cfgColSim", (t) => { appState.setup.collectionSim = t.value; });
  mapVal("cfgT1", (t) => { appState.setup.tier1Pct = Number(t.value); });
  mapVal("cfgT2", (t) => { appState.setup.tier2Pct = Number(t.value); });
  mapVal("cfgT3", (t) => { appState.setup.tier3Pct = Number(t.value); });
  mapVal("cfgCapAura", (t) => { appState.setup.captainAuraTiers = Number(t.value); });
  mapVal("cfgLockPowerUp", (t) => {
    const lockedId = t.value;
    appState.setup.lockedPowerUpA = lockedId;
    setLockedPowerUpA(lockedId);
    if (appState.matchState) {
      appState.matchState = applyLockedPowerUp(appState.matchState, lockedId);
    }
    if (appState.campaignState?.runA?.activeMatch) {
      appState.campaignState.runA = {
        ...appState.campaignState.runA,
        activeMatch: applyLockedPowerUp(appState.campaignState.runA.activeMatch, lockedId),
      };
    }
    if (appState.campaignState?.runB?.activeMatch) {
      appState.campaignState.runB = {
        ...appState.campaignState.runB,
        activeMatch: applyLockedPowerUp(appState.campaignState.runB.activeMatch, lockedId),
      };
    }
    if (appState.campaignState?.runC?.activeMatch) {
      appState.campaignState.runC = {
        ...appState.campaignState.runC,
        activeMatch: applyLockedPowerUp(appState.campaignState.runC.activeMatch, lockedId),
      };
    }
    renderPlayTab();
  });
  mapVal("cfgRevealOwn", (t) => { appState.setup.revealOwnStats = t.checked; renderPlayTab(); });
  mapVal("cfgPeekAi", (t) => { appState.setup.peekAiHand = t.checked; renderPlayTab(); });

  document.getElementById("btnStartSetup")?.addEventListener("click", startBlindDraftOrSquad);
  document.getElementById("btnAutoDraft")?.addEventListener("click", handleAutoDraftRemaining);
  document.getElementById("btnAutoSquad")?.addEventListener("click", handleAutoPickClubSquad);
  document.getElementById("btnStartSquadMatch")?.addEventListener("click", handleStartClubSquadMatch);
  document.getElementById("btnRematch")?.addEventListener("click", startBlindDraftOrSquad);
  document.getElementById("btnDeckSpin")?.addEventListener("click", () => handleDeckSpin(false));
  document.getElementById("btnDeckSpinFree")?.addEventListener("click", () => handleDeckSpin(true));

  document.querySelectorAll(".btn-draft-pick").forEach((btn) => {
    btn.addEventListener("click", () => handleDraftPick(btn.dataset.cardId));
  });

  document.querySelectorAll(".btn-squad-toggle").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.cardId;
      const idx = appState.squadState.selectedIds.indexOf(cid);
      if (idx >= 0) appState.squadState.selectedIds.splice(idx, 1);
      else appState.squadState.selectedIds.push(cid);
      renderPlayTab();
    });
  });

  document.getElementById("squadSearch")?.addEventListener("input", (e) => {
    appState.squadState.search = e.target.value;
    renderPlayTab();
    const input = document.getElementById("squadSearch");
    if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  });

  document.getElementById("squadTierFilter")?.addEventListener("change", (e) => {
    appState.squadState.tierFilter = e.target.value;
    renderPlayTab();
  });

  document.querySelectorAll(".btn-choose-cat").forEach((btn) => {
    btn.addEventListener("click", () => handleChooseCategory(btn.dataset.stat));
  });

  document.querySelectorAll(".btn-play-card").forEach((btn) => {
    btn.addEventListener("click", () => handlePlayCard(btn.dataset.cardId));
  });

  document.querySelectorAll(".btn-h2h-pu").forEach((btn) => {
    btn.addEventListener("click", () => {
      try {
        const pid = btn.dataset.puId;
        const m = appState.matchState;
        let payload = {};
        if (pid === "double_pit") {
          payload = { playedCardId: m.handA[1], donorCardId: m.handA[0] };
        }
        let next = activatePowerUp(m, "A", pid, payload, appState.cardsData, appState.chemistryData);
        if (pid === "double_pit") {
          next = playCard(next, "A", m.handA[1], appState.cardsData, appState.chemistryData);
          next = advanceAiIfNeeded(next);
        }
        appState.matchState = next;
        renderPlayTab();
      } catch (err) {
        alert(err.message);
      }
    });
  });

  document.querySelectorAll(".btn-h2h-timeout").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.matchState = resolveTimeoutCategory(appState.matchState, "A", btn.dataset.stat);
      renderPlayTab();
    });
  });

  document.querySelectorAll(".btn-h2h-onefive").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.matchState = resolveOneFiveTeamPick(appState.matchState, "A", btn.dataset.cardId, appState.cardsData);
      renderPlayTab();
    });
  });

  document.querySelectorAll(".btn-arrange-swap").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.cardId;
      if (!appState.arrangeSelectedId) {
        appState.arrangeSelectedId = cid;
        renderPlayTab();
        return;
      }
      if (appState.arrangeSelectedId === cid) {
        appState.arrangeSelectedId = null;
        renderPlayTab();
        return;
      }
      const hand = appState.matchState.handA;
      const i1 = hand.indexOf(appState.arrangeSelectedId);
      const i2 = hand.indexOf(cid);
      if (i1 >= 0 && i2 >= 0) {
        const nextOrder = [...hand];
        nextOrder[i1] = hand[i2];
        nextOrder[i2] = hand[i1];
        appState.matchState = setDeckOrder(appState.matchState, "A", nextOrder);
        appState.arrangeSelectedId = null;
        renderPlayTab();
      }
    });
  });

  document.querySelectorAll(".btn-arrange-move").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cid = btn.dataset.cardId;
      const delta = Number(btn.dataset.delta);
      const hand = appState.matchState.handA;
      const idx = hand.indexOf(cid);
      const targetIdx = idx + delta;
      if (idx >= 0 && targetIdx >= 0 && targetIdx < hand.length) {
        const nextOrder = [...hand];
        nextOrder[idx] = hand[targetIdx];
        nextOrder[targetIdx] = hand[idx];
        appState.matchState = setDeckOrder(appState.matchState, "A", nextOrder);
        renderPlayTab();
      }
    });
  });

  document.getElementById("btnLockDeckOrder")?.addEventListener("click", () => {
    appState.arrangeSelectedId = null;
    let next = lockDeckOrder(appState.matchState, "A", appState.cardsData, appState.chemistryData);
    next = advanceAiIfNeeded(next);
    appState.matchState = next;
    renderPlayTab();
  });

  document.querySelectorAll(".btn-choose-powerup").forEach((btn) => {
    btn.addEventListener("click", () => {
      const pid = btn.dataset.powerupId;
      let next = choosePowerUp(appState.matchState, "A", pid, appState.cardsData, appState.chemistryData);
      next = advanceAiIfNeeded(next);
      appState.matchState = next;
      renderPlayTab();
    });
  });
}

// ---------- Rendering: Tab 2 (Card Inspector) ----------

function renderInspectorTab() {
  const el = document.getElementById("tabInspector");
  const ins = appState.inspector;
  const cards = appState.cardsData.cards;
  const statKeys = Object.keys(appState.statMeta);

  const seasons = ["All", ...new Set(cards.map((c) => c.season))].sort();
  const teams = ["All", ...new Set(cards.map((c) => c.team))].sort();
  const q = ins.search.trim().toLowerCase();

  const filtered = cards.filter((c) => {
    if (ins.gender !== "All" && c.gender !== ins.gender) return false;
    if (ins.tier !== "All" && c.tier !== ins.tier) return false;
    if (ins.season !== "All" && c.season !== ins.season) return false;
    if (ins.team !== "All" && c.team !== ins.team) return false;
    if (ins.role === "GK" && !c.isGK) return false;
    if (ins.role === "Hybrid" && !c.isHybridGK) return false;
    if (ins.role === "Captain" && !c.isCaptainCard) return false;
    if (q && !c.name.toLowerCase().includes(q) && !c.playerId.toLowerCase().includes(q)) return false;
    return true;
  });

  filtered.sort((a, b) => {
    const dir = ins.sortDir === "asc" ? 1 : -1;
    let va;
    let vb;
    if (statKeys.includes(ins.sortKey)) {
      va = a.stats?.[ins.sortKey];
      vb = b.stats?.[ins.sortKey];
      if (va === null || va === undefined) return 1;
      if (vb === null || vb === undefined) return -1;
      return (va - vb) * dir;
    }
    va = a[ins.sortKey] ?? "";
    vb = b[ins.sortKey] ?? "";
    if (typeof va === "number" && typeof vb === "number") return (va - vb) * dir;
    return String(va).localeCompare(String(vb)) * dir;
  });

  const headers = [
    ["name", "Name"],
    ["gender", "Pool"],
    ["tier", "Tier"],
    ["season", "Season"],
    ["team", "Team"],
    ["apps", "Apps"],
    ...statKeys.map((k) => [k, k]),
  ];

  const headerHtml = headers
    .map(([key, label]) => {
      const arrow = ins.sortKey === key ? (ins.sortDir === "asc" ? " ▲" : " ▼") : "";
      return `<th class="sortable" data-sort="${esc(key)}">${esc(label)}${arrow}</th>`;
    })
    .join("");

  const rowsHtml = filtered
    .map((c) => {
      const sel = c.id === ins.selectedCardId ? "selected-row" : "";
      const roleFlags = [c.isGK ? (c.isHybridGK ? "HYB" : "GK") : "", c.isCaptainCard ? "CAP" : ""]
        .filter(Boolean)
        .join("/");
      const statCells = statKeys.map((k) => `<td>${esc(formatStatVal(c.stats?.[k]))}</td>`).join("");
      return `
        <tr class="clickable ${sel}" data-card-id="${esc(c.id)}">
          <td><strong>${esc(c.name)}</strong>${roleFlags ? ` <span class="badge">${roleFlags}</span>` : ""}</td>
          <td>${esc(c.gender)}</td>
          <td>${esc(c.tier)}</td>
          <td>${esc(c.season)}</td>
          <td>${esc(c.team)}</td>
          <td>${esc(c.apps)}</td>
          ${statCells}
        </tr>`;
    })
    .join("");

  let partnerPanelHtml = `<div class="panel muted">Click any card row above to inspect its Chemistry Partners from <code>data/chemistry.json</code>.</div>`;
  if (ins.selectedCardId && appState.cardsById.has(ins.selectedCardId)) {
    const selCard = appState.cardsById.get(ins.selectedCardId);
    const cfg = getRuntimeConfig();
    const cardsByPlayer = new Map();

    for (const other of cards) {
      if (other.playerId === selCard.playerId) continue;
      const key =
        selCard.playerId < other.playerId
          ? `${selCard.playerId}|${other.playerId}`
          : `${other.playerId}|${selCard.playerId}`;
      const pair = appState.chemistryData.pairs[key];
      if (!pair) continue;
      if (!cardsByPlayer.has(other.playerId)) {
        cardsByPlayer.set(other.playerId, { pair, editions: [] });
      }
      cardsByPlayer.get(other.playerId).editions.push(other);
    }

    const partners = [];
    for (const { pair, editions } of cardsByPlayer.values()) {
      let bestPick = null;
      for (const other of editions) {
        const edge = evaluatePairLink(selCard, other, null, appState.chemistryData, cfg);
        const score = edge.pts * 1000 + edge.bothScoredGames * 50 + edge.sharedMatches * 10 + (other.tier === "Career" ? 1 : 0);
        if (!bestPick || score > bestPick.score) {
          bestPick = { other, edge, score };
        }
      }
      const { other, edge } = bestPick;
      partners.push({
        name: other.name,
        edition: `${other.tier} (${other.season})`,
        isGK: other.isGK,
        edgePts: edge.pts,
        bothScored: edge.bothScoredGames,
        scopedM: edge.sharedMatches,
        careerM: pair.m,
        seasons: pair.s.join(", "),
        teams: pair.t.join(", "),
        reason: edge.reason,
      });
    }
    partners.sort((a, b) => b.edgePts - a.edgePts || b.scopedM - a.scopedM || b.careerM - a.careerM || a.name.localeCompare(b.name));

    partnerPanelHtml = `
      <div class="panel">
        <h4>Adjacency Partners for ${esc(selCard.name)} (${roleBadgesHtml(selCard)}) — ${partners.length} teammates (strongest partner edition)</h4>
        <div class="scroll-table" style="max-height:240px;margin-top:8px;">
          <table>
            <thead><tr><th>Partner</th><th>Best Edition</th><th>Edge</th><th>Era M / Both Scored</th><th>Seasons</th><th>Teams</th><th>Notes</th></tr></thead>
            <tbody>
              ${partners
                .map(
                  (p) => `<tr>
                    <td><strong>${esc(p.name)}</strong>${p.isGK ? ' <span class="badge badge-gk">GK</span>' : ""}</td>
                    <td>${esc(p.edition)}</td>
                    <td><span class="badge ${p.edgePts >= 2 ? "badge-ok" : p.edgePts === 1 ? "badge-warn" : ""}">+${p.edgePts}</span></td>
                    <td>${p.scopedM}m / ${p.bothScored}g (Career ${p.careerM}m)</td>
                    <td>${esc(p.seasons)}</td>
                    <td>${esc(p.teams)}</td>
                    <td class="muted">${esc(p.reason)}</td>
                  </tr>`
                )
                .join("") || '<tr><td colspan="7" class="muted">No shared BUCS matches logged.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  el.innerHTML = `
    <div class="panel">
      <h3>Card Inspector (${filtered.length} / ${cards.length} cards)</h3>
      <div class="row" style="margin-bottom:8px;">
        <input id="insSearch" type="text" placeholder="Search player name..." value="${esc(ins.search)}" />
        <select id="insGender">${["All", "Open", "Female"].map((v) => `<option value="${v}" ${ins.gender === v ? "selected" : ""}>Pool: ${v}</option>`).join("")}</select>
        <select id="insTier">${["All", ...LAB_TIERS].map((v) => `<option value="${v}" ${ins.tier === v ? "selected" : ""}>Tier: ${v}</option>`).join("")}</select>
        <select id="insRole">
          <option value="All" ${ins.role === "All" ? "selected" : ""}>Role: All</option>
          <option value="GK" ${ins.role === "GK" ? "selected" : ""}>GK (incl. Hybrid)</option>
          <option value="Hybrid" ${ins.role === "Hybrid" ? "selected" : ""}>Hybrid GK</option>
          <option value="Captain" ${ins.role === "Captain" ? "selected" : ""}>Captain (Talisman)</option>
        </select>
        <select id="insSeason">${seasons.map((v) => `<option value="${esc(v)}" ${ins.season === v ? "selected" : ""}>Season: ${esc(v)}</option>`).join("")}</select>
        <select id="insTeam">${teams.map((v) => `<option value="${esc(v)}" ${ins.team === v ? "selected" : ""}>Team: ${esc(v)}</option>`).join("")}</select>
      </div>
      <div class="scroll-table">
        <table>
          <thead><tr>${headerHtml}</tr></thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    </div>
    ${partnerPanelHtml}
  `;

  document.getElementById("insSearch")?.addEventListener("input", (e) => {
    appState.inspector.search = e.target.value;
    renderInspectorTab();
    const input = document.getElementById("insSearch");
    if (input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
  });
  for (const [id, prop] of [
    ["insGender", "gender"],
    ["insTier", "tier"],
    ["insRole", "role"],
    ["insSeason", "season"],
    ["insTeam", "team"],
  ]) {
    document.getElementById(id)?.addEventListener("change", (e) => {
      appState.inspector[prop] = e.target.value;
      renderInspectorTab();
    });
  }
  el.querySelectorAll("th.sortable").forEach((th) => {
    th.addEventListener("click", () => {
      const k = th.dataset.sort;
      if (ins.sortKey === k) ins.sortDir = ins.sortDir === "asc" ? "desc" : "asc";
      else { ins.sortKey = k; ins.sortDir = statKeys.includes(k) || k === "apps" ? "desc" : "asc"; }
      renderInspectorTab();
    });
  });
  el.querySelectorAll("tr.clickable").forEach((tr) => {
    tr.addEventListener("click", () => {
      appState.inspector.selectedCardId = tr.dataset.cardId;
      renderInspectorTab();
    });
  });
}

// ---------- Rendering: Tab 3 (Engine Self-Tests) ----------

function renderTestsTab() {
  const el = document.getElementById("tabTests");
  const r = appState.testReport;

  const summaryHtml = r
    ? `<span class="badge ${r.failed === 0 ? "badge-ok" : "badge-err"}">${r.passed} / ${r.total} Passed (${r.failed} Failed)</span>`
    : `<span class="muted">Click "Run Engine Self-Tests" to verify chemistry, Snake rounds, tiebreakers, Club Squad, and 50 AI-vs-AI simulations.</span>`;

  const rowsHtml = r
    ? r.results
        .map(
          (t) => `
          <tr>
            <td><span class="badge ${t.pass ? "badge-ok" : "badge-err"}">${t.pass ? "PASS" : "FAIL"}</span></td>
            <td><strong>${esc(t.name)}</strong></td>
            <td><code>${esc(t.details)}</code></td>
          </tr>`
        )
        .join("")
    : "";

  el.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;margin-bottom:10px;">
        <div class="row">
          <h3 style="margin:0;">Pure JS Engine Self-Tests</h3>
          ${summaryHtml}
        </div>
        <button id="btnRunTests" class="primary">Run Engine Self-Tests</button>
      </div>
      <table>
        <thead><tr><th>Status</th><th>Test Case</th><th>Details</th></tr></thead>
        <tbody>${rowsHtml || '<tr><td colspan="3" class="muted">Not run yet.</td></tr>'}</tbody>
      </table>
    </div>
  `;

  document.getElementById("btnRunTests")?.addEventListener("click", () => {
    appState.testReport = runEngineTests(appState.cardsData, appState.chemistryData);
    renderTestsTab();
  });
}

function syncEconomyWithDevState() {
  const eco = appState.economyState;
  const devIds = appState.devState.ownedCardIds || [];
  const devSet = new Set(devIds);
  const nextCounts = {};
  for (const [id, cnt] of Object.entries(eco.ownedCounts || {})) {
    if (devSet.has(id) && cnt > 0) nextCounts[id] = cnt;
  }
  for (const id of devIds) {
    if (!nextCounts[id]) nextCounts[id] = 1;
  }
  appState.economyState = {
    ...eco,
    keys: Math.max(0, Math.floor(Number(appState.devState.keys) || 0)),
    ownedCounts: nextCounts,
  };
}

function setEconomyState(nextEco, logMsg = null) {
  appState.economyState = nextEco;
  appState.devState.keys = nextEco.keys;
  appState.devState.ownedCardIds = getOwnedCardIds(nextEco);
  if (logMsg) {
    appState.devState.rewardLog.push(logMsg);
  }
  render();
}

function applyRewardDelta(sourceLabel, delta = {}) {
  const keys = Number(delta.keys || 0);
  const packs = Number(delta.packs || 0);
  const parts = [];
  if (keys > 0) {
    appState.devState.keys += keys;
    appState.economyState = grantKeys(appState.economyState, keys);
    parts.push(`+${keys} Key${keys === 1 ? "" : "s"}`);
  }
  if (packs > 0) {
    appState.devState.packs.total += packs;
    const pt = String(delta.packType || "").toLowerCase();
    let packId = "regular_single";
    if (pt.includes("bonus")) {
      appState.devState.packs.bonus += packs;
      packId = "daily_targeted_pack";
    } else if (pt.includes("consolation")) {
      appState.devState.packs.consolation += packs;
      packId = "regular_single";
    } else {
      appState.devState.packs.campaign += packs;
      packId = "regular_single";
    }
    for (let i = 0; i < packs; i += 1) {
      appState.economyState = addUnopenedPack(
        appState.economyState,
        packId,
        appState.setup.pool === "Open" || appState.setup.pool === "Female" ? appState.setup.pool : "Mixed",
        sourceLabel
      );
    }
    parts.push(`+${packs} ${delta.packType || "Pack"}`);
  }
  if (delta.exclusiveCard) {
    appState.devState.exclusiveCards.push(delta.exclusiveCard);
    if (
      delta.exclusiveCard.id &&
      !appState.devState.ownedCardIds.includes(delta.exclusiveCard.id)
    ) {
      appState.devState.ownedCardIds.push(delta.exclusiveCard.id);
    }
    parts.push(`Exclusive Card: ${delta.exclusiveCard.name}`);
  }
  if (parts.length > 0) {
    appState.devState.rewardLog.push(`${sourceLabel}: ${parts.join(", ")}`);
  }
}

function getCampaignContext() {
  return {
    cardsData: appState.cardsData,
    chemistryData: appState.chemistryData,
    cardsById: appState.cardsById,
    statMeta: appState.statMeta,
    setup: appState.setup,
    getRuntimeConfig,
    devState: appState.devState,
    economyState: appState.economyState,
    setEconomyState,
    syncEconomyWithDevState,
    matchState: appState.matchState,
    campaignState: appState.campaignState,
    fullscreenPlay: appState.fullscreenPlay,
    applyRewardDelta,
    onRender: render,
  };
}

function render() {
  const skipDevChrome = appState.fullscreenPlay && appState.activeTab === "battle-mobile";
  if (!skipDevChrome) {
    syncEconomyWithDevState();
    const invEl = document.getElementById("devInventoryBar");
    if (invEl && appState.cardsData && !appState.fullscreenPlay) {
      renderDevInventoryBar(invEl, getCampaignContext());
    }
  }

  document.getElementById("tabPlay").classList.toggle("hidden", appState.activeTab !== "play");
  document.getElementById("tabBattleMobile").classList.toggle("hidden", appState.activeTab !== "battle-mobile");
  document.getElementById("tabCampaignA").classList.toggle("hidden", appState.activeTab !== "campaign-a");
  document.getElementById("tabCampaignB").classList.toggle("hidden", appState.activeTab !== "campaign-b");
  document.getElementById("tabCampaignC").classList.toggle("hidden", appState.activeTab !== "campaign-c");
  document.getElementById("tabStarting7").classList.toggle("hidden", appState.activeTab !== "starting7");
  document.getElementById("tabCollection").classList.toggle("hidden", appState.activeTab !== "collection");
  document.getElementById("tabEconomy").classList.toggle("hidden", appState.activeTab !== "economy");
  document.getElementById("tabInspector").classList.toggle("hidden", appState.activeTab !== "inspector");
  document.getElementById("tabCardLab").classList.toggle("hidden", appState.activeTab !== "card-lab");
  document.getElementById("tabTests").classList.toggle("hidden", appState.activeTab !== "tests");

  document.getElementById("tabBtnPlay").classList.toggle("tab-active", appState.activeTab === "play");
  document.getElementById("tabBtnBattleMobile").classList.toggle("tab-active", appState.activeTab === "battle-mobile");
  document.getElementById("tabBtnCampaignA").classList.toggle("tab-active", appState.activeTab === "campaign-a");
  document.getElementById("tabBtnCampaignB").classList.toggle("tab-active", appState.activeTab === "campaign-b");
  document.getElementById("tabBtnCampaignC").classList.toggle("tab-active", appState.activeTab === "campaign-c");
  document.getElementById("tabBtnStarting7").classList.toggle("tab-active", appState.activeTab === "starting7");
  document.getElementById("tabBtnCollection").classList.toggle("tab-active", appState.activeTab === "collection");
  document.getElementById("tabBtnEconomy").classList.toggle("tab-active", appState.activeTab === "economy");
  document.getElementById("tabBtnInspector").classList.toggle("tab-active", appState.activeTab === "inspector");
  document.getElementById("tabBtnCardLab").classList.toggle("tab-active", appState.activeTab === "card-lab");
  document.getElementById("tabBtnTests").classList.toggle("tab-active", appState.activeTab === "tests");

  if (appState.activeTab === "play") renderPlayTab();
  else if (appState.activeTab === "battle-mobile") {
    renderBattleMobileTab(document.getElementById("tabBattleMobile"), {
      ...getCampaignContext(),
      appState,
      fullscreenPlay: appState.fullscreenPlay,
      playLaunchOpts: appState.playLaunchOpts,
    });
  }
  else if (appState.activeTab === "campaign-a") renderCampaignATab(document.getElementById("tabCampaignA"), getCampaignContext());
  else if (appState.activeTab === "campaign-b") renderCampaignBTab(document.getElementById("tabCampaignB"), getCampaignContext());
  else if (appState.activeTab === "campaign-c") renderCampaignCTab(document.getElementById("tabCampaignC"), getCampaignContext());
  else if (appState.activeTab === "starting7") {
    renderStarting7Tab(
      document.getElementById("tabStarting7"),
      appState.cardsData,
      appState.chemistryData,
      appState.cardsById
    );
  }
  else if (appState.activeTab === "collection") {
    renderCollectionTab(document.getElementById("tabCollection"), getCampaignContext());
  }
  else if (appState.activeTab === "economy") {
    renderEconomyTab(document.getElementById("tabEconomy"), getCampaignContext());
  }
  else if (appState.activeTab === "inspector") renderInspectorTab();
  else if (appState.activeTab === "card-lab") renderCardLabTab(document.getElementById("tabCardLab"), appState.cardsData);
  else if (appState.activeTab === "tests") renderTestsTab();
}

async function init() {
  const params = new URLSearchParams(window.location.search);
  const hapticsParam = params.get("haptics");
  if (hapticsParam === "0" || hapticsParam === "false") {
    setHapticsEnabled(false);
  } else if (hapticsParam === "1" || hapticsParam === "true") {
    setHapticsEnabled(true);
  }
  const isFullscreenPlay = params.get("play") === "1" || params.get("mode") === "play";
  if (isFullscreenPlay) {
    appState.fullscreenPlay = true;
    appState.activeTab = "battle-mobile";
    appState.playLaunchOpts = {
      draft: params.get("draft") === "1",
      deckSize: params.get("deck") === "7" ? 7 : 5,
      withBench: params.get("sub") === "1",
      offerSize: params.get("offer") === "3" ? 3 : 2,
      pool: ["Mixed", "Open", "Female"].includes(params.get("pool")) ? params.get("pool") : "Mixed",
      ai: ["club_knowledge", "random", "optimal"].includes(params.get("ai")) ? params.get("ai") : "club_knowledge",
    };
    document.documentElement.classList.add("bm-fullscreen-play");
    document.body.classList.add("bm-fullscreen-play");
  }

  if (window.location.protocol === "file:") {
    document.getElementById("fileProtocolBanner").classList.remove("hidden");
  }

  document.querySelectorAll(".tabs button").forEach((btn) => {
    btn.addEventListener("click", () => {
      appState.activeTab = btn.dataset.tab;
      render();
    });
  });

  try {
    const [cardsRes, chemRes] = await Promise.all([
      fetch("../../data/cards.json"),
      fetch("../../data/chemistry.json"),
    ]);
    if (!cardsRes.ok || !chemRes.ok) {
      throw new Error(`HTTP error loading data (${cardsRes.status} / ${chemRes.status})`);
    }
    appState.cardsData = await cardsRes.json();
    appState.chemistryData = await chemRes.json();
    const indexed = indexCards(appState.cardsData);
    appState.cardsById = indexed.cardsById;
    appState.statMeta = indexed.statMeta;
    appState.devState.ownedCardIds = appState.cardsData.cards.map((c) => c.id);
    syncEconomyWithDevState();
    preloadAllPowerUpIconsIdle();

    document.getElementById("datasetStatus").textContent =
      `Loaded ${appState.cardsData.cards.length} cards (${appState.cardsData.meta.eligiblePlayers} players) · ${appState.chemistryData.meta.totalPairs} chemistry pairs`;
    const requestedTab = params.get("tab");
    const requestedMode = params.get("mode");
    const isCampaignAFullscreen = isFullscreenPlay && (requestedTab === "campaign-a" || requestedMode === "campaign-a");
    if (isCampaignAFullscreen) {
      appState.activeTab = "campaign-a";
      const shouldAutoStart = params.get("autostart") === "1" || (requestedMode === "campaign-a" && !appState.campaignState.runA);
      if (shouldAutoStart) {
        const p = params.get("pool");
        const pool = ["Mixed", "Open", "Female"].includes(p) ? p : "Mixed";
        const seed = String(Math.floor(Math.random() * 1e9));
        appState.campaignState.poolA = pool;
        appState.campaignState.seedA = seed;
        appState.campaignState.runA = createCampaignARun({
          pool,
          cardsData: appState.cardsData,
          chemistryData: appState.chemistryData,
          seed,
          config: getRuntimeConfig(),
        });
      }
    } else if (isFullscreenPlay) {
      appState.activeTab = "battle-mobile";
    } else if (params.get("autorun") === "tests") {
      appState.activeTab = "tests";
      appState.testReport = runEngineTests(appState.cardsData, appState.chemistryData);
    } else if (params.get("tab")) {
      appState.activeTab = params.get("tab");
      if (appState.activeTab === "campaign-a" && params.get("autostart") === "1") {
        const p = params.get("pool");
        const pool = ["Mixed", "Open", "Female"].includes(p) ? p : "Mixed";
        appState.campaignState.poolA = pool;
        appState.campaignState.runA = createCampaignARun({
          pool,
          cardsData: appState.cardsData,
          chemistryData: appState.chemistryData,
          seed: appState.campaignState.seedA,
          config: getRuntimeConfig(),
        });
      }
    }
    render();
  } catch (err) {
    const errEl = document.getElementById("loadError");
    errEl.textContent = `Failed to load datasets: ${err.message}`;
    errEl.classList.remove("hidden");
  }
}

init();

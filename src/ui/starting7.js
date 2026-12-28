/**
 * Plain-UI Starting 7 Formation Builder tab for Dev Sandbox.
 * Reuses evaluateStarting7, evaluateStarting7Edge & computeStarting7SquadStats from ../engine/index.js.
 */

import { evaluateStarting7Edge, evaluateStarting7, computeStarting7SquadStats } from "../engine/index.js";
import { renderCardHtml } from "./card-renderer.js";
import { getCardDesignOpts, getStyledCardsEnabled, setStyledCardsEnabled } from "./card-designs.js";

const SLOTS = [
  { id: "pit", label: "Pit / CF", short: "CF", x: 400, y: 70, requiresGK: false },
  { id: "lw", label: "Left Wing", short: "LW", x: 95, y: 165, requiresGK: false },
  { id: "rw", label: "Right Wing", short: "RW", x: 705, y: 165, requiresGK: false },
  { id: "ld", label: "Left Point", short: "LP", x: 250, y: 260, requiresGK: false },
  { id: "rd", label: "Right Point", short: "RP", x: 550, y: 260, requiresGK: false },
  { id: "cb", label: "Centreback", short: "CB", x: 400, y: 345, requiresGK: false },
  { id: "gk", label: "Goalkeeper", short: "GK", x: 400, y: 455, requiresGK: true },
];

const STYLED_VIEWBOX = { w: 800, h: 840 };
const STYLED_COORDS = {
  pit: { x: 400, y: 100 },
  lw: { x: 112, y: 230 },
  rw: { x: 688, y: 230 },
  ld: { x: 170, y: 445 },
  rd: { x: 630, y: 445 },
  cb: { x: 400, y: 515 },
  gk: { x: 400, y: 735 },
};

const SLOT_BY_ID = new Map(SLOTS.map((s) => [s.id, s]));

// Default symmetric water polo links from docs/04-collection-starting7.md
const DEFAULT_EDGES = [
  "gk|cb",
  "gk|lw",
  "gk|rw",
  "cb|ld",
  "cb|rd",
  "lw|ld",
  "lw|pit",
  "rw|rd",
  "rw|pit",
  "ld|rd",
  "ld|pit",
  "rd|pit",
];

function edgeKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

const ALL_POSSIBLE_EDGES = (() => {
  const list = [];
  for (let i = 0; i < SLOTS.length; i++) {
    for (let j = i + 1; j < SLOTS.length; j++) {
      list.push({
        key: edgeKey(SLOTS[i].id, SLOTS[j].id),
        a: SLOTS[i].id,
        b: SLOTS[j].id,
      });
    }
  }
  return list;
})();

const DEFAULT_COLORS = {
  none: "#9aa5b1",
  tier1: "#e07a16",
  tier23: "#1e9e49",
  gkPerfect: "#00a3e0",
};

const s7State = {
  lineup: {
    gk: null,
    cb: null,
    ld: null,
    rd: null,
    lw: null,
    rw: null,
    pit: null,
  },
  selectedSlotId: "gk",
  selectedEdgeKey: null,
  hoveredEdgeKey: null,
  colors: { ...DEFAULT_COLORS },
  activeEdges: new Set(DEFAULT_EDGES.map((e) => {
    const [a, b] = e.split("|");
    return edgeKey(a, b);
  })),
  picker: {
    search: "",
    gender: "All",
    tier: "All",
    season: "All",
    team: "All",
    gkOnly: false,
    hideUsedPlayers: true,
    autoAdvance: true,
  },
  showSettings: false,
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function evaluateEdge(slotAId, slotBId, cardsById, chemistryData) {
  const cardAId = s7State.lineup[slotAId];
  const cardBId = s7State.lineup[slotBId];
  const cardA = cardAId ? cardsById.get(cardAId) : null;
  const cardB = cardBId ? cardsById.get(cardBId) : null;

  if (!cardA || !cardB) {
    return {
      empty: true,
      linkType: "none",
      tier: 0,
      isGkPerfect: false,
      sharedMatches: 0,
      overlappingSeasons: [],
      sharedTeams: [],
      reason: "Assign both connected slots to evaluate chemistry",
      cardA,
      cardB,
    };
  }

  const edge = evaluateStarting7Edge(slotAId, cardA, slotBId, cardB, chemistryData);
  const linkType =
    edge.tier === "perfect"
      ? "gkPerfect"
      : edge.tier === "green"
      ? "tier23"
      : edge.tier === "orange"
      ? "tier1"
      : "none";

  return {
    empty: false,
    linkType,
    tier: edge.pts,
    isGkPerfect: edge.tier === "perfect",
    sharedMatches: edge.sharedMatches ?? 0,
    overlappingSeasons: edge.overlappingSeasons || [],
    sharedTeams: edge.sharedTeams || [],
    reason: edge.reason,
    cardA,
    cardB,
  };
}

function getUsedPlayerIdSet(cardsById, excludeSlotId = null) {
  const used = new Set();
  for (const slot of SLOTS) {
    if (slot.id === excludeSlotId) continue;
    const cid = s7State.lineup[slot.id];
    const card = cid ? cardsById.get(cid) : null;
    if (card?.playerId) used.add(card.playerId);
  }
  return used;
}

function assignCardToSlot(slotId, cardId, cardsById) {
  const slot = SLOT_BY_ID.get(slotId);
  const card = cardsById.get(cardId);
  if (!slot || !card || card.isDuo) return;

  const usedPlayers = getUsedPlayerIdSet(cardsById, slotId);
  if (usedPlayers.has(card.playerId)) return;

  s7State.lineup[slotId] = cardId;

  if (s7State.picker.autoAdvance) {
    const nextEmpty = SLOTS.find((s) => !s7State.lineup[s.id]);
    if (nextEmpty) {
      s7State.selectedSlotId = nextEmpty.id;
    }
  }
}

function fillRandomValid7(cards) {
  const nonDuo = cards.filter((c) => !c.isDuo);
  const gkCards = nonDuo.filter((c) => c.isGK);
  const pool = [...nonDuo];

  // Fisher-Yates shuffle
  const pickRandom = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const gk = pickRandom(gkCards);
  if (!gk) return;

  const nextLineup = {
    gk: gk.id,
    cb: null,
    ld: null,
    rd: null,
    lw: null,
    rw: null,
    pit: null,
  };
  const usedPlayerIds = new Set([gk.playerId]);

  const outfieldSlots = SLOTS.filter((s) => !s.requiresGK);
  for (const slot of outfieldSlots) {
    const eligible = pool.filter((c) => !usedPlayerIds.has(c.playerId));
    if (eligible.length === 0) break;
    const chosen = pickRandom(eligible);
    nextLineup[slot.id] = chosen.id;
    usedPlayerIds.add(chosen.playerId);
  }

  s7State.lineup = nextLineup;
}

function linkTypeLabel(linkType) {
  if (linkType === "gkPerfect") return "Perfect (3 pts)";
  if (linkType === "tier23") return "Green (2 pts)";
  if (linkType === "tier1") return "Orange (1 pt)";
  return "Dead (0 pts)";
}

function renderLinkInspector(edgeEvaluations) {
  const key = s7State.selectedEdgeKey || s7State.hoveredEdgeKey;
  if (!key) {
    return `<div class="muted">Hover or click any chemistry line to inspect why those two slots link.</div>`;
  }
  const ev = edgeEvaluations.get(key);
  if (!ev) {
    return `<div class="muted">Select an active link line to inspect.</div>`;
  }
  const slotA = SLOT_BY_ID.get(ev.a);
  const slotB = SLOT_BY_ID.get(ev.b);
  const color = s7State.colors[ev.linkType] || s7State.colors.none;

  if (ev.empty) {
    return `
      <div>
        <strong>${esc(slotA.label)} ↔ ${esc(slotB.label)}</strong>
        <span class="badge" style="border-color:${esc(color)};color:${esc(color)};">Empty</span>
        <div class="muted" style="margin-top:4px;">${esc(ev.reason)}</div>
      </div>
    `;
  }

  const overlapList = ev.overlappingSeasons || [];
  const teamsList = ev.sharedTeams || [];
  const seasonsTxt = overlapList.length > 0 ? overlapList.join(", ") : "None";
  const teamsTxt = teamsList.length > 0 ? teamsList.join(", ") : "—";
  return `
    <div>
      <div class="row" style="justify-content:space-between;gap:8px;">
        <strong>${esc(slotA.short)} (${esc(ev.cardA.name)}) ↔ ${esc(slotB.short)} (${esc(ev.cardB.name)})</strong>
        <span class="badge" style="border-color:${esc(color)};color:${esc(color)};font-weight:600;">
          ${esc(linkTypeLabel(ev.linkType))} (${ev.tier} pt${ev.tier === 1 ? "" : "s"})
        </span>
      </div>
      <div style="margin-top:4px;"><strong>Reason:</strong> ${esc(ev.reason)}</div>
      <div class="muted" style="margin-top:2px;">
        Shared matches: <strong>${ev.sharedMatches ?? 0}</strong> ·
        Overlapping seasons: <strong>${esc(seasonsTxt)}</strong> ·
        Shared teams: <strong>${esc(teamsTxt)}</strong>
      </div>
    </div>
  `;
}

export function renderStarting7Tab(container, cardsData, chemistryData, cardsById) {
  if (!container || !cardsData || !chemistryData) return;

  const cards = cardsData.cards || [];

  // Evaluate Starting 7 using pure-JS engine helper
  const slotCards = {};
  for (const slot of SLOTS) {
    const cid = s7State.lineup[slot.id];
    slotCards[slot.id] = cid ? cardsById.get(cid) || null : null;
  }
  const s7Eval = evaluateStarting7(slotCards, chemistryData);
  const squadStats = computeStarting7SquadStats(slotCards, s7Eval);

  // Evaluate all active edges
  const edgeEvaluations = new Map();
  const counts = { none: 0, tier1: 0, tier23: 0, gkPerfect: 0, empty: 0 };

  for (const key of s7State.activeEdges) {
    const [a, b] = key.split("|");
    const cardA = slotCards[a];
    const cardB = slotCards[b];
    const engineEdge = s7Eval.edges[key];

    let ev;
    if (engineEdge && cardA && cardB) {
      const linkType =
        engineEdge.tier === "perfect"
          ? "gkPerfect"
          : engineEdge.tier === "green"
          ? "tier23"
          : engineEdge.tier === "orange"
          ? "tier1"
          : "none";
      ev = {
        a,
        b,
        key,
        empty: false,
        linkType,
        tier: engineEdge.pts,
        isGkPerfect: engineEdge.tier === "perfect",
        sharedMatches: engineEdge.sharedMatches ?? 0,
        overlappingSeasons: engineEdge.overlappingSeasons || [],
        sharedTeams: engineEdge.sharedTeams || [],
        reason: engineEdge.reason,
        cardA,
        cardB,
      };
    } else {
      ev = evaluateEdge(a, b, cardsById, chemistryData);
      ev.a = a;
      ev.b = b;
      ev.key = key;
    }

    edgeEvaluations.set(key, ev);

    if (ev.empty) {
      counts.empty++;
    } else {
      counts[ev.linkType]++;
    }
  }

  const filledCount = SLOTS.filter((s) => Boolean(s7State.lineup[s.id])).length;
  const activeSlot = SLOT_BY_ID.get(s7State.selectedSlotId) || SLOTS[0];
  const usedPlayerIds = getUsedPlayerIdSet(cardsById, activeSlot.id);
  const styled = getStyledCardsEnabled();
  const vb = styled ? STYLED_VIEWBOX : { w: 800, h: 520 };
  const getCoord = (slot) => (styled ? STYLED_COORDS[slot.id] : slot);

  // Build SVG lines
  const svgLinesHtml = [...edgeEvaluations.values()]
    .map((ev) => {
      const sA = SLOT_BY_ID.get(ev.a);
      const sB = SLOT_BY_ID.get(ev.b);
      const pA = getCoord(sA);
      const pB = getCoord(sB);
      const color = ev.empty ? "#d5dbe1" : s7State.colors[ev.linkType];
      const isSelected = s7State.selectedEdgeKey === ev.key;
      const strokeWidth = ev.empty ? 2 : isSelected ? 6 : ev.linkType === "none" ? 2.5 : 4;
      const dash = ev.empty ? 'stroke-dasharray="5,5"' : ev.linkType === "none" ? 'stroke-dasharray="4,4"' : "";
      const titleText = ev.empty
        ? `${sA.short} ↔ ${sB.short}: Empty`
        : `${sA.short} (${ev.cardA.name}) ↔ ${sB.short} (${ev.cardB.name}): ${linkTypeLabel(ev.linkType)} — ${ev.reason}`;

      return `
        <g class="s7-edge-group" data-edge="${esc(ev.key)}" style="cursor:pointer;">
          <line x1="${pA.x}" y1="${pA.y}" x2="${pB.x}" y2="${pB.y}"
            stroke="transparent" stroke-width="18" />
          <line x1="${pA.x}" y1="${pA.y}" x2="${pB.x}" y2="${pB.y}"
            stroke="${esc(color)}" stroke-width="${strokeWidth}" ${dash}
            stroke-linecap="round" />
          <title>${esc(titleText)}</title>
        </g>
      `;
    })
    .join("");

  // Build 7 slot boxes positioned over the formation SVG
  const slotsHtml = SLOTS.map((slot) => {
    const cid = s7State.lineup[slot.id];
    const card = cid ? cardsById.get(cid) : null;
    const isSelected = s7State.selectedSlotId === slot.id;
    const coord = getCoord(slot);
    const leftPct = (coord.x / vb.w) * 100;
    const topPct = (coord.y / vb.h) * 100;
    const slotScore = s7Eval.slotScores[slot.id] || { chem: 0, maxChem: 3 };

    if (styled) {
      const cardHtml = card
        ? renderCardHtml(card, getCardDesignOpts(card), {
            hideStats: true,
            cardClass: "s7-cl-card",
            wrapClass: "s7-cl-wrap",
          })
        : `<div class="s7-empty-card">
             <span class="s7-empty-pos">${esc(slot.short)}</span>
             <span>${slot.requiresGK ? "Pick GK" : "Pick player"}</span>
           </div>`;

      return `
        <div class="s7-slot s7-slot-styled ${isSelected ? "s7-slot-selected" : ""} ${slot.requiresGK ? "s7-slot-gk" : ""}"
             data-slot="${esc(slot.id)}"
             draggable="${card ? "true" : "false"}"
             style="position:absolute;left:${leftPct}%;top:${topPct}%;transform:translate(-50%,-50%);cursor:${card ? "grab" : "pointer"};z-index:2;">
          <div class="s7-slot-hud">
            <strong>${esc(slot.short)}</strong>
            <span class="s7-slot-hud-meta">
              ${card && slot.requiresGK && !card.isGK ? `<span class="badge s7-oop-pill">OOP</span>` : ""}
              <span class="badge s7-chem-pill">${slotScore.chem}/${slotScore.maxChem}</span>
              ${card ? `<button type="button" class="s7-clear-slot" data-clear-slot="${esc(slot.id)}" title="Remove player">×</button>` : ""}
            </span>
          </div>
          ${cardHtml}
        </div>
      `;
    }

    return `
      <div class="s7-slot s7-slot-plain ${isSelected ? "s7-slot-selected" : ""} ${slot.requiresGK ? "s7-slot-gk" : ""}"
           data-slot="${esc(slot.id)}"
           draggable="${card ? "true" : "false"}"
           style="position:absolute;left:${leftPct}%;top:${topPct}%;transform:translate(-50%,-50%);cursor:${card ? "grab" : "pointer"};z-index:2;">
        <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;margin-bottom:3px;">
          <strong>${esc(slot.label)}</strong>
          <span style="display:flex;align-items:center;gap:4px;">
            <span class="badge" style="margin:0;padding:0 4px;font-size:10px;">${slotScore.chem}/${slotScore.maxChem}</span>
            ${card ? `<button type="button" class="s7-clear-slot" data-clear-slot="${esc(slot.id)}" title="Remove player" style="padding:0 5px;font-size:11px;line-height:1.2;">×</button>` : ""}
          </span>
        </div>
        ${
          card
            ? `<div style="font-size:12px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${esc(card.name)}">${esc(card.name)}</div>
               <div class="muted" style="font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">
                 ${esc(card.tier)} · ${esc(card.season)} · ${esc(card.team)}
                 ${slot.requiresGK && !card.isGK ? `<span class="badge" style="border-color:#d97706;color:#b45309;margin-left:3px;">OOP GK</span>` : ""}
               </div>`
            : `<div class="muted" style="font-size:11px;">${slot.requiresGK ? "Click to pick GK (or outfield)" : "Click to pick player"}</div>`
        }
      </div>
    `;
  }).join("");

  // Filter options for collection picker
  const seasons = ["All", ...new Set(cards.map((c) => c.season)).values()].sort();
  const teams = ["All", ...new Set(cards.map((c) => c.team)).values()].sort();
  const tiers = ["All", ...new Set(cards.map((c) => c.tier)).values()];

  const p = s7State.picker;
  const q = p.search.trim().toLowerCase();

  const filteredCards = cards.filter((c) => {
    if (c.isDuo) return false;
    if (p.gender !== "All" && c.gender !== p.gender) return false;
    if (p.tier !== "All" && c.tier !== p.tier) return false;
    if (p.season !== "All" && c.season !== p.season) return false;
    if (p.team !== "All" && c.team !== p.team) return false;
    if (p.gkOnly && !c.isGK) return false;
    if (p.hideUsedPlayers && usedPlayerIds.has(c.playerId)) return false;
    if (q) {
      const hay = `${c.name} ${c.season} ${c.team} ${c.tier}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const collectionRowsHtml = filteredCards.slice(0, 120).map((c) => {
    const isDuplicatePlayer = usedPlayerIds.has(c.playerId);
    const isPlacedHere = s7State.lineup[activeSlot.id] === c.id;
    const isOutfieldInGk = activeSlot.requiresGK && !c.isGK;
    const disabled = isDuplicatePlayer;
    const btnLabel = isPlacedHere ? "Selected" : isDuplicatePlayer ? "In 7" : isOutfieldInGk ? "Add (OOP)" : "Add";

    return `
      <tr>
        <td>
          <strong>${esc(c.name)}</strong>
          ${c.isGK ? `<span class="badge badge-gk">${c.isHybridGK ? "GK/Out" : "GK"}</span>` : ""}
          ${c.isCaptainCard ? `<span class="badge badge-cap">Cap</span>` : ""}
        </td>
        <td>${esc(c.tier)}</td>
        <td>${esc(c.season)} · ${esc(c.team)}</td>
        <td>${esc(c.gender)}</td>
        <td style="text-align:right;">
          <button type="button" class="s7-pick-card ${isPlacedHere ? "primary" : ""}"
                  data-card-id="${esc(c.id)}" ${disabled ? "disabled" : ""}>
            ${btnLabel}
          </button>
        </td>
      </tr>
    `;
  }).join("");

  const settingsPanelHtml = s7State.showSettings
    ? `
      <div class="panel" style="background:#f8fafc;">
        <div class="row" style="justify-content:space-between;margin-bottom:8px;">
          <h4 style="margin:0;">Link &amp; Colour Settings</h4>
          <div class="row" style="gap:6px;">
            <button type="button" id="s7ResetColors">Reset Colours</button>
            <button type="button" id="s7ResetEdges">Reset Default Map</button>
            <button type="button" id="s7AllEdges">Connect All (21)</button>
          </div>
        </div>

        <div class="grid-2">
          <div>
            <strong>1. Link Type Colours</strong>
            <div class="row" style="margin-top:6px;gap:12px;">
              <label>Dead (0) <input type="color" id="s7ColorNone" value="${esc(s7State.colors.none)}" /></label>
              <label>Orange (1) <input type="color" id="s7ColorTier1" value="${esc(s7State.colors.tier1)}" /></label>
              <label>Green (2) <input type="color" id="s7ColorTier23" value="${esc(s7State.colors.tier23)}" /></label>
              <label>Perfect (3) <input type="color" id="s7ColorGkPerfect" value="${esc(s7State.colors.gkPerfect)}" /></label>
            </div>
            <div class="muted" style="margin-top:10px;">
              Standard: Orange (shared season), Green (shared game), Perfect (both scored).<br/>
              Prime: Green (shared era), Perfect (shared game). GK slot capped at Green (2).
            </div>
          </div>

          <div>
            <strong>2. Position Link Map (${s7State.activeEdges.size} / 21 active)</strong>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px 8px;margin-top:6px;font-size:12px;">
              ${ALL_POSSIBLE_EDGES.map((e) => {
                const sA = SLOT_BY_ID.get(e.a);
                const sB = SLOT_BY_ID.get(e.b);
                const checked = s7State.activeEdges.has(e.key);
                return `
                  <label>
                    <input type="checkbox" class="s7-edge-toggle" data-edge-key="${esc(e.key)}" ${checked ? "checked" : ""} />
                    ${esc(sA.short)} ↔ ${esc(sB.short)}
                  </label>
                `;
              }).join("")}
            </div>
          </div>
        </div>
      </div>
    `
    : "";

  container.innerHTML = `
    <div class="panel">
      <div class="row" style="justify-content:space-between;">
        <div class="row">
          <h3 style="margin:0;">Starting 7 Formation Builder</h3>
          <span class="badge">Slots: <strong>${filledCount} / 7</strong></span>
          <span class="badge badge-ok">Total Chemistry: <strong>${s7Eval.totalChemistry} / 24</strong></span>
          <span class="badge" style="border-color:${esc(s7State.colors.gkPerfect)};color:${esc(s7State.colors.gkPerfect)};">Perfect (3): ${counts.gkPerfect}</span>
          <span class="badge" style="border-color:${esc(s7State.colors.tier23)};color:${esc(s7State.colors.tier23)};">Green (2): ${counts.tier23}</span>
          <span class="badge" style="border-color:${esc(s7State.colors.tier1)};color:${esc(s7State.colors.tier1)};">Orange (1): ${counts.tier1}</span>
          <span class="badge" style="border-color:${esc(s7State.colors.none)};color:${esc(s7State.colors.none)};">Dead (0): ${counts.none}</span>
          ${s7Eval.gkOutOfPosition ? `<span class="badge" style="border-color:#d97706;color:#b45309;">Outfield in GK (0 chem, 2× conc)</span>` : ""}
        </div>
        <div class="row" style="gap:6px;">
          <button type="button" id="s7BtnToggleStyled">${styled ? "Styled Cards" : "Plain UI"}</button>
          <button type="button" id="s7BtnToggleSettings">${s7State.showSettings ? "Hide Settings" : "Link & Colour Settings"}</button>
          <button type="button" id="s7BtnRandom" class="primary">Random Valid 7</button>
          <button type="button" id="s7BtnClear">Clear</button>
        </div>
      </div>
    </div>

    ${settingsPanelHtml}

    <div class="s7-layout">
      <div>
        <div class="panel" style="padding:10px;">
          <div class="s7-pitch ${styled ? "s7-pitch-styled" : ""}">
            <svg class="s7-pitch-svg" viewBox="0 0 ${vb.w} ${vb.h}" preserveAspectRatio="none">
              ${svgLinesHtml}
            </svg>
            ${slotsHtml}
          </div>
          <div class="row" style="justify-content:space-between;margin-top:8px;font-size:12px;">
            <div class="row" style="gap:10px;">
              <span><span style="display:inline-block;width:12px;height:4px;background:${esc(s7State.colors.none)};vertical-align:middle;"></span> Dead (0)</span>
              <span><span style="display:inline-block;width:12px;height:4px;background:${esc(s7State.colors.tier1)};vertical-align:middle;"></span> Orange (1)</span>
              <span><span style="display:inline-block;width:12px;height:4px;background:${esc(s7State.colors.tier23)};vertical-align:middle;"></span> Green (2)</span>
              <span><span style="display:inline-block;width:12px;height:4px;background:${esc(s7State.colors.gkPerfect)};vertical-align:middle;"></span> Perfect (3)</span>
            </div>
            <span class="muted">GK slot capped at Green (2) · Prime: Green (era) / Perfect (shared game) · Max 1 copy/playerId</span>
          </div>
        </div>

        <div class="panel">
          <strong>Squad Stats (Chemistry-Scaled)</strong>
          <div class="row" style="gap:14px;margin-top:6px;font-size:13px;">
            <span>Win Rate: <strong>${squadStats.scaled.winRate !== null ? squadStats.scaled.winRate.toFixed(1) + "%" : "—"}</strong> <span class="muted">(raw ${squadStats.raw.winRate !== null ? squadStats.raw.winRate.toFixed(1) + "%" : "—"})</span></span>
            <span>Goals/Game: <strong>${squadStats.scaled.goalsPerGameRounded}</strong> <span class="muted">(${squadStats.scaled.goalsPerGame.toFixed(2)}, raw ${squadStats.raw.goalsPerGame.toFixed(2)})</span></span>
            <span>Conceded/Game: <strong>${squadStats.scaled.concededPerGame !== null ? squadStats.scaled.concededPerGame.toFixed(2) : "—"}</strong> <span class="muted">(raw ${squadStats.raw.concededPerGame !== null ? squadStats.raw.concededPerGame.toFixed(2) : "—"})</span></span>
          </div>
        </div>

        <div class="panel" id="s7LinkInspector">
          ${renderLinkInspector(edgeEvaluations)}
        </div>
      </div>

      <div class="panel">
        <div class="row" style="justify-content:space-between;margin-bottom:8px;">
          <div>
            <strong>Collection Picker</strong>
            <span class="badge">Target Slot: <strong>${esc(activeSlot.label)}</strong></span>
            ${activeSlot.requiresGK ? `<span class="badge badge-gk">GK Preferred (OOP allowed w/ penalty)</span>` : ""}
          </div>
          <label style="font-size:12px;">
            <input type="checkbox" id="s7AutoAdvance" ${p.autoAdvance ? "checked" : ""} />
            Auto-next slot
          </label>
        </div>

        <div class="row" style="gap:6px;margin-bottom:8px;">
          <input type="text" id="s7Search" placeholder="Search player, season, team..." value="${esc(p.search)}" style="flex:1;min-width:140px;" />
          <select id="s7Gender">
            ${["All", "Open", "Female"].map((g) => `<option value="${g}" ${p.gender === g ? "selected" : ""}>${g}</option>`).join("")}
          </select>
          <select id="s7Tier">
            ${tiers.map((t) => `<option value="${esc(t)}" ${p.tier === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
          </select>
          <select id="s7Season">
            ${seasons.map((s) => `<option value="${esc(s)}" ${p.season === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
          </select>
          <select id="s7Team">
            ${teams.map((t) => `<option value="${esc(t)}" ${p.team === t ? "selected" : ""}>${esc(t)}</option>`).join("")}
          </select>
        </div>

        <div class="row" style="gap:12px;margin-bottom:8px;font-size:12px;">
          <label><input type="checkbox" id="s7GkOnly" ${p.gkOnly ? "checked" : ""} /> GK only</label>
          <label><input type="checkbox" id="s7HideUsed" ${p.hideUsedPlayers ? "checked" : ""} /> Hide players already in 7</label>
          <span class="muted">Showing ${Math.min(120, filteredCards.length)} of ${filteredCards.length} matching cards (${cards.length} total)</span>
        </div>

        <div class="scroll-table" style="max-height:430px;">
          <table>
            <thead>
              <tr>
                <th>Player</th>
                <th>Tier</th>
                <th>Season · Team</th>
                <th>Pool</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              ${collectionRowsHtml || '<tr><td colspan="5" class="muted">No matching cards. <button type="button" id="s7BtnResetFilters" style="margin-left:8px;">Reset Filters</button></td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  // Wire events
  const rerender = () => renderStarting7Tab(container, cardsData, chemistryData, cardsById);

  container.querySelectorAll(".s7-slot").forEach((el) => {
    el.addEventListener("click", (e) => {
      if (e.target.closest(".s7-clear-slot")) return;
      s7State.selectedSlotId = el.dataset.slot;
      rerender();
    });

    el.addEventListener("dragstart", (e) => {
      const slotId = el.dataset.slot;
      if (!s7State.lineup[slotId]) {
        e.preventDefault();
        return;
      }
      e.dataTransfer.setData("text/plain", slotId);
      e.dataTransfer.effectAllowed = "move";
    });

    el.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      el.style.outline = "2px dashed var(--accent)";
    });

    el.addEventListener("dragleave", () => {
      el.style.outline = "";
    });

    el.addEventListener("drop", (e) => {
      e.preventDefault();
      el.style.outline = "";
      const sourceSlotId = e.dataTransfer.getData("text/plain");
      const targetSlotId = el.dataset.slot;
      if (!sourceSlotId || !targetSlotId || sourceSlotId === targetSlotId) return;

      const sourceCardId = s7State.lineup[sourceSlotId];
      const targetCardId = s7State.lineup[targetSlotId];
      const sourceCard = sourceCardId ? cardsById.get(sourceCardId) : null;
      const targetCard = targetCardId ? cardsById.get(targetCardId) : null;
      const sourceSlot = SLOT_BY_ID.get(sourceSlotId);
      const targetSlot = SLOT_BY_ID.get(targetSlotId);
      if (!sourceCard || !sourceSlot || !targetSlot) return;

      s7State.lineup[targetSlotId] = sourceCardId;
      s7State.lineup[sourceSlotId] = targetCardId || null;
      s7State.selectedSlotId = targetSlotId;
      rerender();
    });
  });

  container.querySelectorAll(".s7-clear-slot").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const sid = btn.dataset.clearSlot;
      s7State.lineup[sid] = null;
      s7State.selectedSlotId = sid;
      rerender();
    });
  });

  container.querySelectorAll(".s7-edge-group").forEach((g) => {
    g.addEventListener("click", () => {
      s7State.selectedEdgeKey = g.dataset.edge;
      rerender();
    });
    g.addEventListener("mouseenter", () => {
      s7State.hoveredEdgeKey = g.dataset.edge;
      const insp = container.querySelector("#s7LinkInspector");
      if (insp) insp.innerHTML = renderLinkInspector(edgeEvaluations);
    });
  });

  container.querySelectorAll(".s7-pick-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      assignCardToSlot(s7State.selectedSlotId, btn.dataset.cardId, cardsById);
      rerender();
    });
  });

  document.getElementById("s7BtnRandom")?.addEventListener("click", () => {
    fillRandomValid7(cards);
    rerender();
  });

  document.getElementById("s7BtnClear")?.addEventListener("click", () => {
    for (const s of SLOTS) s7State.lineup[s.id] = null;
    s7State.selectedSlotId = "gk";
    s7State.selectedEdgeKey = null;
    rerender();
  });

  document.getElementById("s7BtnResetFilters")?.addEventListener("click", () => {
    s7State.picker.search = "";
    s7State.picker.gender = "All";
    s7State.picker.tier = "All";
    s7State.picker.season = "All";
    s7State.picker.team = "All";
    s7State.picker.gkOnly = false;
    rerender();
  });

  document.getElementById("s7BtnToggleStyled")?.addEventListener("click", () => {
    setStyledCardsEnabled(!getStyledCardsEnabled());
    rerender();
  });

  document.getElementById("s7BtnToggleSettings")?.addEventListener("click", () => {
    s7State.showSettings = !s7State.showSettings;
    rerender();
  });

  // Picker controls
  const searchEl = document.getElementById("s7Search");
  searchEl?.addEventListener("input", (e) => {
    const pos = e.target.selectionStart;
    s7State.picker.search = e.target.value;
    rerender();
    const nextSearch = document.getElementById("s7Search");
    if (nextSearch) {
      nextSearch.focus();
      nextSearch.setSelectionRange(pos, pos);
    }
  });

  for (const [id, prop] of [
    ["s7Gender", "gender"],
    ["s7Tier", "tier"],
    ["s7Season", "season"],
    ["s7Team", "team"],
  ]) {
    document.getElementById(id)?.addEventListener("change", (e) => {
      s7State.picker[prop] = e.target.value;
      rerender();
    });
  }

  document.getElementById("s7GkOnly")?.addEventListener("change", (e) => {
    s7State.picker.gkOnly = e.target.checked;
    rerender();
  });
  document.getElementById("s7HideUsed")?.addEventListener("change", (e) => {
    s7State.picker.hideUsedPlayers = e.target.checked;
    rerender();
  });
  document.getElementById("s7AutoAdvance")?.addEventListener("change", (e) => {
    s7State.picker.autoAdvance = e.target.checked;
  });

  // Settings controls
  for (const [id, key] of [
    ["s7ColorNone", "none"],
    ["s7ColorTier1", "tier1"],
    ["s7ColorTier23", "tier23"],
    ["s7ColorGkPerfect", "gkPerfect"],
  ]) {
    document.getElementById(id)?.addEventListener("change", (e) => {
      s7State.colors[key] = e.target.value;
      rerender();
    });
  }

  document.getElementById("s7AllEdges")?.addEventListener("click", () => {
    s7State.activeEdges = new Set(ALL_POSSIBLE_EDGES.map((e) => e.key));
    rerender();
  });

  container.querySelectorAll(".s7-edge-toggle").forEach((cb) => {
    cb.addEventListener("change", (e) => {
      const k = cb.dataset.edgeKey;
      if (e.target.checked) s7State.activeEdges.add(k);
      else s7State.activeEdges.delete(k);
      rerender();
    });
  });

  document.getElementById("s7ResetColors")?.addEventListener("click", () => {
    s7State.colors = { ...DEFAULT_COLORS };
    rerender();
  });
  document.getElementById("s7ResetEdges")?.addEventListener("click", () => {
    s7State.activeEdges = new Set(DEFAULT_EDGES.map((e) => {
      const [a, b] = e.split("|");
      return edgeKey(a, b);
    }));
    rerender();
  });
}

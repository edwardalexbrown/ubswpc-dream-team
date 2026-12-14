// Card Lab — Standalone zero-engine UI playground for UBSWPC Dream Team

const LAB_TIERS = ["Season", "Veteran", "Talisman", "EUSA", "Immortal"];

const THEMES = [
  { id: "fut", label: "Bristol Maroon (Modern FUT)" },
  { id: "retro", label: "90s / 16-Bit Retro (White Base)" },
  { id: "neon", label: "Dark CRT Neon Arcade" },
];

const SHAPES = [
  { id: "fut-shield", label: "FUT Shield", kind: "shape" },
  { id: "winged-crest", label: "Winged Crest", kind: "shape" },
  { id: "retro-chamfer", label: "Retro Chamfered", kind: "shape" },
  { id: "twin-crest", label: "Twin-Crest (Duo)", kind: "shape" },
  { id: "wave-crest", label: "Wave Crest (Topper)", kind: "topper" },
  { id: "goal-frame", label: "Goal-Frame Top (Topper)", kind: "topper" },
  { id: "polo-cap", label: "Polo Cap Arch (Topper)", kind: "topper" },
  { id: "trophy-banner", label: "Trophy Banner (Topper)", kind: "topper" },
];

const PALETTES = [
  { id: "white", label: "White (Default Season)" },
  { id: "maroon", label: "Bristol Maroon" },
  { id: "gold", label: "Gold" },
  { id: "bronze", label: "Bronze / Copper" },
  { id: "ocean", label: "Ocean / EUSA" },
  { id: "obsidian", label: "Prismatic / Obsidian" },
];

const EFFECTS = [
  { id: "none", label: "None" },
  { id: "shimmer", label: "Diagonal Shimmer" },
  { id: "holo", label: "Holo Rainbow" },
  { id: "glow", label: "Glow Pulse" },
  { id: "crt", label: "CRT Scanlines" },
];

const labState = {
  subTab: "builder", // "builder" | "presets"
  tierFilter: "All",
  selectedCardId: null,
  duoMode: false,
  duoPartnerId: null,
  theme: "fut",
  shape: "fut-shield",
  palette: "maroon",
  effect: "shimmer",
  elements: {
    silhouette: true,
    season: true,
    team: true,
    tierBadge: true,
    position: true,
    captain: true,
    waterAccent: true,
    headlineStats: true,
  },
  inspectorLocked: false,
  inspectedCard: null,
};

function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtStat(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return typeof val === "number" && !Number.isInteger(val) ? val.toFixed(2) : String(val);
}

function topperSvg(shapeId) {
  if (shapeId === "wave-crest") {
    return `<div class="cl-topper"><svg viewBox="0 0 200 18" preserveAspectRatio="none"><path d="M0,12 Q25,2 50,12 T100,12 T150,12 T200,12 L200,18 L0,18 Z" fill="currentColor" opacity="0.35"/></svg></div>`;
  }
  if (shapeId === "goal-frame") {
    return `<div class="cl-topper"><svg viewBox="0 0 200 18" preserveAspectRatio="none"><path d="M12,17 L12,3 L188,3 L188,17" fill="none" stroke="currentColor" stroke-width="3"/><path d="M12,8 L188,8 M40,3 L40,17 M80,3 L80,17 M120,3 L120,17 M160,3 L160,17" stroke="currentColor" stroke-width="0.8" opacity="0.4"/></svg></div>`;
  }
  if (shapeId === "polo-cap") {
    return `<div class="cl-topper"><svg viewBox="0 0 200 18"><path d="M55,16 C65,2 135,2 145,16 Z" fill="currentColor" opacity="0.28"/><circle cx="100" cy="10" r="5" fill="currentColor" opacity="0.55"/></svg></div>`;
  }
  if (shapeId === "trophy-banner") {
    return `<div class="cl-topper"><svg viewBox="0 0 200 18"><polygon points="30,2 170,2 160,15 40,15" fill="currentColor" opacity="0.28"/><circle cx="100" cy="8" r="4" fill="currentColor" opacity="0.7"/></svg></div>`;
  }
  return "";
}

function silhouetteSvg(isDuo) {
  if (isDuo) {
    return `
      <svg class="cl-silhouette-svg" viewBox="0 0 120 90" aria-hidden="true">
        <circle cx="40" cy="24" r="11" />
        <path d="M20,66 C20,46 60,46 60,66 Z" />
        <circle cx="80" cy="24" r="11" />
        <path d="M60,66 C60,46 100,46 100,66 Z" />
        <circle cx="60" cy="16" r="6" opacity="0.75" />
      </svg>`;
  }
  return `
    <svg class="cl-silhouette-svg" viewBox="0 0 100 90" aria-hidden="true">
      <circle cx="48" cy="22" r="12" />
      <path d="M22,70 C24,45 72,45 74,70 Z" />
      <path d="M62,36 L82,20 L86,26 L68,42 Z" />
      <circle cx="84" cy="16" r="7" opacity="0.85" />
    </svg>`;
}

function buildDuoCard(primary, partner) {
  if (!primary || !partner) return primary;
  const stats = {};
  for (const k of Object.keys(primary.stats || {})) {
    const a = primary.stats[k];
    const b = partner.stats?.[k];
    if (typeof a === "number" && typeof b === "number") {
      stats[k] = k === "gpg" ? Number(((a + b) / 2).toFixed(2)) : Number(((a + b) / 2).toFixed(2));
    } else {
      stats[k] = a ?? b ?? null;
    }
  }
  return {
    ...primary,
    id: `duo|${primary.id}|${partner.id}`,
    name: `${primary.name.split(" ")[0]} & ${partner.name.split(" ")[0]}`,
    tier: "Duo",
    isDuo: true,
    stats,
  };
}

function renderCardHtml(card, opts, compact = false) {
  const { theme, shape, palette, effect, elements } = opts;
  const shapeObj = SHAPES.find((s) => s.id === shape);
  const shapeClass = shapeObj?.kind === "shape" ? `cl-shape-${shape}` : "";
  const fxClass = effect && effect !== "none" ? `cl-fx-${effect}` : "";
  const compactClass = compact ? "cl-card--compact" : "";

  const posLabel = card.isGK ? "GK" : "OUT";
  const seasonText = elements.season ? esc(card.season || (card.seasons?.[0] ?? "")) : "";
  const teamText = elements.team ? esc(card.team || "") : "";
  const metaParts = [seasonText, teamText].filter(Boolean).join(" · ");

  const stat1Val = card.isGK ? fmtStat(card.stats?.concededPerGame) : fmtStat(card.stats?.gpg);
  const stat1Lbl = card.isGK ? "Conc/G" : card.isDuo ? "GPG / 2" : "GPG";
  const stat2Val = card.stats?.winRate != null ? `${fmtStat(card.stats.winRate)}%` : "—";
  const stat2Lbl = "Win %";

  return `
    <div class="cl-card-wrap" data-card-id="${esc(card.id)}">
      <div class="cl-card cl-theme-${theme} cl-palette-${palette} ${shapeClass} ${fxClass} ${compactClass}">
        ${topperSvg(shape)}
        <div class="cl-card-top">
          <div>
            ${elements.tierBadge ? `<span class="cl-tier-pill">${esc(card.tier)}</span>` : ""}
            ${elements.captain && card.isCaptainCard ? `<span class="cl-cap-badge">[C]</span>` : ""}
          </div>
          ${elements.position ? `<span class="cl-pos-pill">${posLabel}</span>` : ""}
        </div>

        <div class="cl-silhouette-box">
          ${elements.silhouette ? silhouetteSvg(card.isDuo) : `<span class="muted">No Silhouette</span>`}
          ${
            elements.waterAccent
              ? `<svg class="cl-water-accent" viewBox="0 0 200 22" preserveAspectRatio="none"><path d="M0,10 Q25,2 50,10 T100,10 T150,10 T200,10 L200,22 L0,22 Z" fill="currentColor"/></svg>`
              : ""
          }
        </div>

        <div class="cl-card-identity">
          <div class="cl-card-name" title="${esc(card.name)}">${esc(card.name)}</div>
          ${metaParts ? `<div class="cl-card-meta">${metaParts}</div>` : ""}
        </div>

        ${
          elements.headlineStats
            ? `<div class="cl-headline-stats">
                <div class="cl-stat-box">
                  <div class="cl-stat-val">${stat1Val}</div>
                  <div class="cl-stat-lbl">${stat1Lbl}</div>
                </div>
                <div class="cl-stat-box">
                  <div class="cl-stat-val">${stat2Val}</div>
                  <div class="cl-stat-lbl">${stat2Lbl}</div>
                </div>
              </div>`
            : ""
        }
      </div>
    </div>
  `;
}

function renderInspectorHtml(card, statMeta, locked) {
  if (!card) {
    return `
      <div class="cl-inspector-panel">
        <div class="cl-inspector-header">
          <strong>Stat Inspector</strong>
          <span class="muted">Hover, long-press, or click a card</span>
        </div>
        <div class="muted">Move over any card (or press &amp; hold ~350ms on mobile) to inspect full Attack &amp; Defence stats. Click a card to lock/unlock.</div>
      </div>
    `;
  }

  const atk = [];
  const def = [];
  for (const [key, meta] of Object.entries(statMeta || {})) {
    const row = `<div class="cl-inspector-row"><span>${esc(meta.label || key)}</span><span>${fmtStat(card.stats?.[key])}</span></div>`;
    if (meta.bucket === "attack") atk.push(row);
    else def.push(row);
  }

  return `
    <div class="cl-inspector-panel">
      <div class="cl-inspector-header">
        <div>
          <strong>${esc(card.name)}</strong>
          <span class="badge">${esc(card.tier)}</span>
        </div>
        <span class="badge ${locked ? "badge-ok" : ""}">${locked ? "🔒 Locked" : "Hover / Hold"}</span>
      </div>
      <div class="cl-inspector-cols">
        <div>
          <h5>Attack</h5>
          ${atk.join("")}
        </div>
        <div>
          <h5>Defence</h5>
          ${def.join("")}
        </div>
      </div>
    </div>
  `;
}

function attachCardInteractions(root, cardLookup, statMeta) {
  const inspectorSlot = root.querySelector("#clInspectorSlot");
  if (!inspectorSlot) return;

  const updateInspector = (card) => {
    labState.inspectedCard = card;
    inspectorSlot.innerHTML = renderInspectorHtml(card, statMeta, labState.inspectorLocked);
  };

  root.querySelectorAll(".cl-card-wrap").forEach((wrap) => {
    const cardId = wrap.dataset.cardId;
    const card = cardLookup.get(cardId);
    if (!card) return;

    let holdTimer = null;

    wrap.addEventListener("mouseenter", () => {
      if (!labState.inspectorLocked) updateInspector(card);
    });

    wrap.addEventListener("mouseleave", () => {
      if (!labState.inspectorLocked) updateInspector(null);
    });

    wrap.addEventListener("pointerdown", () => {
      holdTimer = setTimeout(() => {
        labState.inspectorLocked = true;
        updateInspector(card);
      }, 350);
    });

    const clearHold = () => {
      if (holdTimer) {
        clearTimeout(holdTimer);
        holdTimer = null;
      }
    };

    wrap.addEventListener("pointerup", clearHold);
    wrap.addEventListener("pointercancel", clearHold);

    wrap.addEventListener("click", () => {
      if (labState.inspectorLocked && labState.inspectedCard?.id === card.id) {
        labState.inspectorLocked = false;
        updateInspector(null);
      } else {
        labState.inspectorLocked = true;
        updateInspector(card);
      }
    });
  });
}

export function renderCardLabTab(container, cardsData) {
  const cards = cardsData?.cards || [];
  const statMeta = cardsData?.statMeta || {};

  if (!labState.selectedCardId && cards.length > 0) {
    labState.selectedCardId = cards[0].id;
  }
  if (!labState.duoPartnerId && cards.length > 1) {
    labState.duoPartnerId = cards[1].id;
  }

  const filteredCards =
    labState.tierFilter === "All"
      ? cards
      : cards.filter((c) => c.tier === labState.tierFilter);

  const primaryCard =
    filteredCards.find((c) => c.id === labState.selectedCardId) ||
    filteredCards[0] ||
    cards[0];

  if (primaryCard) labState.selectedCardId = primaryCard.id;

  const partnerCard = cards.find((c) => c.id === labState.duoPartnerId) || cards[1] || cards[0];
  const displayCard = labState.duoMode ? buildDuoCard(primaryCard, partnerCard) : primaryCard;

  const cardLookup = new Map();
  if (displayCard) cardLookup.set(displayCard.id, displayCard);

  const presetSets = [
    {
      title: "1. Bristol Maroon FUT",
      desc: "Modern Ultimate Team shield & crests in Bristol Maroon.",
      theme: "fut",
      items: [
        { tier: "Season", shape: "fut-shield", palette: "white", effect: "none" },
        { tier: "Veteran", shape: "fut-shield", palette: "bronze", effect: "shimmer" },
        { tier: "Talisman", shape: "winged-crest", palette: "maroon", effect: "shimmer" },
        { tier: "EUSA", shape: "wave-crest", palette: "ocean", effect: "holo" },
        { tier: "Immortal", shape: "trophy-banner", palette: "gold", effect: "glow" },
        { tier: "Duo", shape: "twin-crest", palette: "obsidian", effect: "holo" },
      ],
    },
    {
      title: "2. 16-Bit Retro Top Trumps",
      desc: "Crisp 90s white-base chamfered cards with retro toppers.",
      theme: "retro",
      items: [
        { tier: "Season", shape: "retro-chamfer", palette: "white", effect: "none" },
        { tier: "Veteran", shape: "retro-chamfer", palette: "bronze", effect: "none" },
        { tier: "Talisman", shape: "polo-cap", palette: "maroon", effect: "shimmer" },
        { tier: "EUSA", shape: "wave-crest", palette: "ocean", effect: "none" },
        { tier: "Immortal", shape: "trophy-banner", palette: "gold", effect: "shimmer" },
        { tier: "Duo", shape: "twin-crest", palette: "obsidian", effect: "crt" },
      ],
    },
    {
      title: "3. Dark Neon Arcade",
      desc: "High-contrast CRT arcade cards with neon glow & scanlines.",
      theme: "neon",
      items: [
        { tier: "Season", shape: "goal-frame", palette: "white", effect: "crt" },
        { tier: "Veteran", shape: "retro-chamfer", palette: "bronze", effect: "crt" },
        { tier: "Talisman", shape: "winged-crest", palette: "maroon", effect: "glow" },
        { tier: "EUSA", shape: "wave-crest", palette: "ocean", effect: "glow" },
        { tier: "Immortal", shape: "trophy-banner", palette: "gold", effect: "holo" },
        { tier: "Duo", shape: "twin-crest", palette: "obsidian", effect: "glow" },
      ],
    },
  ];

  // Pick representative cards for presets
  const pickByTier = (tier) => {
    if (tier === "Duo") return buildDuoCard(cards[0], cards[1]);
    return cards.find((c) => c.tier === tier) || cards[0];
  };

  container.innerHTML = `
    <div class="cl-root">
      <div class="cl-subtabs">
        <button data-cl-subtab="builder" class="${labState.subTab === "builder" ? "cl-subtab-active" : ""}">Mix &amp; Match Builder</button>
        <button data-cl-subtab="presets" class="${labState.subTab === "presets" ? "cl-subtab-active" : ""}">Suggested Presets (Full Lineup)</button>
      </div>

      ${
        labState.subTab === "builder"
          ? `
        <div class="cl-builder-layout">
          <div class="cl-controls">
            <div class="cl-control-group">
              <h4>1. Player / Tier Picker</h4>
              <label>Tier Filter:
                <select id="clTierFilter">
                  <option value="All">All (${cards.length})</option>
                  ${LAB_TIERS.map((t) => `<option value="${t}" ${labState.tierFilter === t ? "selected" : ""}>${t}</option>`).join("")}
                </select>
              </label>
              <label>Player Card:
                <select id="clPlayerSelect">
                  ${filteredCards
                    .slice(0, 120)
                    .map(
                      (c) =>
                        `<option value="${esc(c.id)}" ${c.id === labState.selectedCardId ? "selected" : ""}>${esc(c.name)} (${esc(c.tier)} · ${esc(c.season || c.seasons?.[0] || "")})</option>`
                    )
                    .join("")}
                </select>
              </label>
              <label><input type="checkbox" id="clDuoToggle" ${labState.duoMode ? "checked" : ""} /> Mock Duo Card (gpg / 2)</label>
              ${
                labState.duoMode
                  ? `<label>Partner:
                      <select id="clPartnerSelect">
                        ${cards
                          .slice(0, 80)
                          .map((c) => `<option value="${esc(c.id)}" ${c.id === labState.duoPartnerId ? "selected" : ""}>${esc(c.name)} (${esc(c.tier)})</option>`)
                          .join("")}
                      </select>
                    </label>`
                  : ""
              }
            </div>

            <div class="cl-control-group">
              <h4>2. Theme Base</h4>
              <select id="clThemeSelect">
                ${THEMES.map((t) => `<option value="${t.id}" ${labState.theme === t.id ? "selected" : ""}>${esc(t.label)}</option>`).join("")}
              </select>
            </div>

            <div class="cl-control-group">
              <h4>3. Shape &amp; Water-Polo Topper</h4>
              <select id="clShapeSelect">
                ${SHAPES.map((s) => `<option value="${s.id}" ${labState.shape === s.id ? "selected" : ""}>${esc(s.label)}</option>`).join("")}
              </select>
            </div>

            <div class="cl-control-group">
              <h4>4. Tier Colour Palette</h4>
              <select id="clPaletteSelect">
                ${PALETTES.map((p) => `<option value="${p.id}" ${labState.palette === p.id ? "selected" : ""}>${esc(p.label)}</option>`).join("")}
              </select>
            </div>

            <div class="cl-control-group">
              <h4>5. Visual Effects</h4>
              <select id="clEffectSelect">
                ${EFFECTS.map((e) => `<option value="${e.id}" ${labState.effect === e.id ? "selected" : ""}>${esc(e.label)}</option>`).join("")}
              </select>
            </div>

            <div class="cl-control-group">
              <h4>6. Face Elements</h4>
              <div class="cl-check-grid">
                <label><input type="checkbox" data-cl-el="silhouette" ${labState.elements.silhouette ? "checked" : ""} /> Shadow Silhouette</label>
                <label><input type="checkbox" data-cl-el="season" ${labState.elements.season ? "checked" : ""} /> Season</label>
                <label><input type="checkbox" data-cl-el="team" ${labState.elements.team ? "checked" : ""} /> Team</label>
                <label><input type="checkbox" data-cl-el="tierBadge" ${labState.elements.tierBadge ? "checked" : ""} /> Tier Badge</label>
                <label><input type="checkbox" data-cl-el="position" ${labState.elements.position ? "checked" : ""} /> Position (GK/OUT)</label>
                <label><input type="checkbox" data-cl-el="captain" ${labState.elements.captain ? "checked" : ""} /> Captain [C]</label>
                <label><input type="checkbox" data-cl-el="waterAccent" ${labState.elements.waterAccent ? "checked" : ""} /> Ball/Water Accent</label>
                <label><input type="checkbox" data-cl-el="headlineStats" ${labState.elements.headlineStats ? "checked" : ""} /> 2 Headline Stats</label>
              </div>
            </div>
          </div>

          <div class="cl-stage">
            <div class="cl-stage-header">
              <strong>Live Card Preview</strong>
              <span class="muted">Hover, long-press (~350ms), or click card to lock Stat Inspector</span>
            </div>
            <div class="cl-preview-area">
              ${displayCard ? renderCardHtml(displayCard, labState, false) : ""}
              <div id="clInspectorSlot">${renderInspectorHtml(labState.inspectedCard, statMeta, labState.inspectorLocked)}</div>
            </div>
          </div>
        </div>
      `
          : `
        <div class="cl-stage">
          <div class="cl-stage-header">
            <strong>Suggested Presets — Full 6-Tier Lineup</strong>
            <span class="muted">Hover, long-press (~350ms), or click any card to inspect full stats</span>
          </div>
          <div style="display:flex; gap:16px; align-items:flex-start; flex-wrap:wrap;">
            <div class="cl-presets-list" style="flex:1; min-width:300px;">
              ${presetSets
                .map(
                  (set) => `
                <div class="cl-preset-row">
                  <strong>${esc(set.title)}</strong> <span class="muted">— ${esc(set.desc)}</span>
                  <div class="cl-preset-cards">
                    ${set.items
                      .map((item) => {
                        const c = pickByTier(item.tier);
                        if (!c) return "";
                        const uniqueCard = { ...c, id: `${set.title}|${item.tier}|${c.id}` };
                        cardLookup.set(uniqueCard.id, uniqueCard);
                        return renderCardHtml(
                          uniqueCard,
                          {
                            theme: set.theme,
                            shape: item.shape,
                            palette: item.palette,
                            effect: item.effect,
                            elements: labState.elements,
                          },
                          true
                        );
                      })
                      .join("")}
                  </div>
                </div>
              `
                )
                .join("")}
            </div>
            <div id="clInspectorSlot">${renderInspectorHtml(labState.inspectedCard, statMeta, labState.inspectorLocked)}</div>
          </div>
        </div>
      `
      }
    </div>
  `;

  // Sub-tab switching
  container.querySelectorAll("[data-cl-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      labState.subTab = btn.dataset.clSubtab;
      labState.inspectorLocked = false;
      labState.inspectedCard = null;
      renderCardLabTab(container, cardsData);
    });
  });

  if (labState.subTab === "builder") {
    container.querySelector("#clTierFilter")?.addEventListener("change", (e) => {
      labState.tierFilter = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clPlayerSelect")?.addEventListener("change", (e) => {
      labState.selectedCardId = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clDuoToggle")?.addEventListener("change", (e) => {
      labState.duoMode = e.target.checked;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clPartnerSelect")?.addEventListener("change", (e) => {
      labState.duoPartnerId = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clThemeSelect")?.addEventListener("change", (e) => {
      labState.theme = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clShapeSelect")?.addEventListener("change", (e) => {
      labState.shape = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clPaletteSelect")?.addEventListener("change", (e) => {
      labState.palette = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelector("#clEffectSelect")?.addEventListener("change", (e) => {
      labState.effect = e.target.value;
      renderCardLabTab(container, cardsData);
    });
    container.querySelectorAll("[data-cl-el]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        labState.elements[cb.dataset.clEl] = e.target.checked;
        renderCardLabTab(container, cardsData);
      });
    });
  }

  attachCardInteractions(container, cardLookup, statMeta);
}

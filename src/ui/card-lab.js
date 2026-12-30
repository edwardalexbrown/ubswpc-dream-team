// Card Lab — Standalone zero-engine UI playground for UBSWPC Dream Team
import {
  LAB_TIERS,
  SUGGESTED_TIERS,
  THEMES,
  BODY_SHAPES,
  TOP_SHAPES,
  TOPPERS,
  TEXT_TOPPERS,
  PATTERNS,
  FRAMES,
  TYPOGRAPHY,
  NAME_BANNERS,
  EFFECTS,
  SILHOUETTE_TYPES,
  SILHOUETTES,
  SILHOUETTE_BY_ID,
  SILHOUETTE_GLITCHES,
  COLOR_SWATCHES,
  COLOR_PRESETS,
  ELEMENT_KEYS,
  esc,
  fmtStat,
  normalizeHex,
  computeCardColorVars,
  getCardPolygonPoints,
  polygonToClipPath,
  sanitizeSvgMarkup,
  buildShadeTintMatrix,
  resolveSilhouetteColor,
  encodeDesignCode,
  decodeDesignCode,
  resolveBannerColors,
  topperSvg,
  renderCardHtml,
} from "./card-renderer.js";
import {
  TIER_ORDER,
  DEFAULT_TIER_CODES,
  getTierDesignCodes,
  setTierDesignCode,
} from "./card-designs.js";

export {
  LAB_TIERS,
  SUGGESTED_TIERS,
  THEMES,
  BODY_SHAPES,
  TOP_SHAPES,
  TOPPERS,
  TEXT_TOPPERS,
  PATTERNS,
  FRAMES,
  TYPOGRAPHY,
  NAME_BANNERS,
  EFFECTS,
  SILHOUETTE_TYPES,
  SILHOUETTES,
  SILHOUETTE_GLITCHES,
  COLOR_SWATCHES,
  COLOR_PRESETS,
  computeCardColorVars,
  getCardPolygonPoints,
  polygonToClipPath,
  buildShadeTintMatrix,
  resolveSilhouetteColor,
  encodeDesignCode,
  decodeDesignCode,
  resolveBannerColors,
  renderCardHtml,
};

const labState = {
  subTab: "builder", // "builder" | "presets"
  tierFilter: "All",
  selectedCardId: null,
  duoMode: false,
  duoPartnerId: null,
  suggestedTier: "Any",
  theme: "fut",
  bodyShape: "shd",
  topShape: "fnt",
  topper: "non",
  topperTitle: "",
  topperColor: "auto",
  pattern: "met",
  frame: "bvl",
  typography: "mod",
  nameBanner: "rib",
  bannerBg: "auto",
  bannerText: "auto",
  effect: "shm",
  silhouette: "m01",
  silhouetteColor: "auto",
  silhouetteGlitch: "non",
  colorPreset: "maroon",
  colors: { ...COLOR_PRESETS[1].colors },
  borderGradient: false,
  customSilhouette: { kind: null, dataUrl: "", svgText: "" },
  elements: {
    silhouette: true,
    season: true,
    team: true,
    tierBadge: false,
    position: false,
    captain: false,
    waterAccent: true,
    headlineStats: true,
  },
  builderClickMode: "edit", // "edit" | "lock"
  activeElement: null, // null | "header" | "silhouette" | "banner" | "stats" | "surface"
  openDropdown: null, // null | string key of persistent open dropdown
  activeBattleTier: null, // null | "Career" | "Prime" | "Talisman" | "EUSA" | "Immortal"
  codeMessage: "",
  codeIsError: false,
  inspectorLocked: false,
  inspectedCard: null,
};

// =========================================================
// DUO CARD HELPER
// =========================================================

function buildCardSearchIndex(list) {
  const options = [];
  const byLabel = new Map();
  const labelById = new Map();
  for (const c of list) {
    let label = `${c.name} (${c.tier} · ${c.season || c.seasons?.[0] || ""})`;
    if (byLabel.has(label.toLowerCase())) {
      label = `${c.name} (${c.tier} · ${c.season || c.seasons?.[0] || ""} · ${c.team || c.id})`;
    }
    byLabel.set(label.toLowerCase(), c.id);
    labelById.set(c.id, label);
    options.push({ id: c.id, label });
  }
  return { options, byLabel, labelById };
}

function buildDuoCard(primary, partner) {
  if (!primary || !partner) return primary;
  const stats = {};
  for (const k of Object.keys(primary.stats || {})) {
    const a = primary.stats[k];
    const b = partner.stats?.[k];
    if (typeof a === "number" && typeof b === "number") {
      stats[k] = Number(((a + b) / 2).toFixed(2));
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
      const isBuilderEditCard =
        labState.subTab === "builder" &&
        labState.builderClickMode === "edit" &&
        Boolean(wrap.closest(".cl-preview-card-stage"));
      if (isBuilderEditCard) return;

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

// =========================================================
// SUGGESTED PRESETS (5 FULL 6-TIER LINEUPS)
// =========================================================

function presetById(id) {
  return COLOR_PRESETS.find((p) => p.id === id)?.colors || COLOR_PRESETS[0].colors;
}

const PRESET_SETS = [
  {
    id: "fut",
    title: "1. Bristol Maroon FUT",
    desc: "Modern Ultimate Team shields, arched/crown tops, metallic bevels & foil sheen.",
    items: [
      { suggestedTier: "Career", theme: "fut", bodyShape: "shd", topShape: "flt", topper: "typ", pattern: "met", frame: "sld", typography: "mod", nameBanner: "rib", effect: "non", silhouette: "m01", colors: presetById("white") },
      { suggestedTier: "Prime", theme: "fut", bodyShape: "shd", topShape: "arc", topper: "typ", pattern: "str", frame: "bvl", typography: "spt", nameBanner: "rib", effect: "shm", silhouette: "m04", colors: presetById("bronze") },
      { suggestedTier: "Talisman", theme: "fut", bodyShape: "tpr", topShape: "wng", topper: "lrl", pattern: "sun", frame: "dbl", typography: "spt", nameBanner: "sls", effect: "fol", silhouette: "m10", colors: presetById("maroon") },
      { suggestedTier: "EUSA", theme: "fut", bodyShape: "shd", topShape: "wav", topper: "wav", pattern: "rip", frame: "bvl", typography: "mod", nameBanner: "rib", effect: "cst", silhouette: "m11", colors: presetById("ocean") },
      { suggestedTier: "Immortal", theme: "fut", bodyShape: "tpr", topShape: "crn", topper: "trp", pattern: "sun", frame: "bvl", typography: "srf", nameBanner: "rib", effect: "glt", silhouette: "m06", colors: presetById("gold") },
      { suggestedTier: "Duo", theme: "fut", bodyShape: "shd", topShape: "twn", topper: "crn", pattern: "met", frame: "dbl", typography: "mod", nameBanner: "sls", effect: "hol", silhouette: "m09", colors: presetById("obsidian") },
    ],
  },
  {
    id: "retro",
    title: "2. 16-Bit Retro Top Trumps",
    desc: "Crisp chamfered Top Trumps print layouts with halftone dots, stitched borders & serif headers.",
    items: [
      { suggestedTier: "Career", theme: "classic", bodyShape: "rect", topShape: "flt", topper: "typ", pattern: "non", frame: "dbl", typography: "srf", nameBanner: "cln", effect: "non", silhouette: "r01", colors: presetById("retro-crm") },
      { suggestedTier: "Prime", theme: "retro", bodyShape: "chm", topShape: "flt", topper: "bal", pattern: "hlt", frame: "dsh", typography: "16b", nameBanner: "rib", effect: "non", silhouette: "r05", colors: presetById("bronze") },
      { suggestedTier: "Talisman", theme: "retro", bodyShape: "chm", topShape: "arc", topper: "cap", pattern: "str", frame: "dbl", typography: "16b", nameBanner: "rib", effect: "shm", silhouette: "r10", colors: presetById("maroon") },
      { suggestedTier: "EUSA", theme: "retro", bodyShape: "chm", topShape: "wav", topper: "wav", pattern: "rip", frame: "dsh", typography: "16b", nameBanner: "cln", effect: "cst", silhouette: "r07", colors: presetById("ocean") },
      { suggestedTier: "Immortal", theme: "classic", bodyShape: "chm", topShape: "crn", topper: "trp", pattern: "sun", frame: "dbl", typography: "srf", nameBanner: "rib", effect: "glt", silhouette: "r04", colors: presetById("gold") },
      { suggestedTier: "Duo", theme: "retro", bodyShape: "tkt", topShape: "twn", topper: "lrl", pattern: "hlt", frame: "brk", typography: "16b", nameBanner: "sls", effect: "crt", silhouette: "r09", colors: presetById("obsidian") },
    ],
  },
  {
    id: "8bit",
    title: "3. 8-Bit Pixel Cartridge",
    desc: "Stepped pixel tops, chunky pixel corners, dithered grids & blocky 8-bit swimmer art.",
    items: [
      { suggestedTier: "Career", theme: "8bit", bodyShape: "pix", topShape: "pxs", topper: "typ", pattern: "pxd", frame: "pix", typography: "8bt", nameBanner: "pix", effect: "non", silhouette: "r05", colors: presetById("8bit-gb") },
      { suggestedTier: "Prime", theme: "8bit", bodyShape: "pix", topShape: "pxs", topper: "bal", pattern: "pxd", frame: "pix", typography: "8bt", nameBanner: "pix", effect: "shm", silhouette: "r12", colors: presetById("8bit-nes") },
      { suggestedTier: "Talisman", theme: "8bit", bodyShape: "pix", topShape: "twn", topper: "crn", pattern: "str", frame: "pix", typography: "8bt", nameBanner: "pix", effect: "glw", silhouette: "r01", colors: presetById("maroon") },
      { suggestedTier: "EUSA", theme: "8bit", bodyShape: "pix", topShape: "pxs", topper: "wav", pattern: "rip", frame: "pix", typography: "8bt", nameBanner: "pix", effect: "cst", silhouette: "r11", colors: presetById("ocean") },
      { suggestedTier: "Immortal", theme: "8bit", bodyShape: "pix", topShape: "crn", topper: "trp", pattern: "pxd", frame: "pix", typography: "8bt", nameBanner: "pix", effect: "spk", silhouette: "r06", colors: presetById("gold") },
      { suggestedTier: "Duo", theme: "8bit", bodyShape: "pix", topShape: "twn", topper: "mrq", pattern: "pxd", frame: "pix", typography: "8bt", nameBanner: "pix", effect: "crt", silhouette: "r09", colors: presetById("arcade-cyb") },
    ],
  },
  {
    id: "arcade",
    title: "4. Cabinet Arcade",
    desc: "Ticket notches, glowing marquee toppers, perspective grids & high-energy sports type.",
    items: [
      { suggestedTier: "Career", theme: "arcade", bodyShape: "tkt", topShape: "flt", topper: "mrq", pattern: "arc", frame: "brk", typography: "spt", nameBanner: "arc", effect: "crt", silhouette: "m05", colors: presetById("arcade-emr") },
      { suggestedTier: "Prime", theme: "arcade", bodyShape: "tkt", topShape: "chv", topper: "gol", pattern: "arc", frame: "neo", typography: "spt", nameBanner: "arc", effect: "shm", silhouette: "m07", colors: presetById("bronze") },
      { suggestedTier: "Talisman", theme: "arcade", bodyShape: "tpr", topShape: "wng", topper: "mrq", pattern: "sun", frame: "neo", typography: "spt", nameBanner: "sls", effect: "glw", silhouette: "m08", colors: presetById("maroon") },
      { suggestedTier: "EUSA", theme: "arcade", bodyShape: "tkt", topShape: "wav", topper: "wav", pattern: "rip", frame: "neo", typography: "mod", nameBanner: "arc", effect: "cst", silhouette: "m12", colors: presetById("ocean") },
      { suggestedTier: "Immortal", theme: "arcade", bodyShape: "tpr", topShape: "crn", topper: "typ", pattern: "arc", frame: "neo", typography: "spt", nameBanner: "arc", effect: "spk", silhouette: "m14", colors: presetById("gold") },
      { suggestedTier: "Duo", theme: "arcade", bodyShape: "tkt", topShape: "twn", topper: "mrq", pattern: "arc", frame: "neo", typography: "8bt", nameBanner: "arc", effect: "hol", silhouette: "m09", colors: presetById("arcade-cyb") },
    ],
  },
  {
    id: "neon",
    title: "5. Dark CRT Neon",
    desc: "Deep obsidian & cyber gradients with scanlines, neon borders & holographic caustics.",
    items: [
      { suggestedTier: "Career", theme: "neon", bodyShape: "rect", topShape: "fnt", topper: "gol", pattern: "arc", frame: "neo", typography: "mod", nameBanner: "arc", effect: "crt", silhouette: "m15", colors: presetById("arcade-emr") },
      { suggestedTier: "Prime", theme: "neon", bodyShape: "chm", topShape: "chv", topper: "bal", pattern: "hlt", frame: "brk", typography: "spt", nameBanner: "sls", effect: "glt", silhouette: "m02", colors: presetById("bronze") },
      { suggestedTier: "Talisman", theme: "neon", bodyShape: "tpr", topShape: "wng", topper: "typ", pattern: "sun", frame: "neo", typography: "mod", nameBanner: "arc", effect: "glw", silhouette: "m03", colors: presetById("arcade-cyb") },
      { suggestedTier: "EUSA", theme: "neon", bodyShape: "shd", topShape: "wav", topper: "wav", pattern: "rip", frame: "neo", typography: "mod", nameBanner: "rib", effect: "cst", silhouette: "m13", colors: presetById("ocean") },
      { suggestedTier: "Immortal", theme: "neon", bodyShape: "tpr", topShape: "crn", topper: "trp", pattern: "met", frame: "neo", typography: "spt", nameBanner: "arc", effect: "fol", silhouette: "m01", colors: presetById("gold") },
      { suggestedTier: "Duo", theme: "neon", bodyShape: "shd", topShape: "twn", topper: "crn", pattern: "arc", frame: "neo", typography: "mod", nameBanner: "arc", effect: "hol", silhouette: "m09", colors: presetById("obsidian") },
    ],
  },
];

// =========================================================
// LIVE DOM HELPERS (Avoid destroying <input type="color">)
// =========================================================

function swatchRowHtml(slotKey, activeHex, disabled = false) {
  const normActive = activeHex ? normalizeHex(activeHex, "") : "";
  return `
    <div class="cl-swatch-row" data-cl-swatch-group="${esc(slotKey)}">
      ${COLOR_SWATCHES.map((hex) => {
        const active = !disabled && normActive === hex ? "is-active" : "";
        return `<button type="button" class="cl-swatch-btn ${active}" data-cl-swatch-slot="${esc(slotKey)}" data-cl-swatch-hex="${hex}" style="background:${hex}" title="${hex}" aria-label="${esc(slotKey)} ${hex}"></button>`;
      }).join("")}
    </div>
  `;
}

function extraColorRowHtml(key, label, effHex, isAuto, ids = {}) {
  const autoAttr = ids.autoId ? `id="${ids.autoId}" ` : "";
  const pickAttr = ids.pickerId ? `id="${ids.pickerId}" ` : "";
  const hexAttr = ids.hexId ? `id="${ids.hexId}" ` : "";
  return `
    <div class="cl-sil-color-head">
      <strong>${esc(label)}</strong>
      <label style="gap:4px;"><input type="checkbox" ${autoAttr}data-cl-auto="${esc(key)}" ${isAuto ? "checked" : ""} /> Auto</label>
    </div>
    <div class="cl-color-row">
      <span>Colour</span>
      <input type="color" ${pickAttr}data-cl-extra-color="${esc(key)}" value="${esc(effHex)}" />
      <input type="text" maxlength="7" ${hexAttr}data-cl-extra-hex="${esc(key)}" value="${esc(effHex)}" />
      <button type="button" class="cl-color-cp-btn" data-cl-copy-hex="${esc(key)}" title="Copy hex">Copy</button>
      <button type="button" class="cl-color-cp-btn" data-cl-paste-hex="${esc(key)}" title="Paste hex">Paste</button>
    </div>
    ${swatchRowHtml(key, effHex, isAuto)}
  `;
}

function paletteSlotHtml(key, label, hex) {
  const borderGradToggle =
    key === "border"
      ? `<label class="cl-border-grad-toggle" style="display:flex;align-items:center;gap:6px;font-size:11px;margin:2px 0 4px;"><input type="checkbox" data-cl-border-grad="1" ${labState.borderGradient ? "checked" : ""} /> Match BG Gradient</label>`
      : "";
  return `
    <div class="cl-color-slot">
      <div class="cl-color-row">
        <span>${esc(label)}</span>
        <input type="color" data-cl-color="${esc(key)}" value="${esc(hex)}" />
        <input type="text" maxlength="7" data-cl-hex="${esc(key)}" value="${esc(hex)}" />
        <button type="button" class="cl-color-cp-btn" data-cl-copy-hex="${esc(key)}" title="Copy hex">Copy</button>
        <button type="button" class="cl-color-cp-btn" data-cl-paste-hex="${esc(key)}" title="Paste hex">Paste</button>
      </div>
      ${borderGradToggle}
      ${swatchRowHtml(key, hex)}
    </div>
  `;
}

function persistentDropdownHtml({ key, label, kind = "prop", prop = "", options, selectedId }) {
  const isOpen = labState.openDropdown === key;
  const selected = options.find((o) => o.id === selectedId) || options[0];
  const selectedLabel = selected ? selected.label : "";
  return `
    <div class="cl-dd-row" data-cl-dd-key="${esc(key)}">
      <div class="cl-dd-head">
        <span>${esc(label)}:</span>
        <button type="button" class="cl-dd-trigger ${isOpen ? "is-open" : ""}" data-cl-dd-toggle="${esc(key)}" aria-expanded="${isOpen ? "true" : "false"}">
          <span class="cl-dd-trigger-label">${esc(selectedLabel)}</span>
          <span class="cl-dd-caret">${isOpen ? "▲" : "▼"}</span>
        </button>
      </div>
      ${
        isOpen
          ? `<div class="cl-dd-menu" data-cl-dd-menu="${esc(key)}" role="listbox">
              ${options
                .map(
                  (o) =>
                    `<button type="button" class="cl-dd-opt ${o.id === selectedId ? "is-selected" : ""}" data-cl-dd-opt="${esc(key)}" data-cl-dd-kind="${esc(kind)}" data-cl-dd-prop="${esc(prop)}" data-cl-dd-val="${esc(o.id)}" role="option" aria-selected="${o.id === selectedId ? "true" : "false"}">${esc(o.label)}</button>`
                )
                .join("")}
            </div>`
          : ""
      }
    </div>
  `;
}

function optionSelectHtml(label, prop, options, selectedId, scope = "pop", kind = "prop") {
  return persistentDropdownHtml({
    key: `${scope}:${prop || kind}`,
    label,
    kind,
    prop,
    options,
    selectedId,
  });
}

const POPOVER_TITLES = {
  header: "Top Edge, Topper & Badges",
  silhouette: "Silhouette & Water Wave",
  banner: "Name Banner & Typography",
  stats: "Headline Stats",
  surface: "Card Base, Shape, Frame & FX",
};

function topperTitleControlHtml(idAttr) {
  const supportsText = TEXT_TOPPERS.has(labState.topper);
  return `
    <div class="cl-topper-title-wrap" style="margin-top:4px;">
      <label style="display:flex;align-items:center;justify-content:space-between;gap:6px;">
        <span>Topper Title Text:</span>
        <span style="display:flex;align-items:center;gap:4px;flex:1;max-width:210px;">
          <input ${idAttr} data-cl-topper-title="1" type="text" maxlength="24"
            value="${esc(labState.topperTitle || "")}"
            placeholder="${supportsText ? "Auto (card tier)" : "Text topper required"}"
            ${supportsText ? "" : "disabled"}
            style="width:100%;font-size:12px;padding:3px 6px;" />
          <button type="button" data-cl-clear-topper-title="1" class="btn-sm" ${supportsText && labState.topperTitle ? "" : "disabled"} title="Reset to card tier">Auto</button>
        </span>
      </label>
      ${supportsText ? "" : `<div class="muted" style="font-size:11px;margin-top:2px;">Select a text topper (e.g. Card Type Crest or [1] Pixel toppers) to customise.</div>`}
    </div>
  `;
}

function renderElementPopoverHtml(zone, { currentSilType, posesForType, effSilColor, isSilColorAuto, effTopperColor, isTopperColorAuto, bannerColors }) {
  if (!zone || !POPOVER_TITLES[zone]) return "";
  let bodyHtml = "";

  if (zone === "header") {
    bodyHtml = `
      ${optionSelectHtml("Top Edge Cut", "topShape", TOP_SHAPES, labState.topShape)}
      ${optionSelectHtml("Topper Emblem", "topper", TOPPERS, labState.topper)}
      ${topperTitleControlHtml('id="clPopTopperTitleInput"')}
      <div class="cl-sil-color-box">
        ${extraColorRowHtml("topperColor", "Topper Colour", effTopperColor, isTopperColorAuto)}
      </div>
      <div class="cl-check-grid">
        <label><input type="checkbox" data-cl-el="captain" ${labState.elements.captain ? "checked" : ""} /> Captain [C]</label>
      </div>
      ${paletteSlotHtml("border", "Border", labState.colors.border)}
      ${paletteSlotHtml("accent", "Accent", labState.colors.accent)}
    `;
  } else if (zone === "silhouette") {
    bodyHtml = `
      ${optionSelectHtml("Style / Type", "silType", SILHOUETTE_TYPES, currentSilType, "pop", "silType")}
      ${
        currentSilType === "cst"
          ? `<div class="muted" style="font-size:11px;">Use section 6 on the left to upload or paste custom SVG.</div>`
          : optionSelectHtml("Pose / Art", "silhouette", posesForType, labState.silhouette)
      }
      <div class="cl-sil-color-box">
        ${extraColorRowHtml("silhouette", "Silhouette Colour", effSilColor, isSilColorAuto)}
      </div>
      ${optionSelectHtml("Picture Glitch", "silhouetteGlitch", SILHOUETTE_GLITCHES, labState.silhouetteGlitch)}
      <div class="cl-check-grid">
        <label><input type="checkbox" data-cl-el="silhouette" ${labState.elements.silhouette ? "checked" : ""} /> Silhouette</label>
        <label><input type="checkbox" data-cl-el="waterAccent" ${labState.elements.waterAccent ? "checked" : ""} /> Water Wave</label>
      </div>
    `;
  } else if (zone === "banner") {
    bodyHtml = `
      ${optionSelectHtml("Name Banner", "nameBanner", NAME_BANNERS, labState.nameBanner)}
      ${optionSelectHtml("Typography", "typography", TYPOGRAPHY, labState.typography)}
      <div class="cl-sil-color-box">
        ${extraColorRowHtml("bannerBg", "Banner BG", bannerColors.bg, bannerColors.isBgAuto)}
        ${extraColorRowHtml("bannerText", "Banner Text", bannerColors.fg, bannerColors.isFgAuto)}
      </div>
      <div class="cl-check-grid">
        <label><input type="checkbox" data-cl-el="season" ${labState.elements.season ? "checked" : ""} /> Season</label>
        <label><input type="checkbox" data-cl-el="team" ${labState.elements.team ? "checked" : ""} /> Team</label>
      </div>
    `;
  } else if (zone === "stats") {
    bodyHtml = `
      <div class="cl-check-grid">
        <label><input type="checkbox" data-cl-el="headlineStats" ${labState.elements.headlineStats ? "checked" : ""} /> Show 2 Stats</label>
      </div>
      ${optionSelectHtml("Typography", "typography", TYPOGRAPHY, labState.typography)}
      ${paletteSlotHtml("text", "Text", labState.colors.text)}
      ${paletteSlotHtml("accent", "Accent", labState.colors.accent)}
    `;
  } else if (zone === "surface") {
    bodyHtml = `
      ${optionSelectHtml("Theme Base", "theme", THEMES, labState.theme)}
      ${optionSelectHtml("Body Outline", "bodyShape", BODY_SHAPES, labState.bodyShape)}
      ${optionSelectHtml("Top Edge Cut", "topShape", TOP_SHAPES, labState.topShape)}
      ${optionSelectHtml("Pattern", "pattern", PATTERNS, labState.pattern)}
      ${optionSelectHtml("Frame / Border", "frame", FRAMES, labState.frame)}
      ${optionSelectHtml("Visual Effect", "effect", EFFECTS, labState.effect)}
      ${paletteSlotHtml("bg1", "BG Top", labState.colors.bg1)}
      ${paletteSlotHtml("bg2", "BG Bottom", labState.colors.bg2)}
      ${paletteSlotHtml("border", "Border", labState.colors.border)}
    `;
  }

  return `
    <div id="clElPopover" class="cl-el-popover" data-cl-zone="${esc(zone)}">
      <div class="cl-el-popover-head">
        <strong>${esc(POPOVER_TITLES[zone])}</strong>
        <button type="button" id="clPopoverCloseBtn" class="cl-popover-close" aria-label="Close element menu">&times;</button>
      </div>
      <div class="cl-el-popover-body">
        ${bodyHtml}
      </div>
    </div>
  `;
}

function syncSwatchHighlights(container) {
  const effSil = resolveSilhouetteColor(labState.silhouetteColor, labState.colors.text);
  const isTopperAuto = !labState.topperColor || labState.topperColor === "auto";
  const effTopper = resolveSilhouetteColor(labState.topperColor, labState.colors.text);
  const banner = resolveBannerColors(labState);
  const effMap = {
    silhouette: { val: labState.silhouetteColor === "auto" ? "" : normalizeHex(labState.silhouetteColor, ""), eff: effSil, auto: labState.silhouetteColor === "auto" },
    topperColor: { val: isTopperAuto ? "" : normalizeHex(labState.topperColor, ""), eff: effTopper, auto: isTopperAuto },
    bannerBg: { val: banner.isBgAuto ? "" : banner.bg, eff: banner.bg, auto: banner.isBgAuto },
    bannerText: { val: banner.isFgAuto ? "" : banner.fg, eff: banner.fg, auto: banner.isFgAuto },
  };

  container.querySelectorAll("[data-cl-swatch-group]").forEach((group) => {
    const slot = group.dataset.clSwatchGroup;
    const activeVal = effMap[slot]
      ? effMap[slot].val
      : normalizeHex(labState.colors[slot], "");
    group.querySelectorAll(".cl-swatch-btn").forEach((btn) => {
      btn.classList.toggle("is-active", activeVal !== "" && btn.dataset.clSwatchHex === activeVal);
    });
  });

  // Sync palette inputs & extra colour pickers/checkboxes across sidebar and floating popover
  for (const [key, hex] of Object.entries(labState.colors)) {
    container.querySelectorAll(`[data-cl-color="${key}"]`).forEach((el) => { if (el.value !== hex) el.value = hex; });
    container.querySelectorAll(`[data-cl-hex="${key}"]`).forEach((el) => { if (el.value !== hex) el.value = hex; });
  }
  for (const [key, info] of Object.entries(effMap)) {
    container.querySelectorAll(`[data-cl-auto="${key}"]`).forEach((el) => { el.checked = info.auto; });
    container.querySelectorAll(`[data-cl-extra-color="${key}"]`).forEach((el) => { if (el.value !== info.eff) el.value = info.eff; });
    container.querySelectorAll(`[data-cl-extra-hex="${key}"]`).forEach((el) => { if (el.value !== info.eff) el.value = info.eff; });
  }
}

function syncLiveCardPreview(container) {
  const shell = container.querySelector(".cl-preview-area .cl-card-shell");
  if (shell) {
    const vars = computeCardColorVars(labState.colors);
    const banner = resolveBannerColors(labState);
    if (banner.hasBg) shell.style.setProperty("--cl-nb-bg", banner.bg);
    else shell.style.removeProperty("--cl-nb-bg");
    if (banner.hasFg) shell.style.setProperty("--cl-nb-fg", banner.fg);
    else shell.style.removeProperty("--cl-nb-fg");
    if (labState.topperColor && labState.topperColor !== "auto") {
      shell.style.setProperty("--cl-topper-fg", resolveSilhouetteColor(labState.topperColor, labState.colors.text));
    } else {
      shell.style.removeProperty("--cl-topper-fg");
    }

    for (const [k, v] of Object.entries(vars)) {
      shell.style.setProperty(k, v);
    }
    const identity = shell.querySelector(".cl-card-identity");
    if (identity) {
      identity.classList.toggle("cl-banner-has-bg", banner.hasBg);
      identity.classList.toggle("cl-banner-has-fg", banner.hasFg);
    }
    const effSil = resolveSilhouetteColor(labState.silhouetteColor, labState.colors.text);
    const matrix = buildShadeTintMatrix(effSil);
    shell.querySelectorAll("[data-cl-sil-matrix]").forEach((fe) => {
      fe.setAttribute("values", matrix);
    });
    shell.querySelectorAll(".cl-silhouette-svg, .cl-silhouette-custom-svg").forEach((el) => {
      el.style.color = effSil;
    });
  }
  syncSwatchHighlights(container);
  const codeOut = container.querySelector("#clDesignCodeOutput");
  if (codeOut) {
    codeOut.value = encodeDesignCode(labState);
  }
  const saveBtn = container.querySelector("#clSaveBattleTierBtn");
  if (saveBtn) {
    const targetTier = labState.activeBattleTier || (TIER_ORDER.includes(labState.suggestedTier) ? labState.suggestedTier : null);
    saveBtn.disabled = !targetTier;
    saveBtn.textContent = targetTier ? `Save to Battle (${targetTier})` : "Save to Battle";
  }
}

function copyTextWithFeedback(text, btn, defaultLabel) {
  const showDone = () => {
    if (!btn) return;
    btn.textContent = "Copied!";
    setTimeout(() => {
      if (btn.isConnected) btn.textContent = defaultLabel;
    }, 1300);
  };
  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(text).then(showDone).catch(() => {});
  } else {
    const tmp = document.createElement("textarea");
    tmp.value = text;
    document.body.appendChild(tmp);
    tmp.select();
    document.execCommand("copy");
    tmp.remove();
    showDone();
  }
}

function randomizeLabDesign() {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
  const preset = COLOR_PRESETS[Math.floor(Math.random() * COLOR_PRESETS.length)];
  const nonCustomSil = SILHOUETTES.filter((s) => s.id !== "cst");
  labState.theme = pick(THEMES);
  labState.bodyShape = pick(BODY_SHAPES);
  labState.topShape = pick(TOP_SHAPES);
  labState.topper = pick(TOPPERS);
  labState.pattern = pick(PATTERNS);
  labState.frame = pick(FRAMES);
  labState.typography = pick(TYPOGRAPHY);
  labState.nameBanner = pick(NAME_BANNERS);
  labState.bannerBg = "auto";
  labState.bannerText = "auto";
  labState.effect = pick(EFFECTS);
  if (PATTERNS.find((p) => p.id === labState.pattern)?.animated) {
    labState.effect = "non";
  }
  labState.silhouette = nonCustomSil[Math.floor(Math.random() * nonCustomSil.length)].id;
  labState.silhouetteColor = "auto";
  labState.colorPreset = preset.id;
  labState.colors = { ...preset.colors };
  labState.codeMessage = "Randomized design.";
  labState.codeIsError = false;
}

// =========================================================
// MAIN RENDERER
// =========================================================

export function renderCardLabTab(container, cardsData) {
  const cards = cardsData?.cards || [];
  const statMeta = cardsData?.statMeta || {};

  if (!labState.selectedCardId && cards.length > 0) {
    const defaultCard =
      cards.find((c) => c.name === "Edward Brown" && c.tier === "Career") ||
      cards[0];
    labState.selectedCardId = defaultCard.id;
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
  const playerIndex = buildCardSearchIndex(filteredCards);
  const partnerIndex = labState.duoMode ? buildCardSearchIndex(cards) : null;

  const cardLookup = new Map();
  if (displayCard) cardLookup.set(displayCard.id, displayCard);

  const pickByTier = (tier) => {
    if (tier === "Duo") return buildDuoCard(cards[0], cards[1]);
    return cards.find((c) => c.tier === tier) || cards[0];
  };

  const currentCode = encodeDesignCode(labState);
  const currentSilEntry = SILHOUETTE_BY_ID.get(labState.silhouette) || SILHOUETTES[0];
  const currentSilType = currentSilEntry.type;
  const posesForType = SILHOUETTES.filter((s) => s.type === currentSilType);
  const isSilColorAuto = !labState.silhouetteColor || labState.silhouetteColor === "auto";
  const effSilColor = resolveSilhouetteColor(labState.silhouetteColor, labState.colors.text);
  const isTopperColorAuto = !labState.topperColor || labState.topperColor === "auto";
  const effTopperColor = resolveSilhouetteColor(labState.topperColor, labState.colors.text);
  const bannerColors = resolveBannerColors(labState);
  const isEditClickMode = labState.builderClickMode === "edit";
  const battleCodes = getTierDesignCodes();
  const saveTargetTier = labState.activeBattleTier || (TIER_ORDER.includes(labState.suggestedTier) ? labState.suggestedTier : null);
  const battleBarHtml = `
    <div class="cl-battle-bar">
      <span class="cl-battle-bar-label">Battle Mode Designs:</span>
      ${TIER_ORDER.map((tier) => {
        const code = battleCodes[tier];
        const decoded = decodeDesignCode(code);
        const dotBg = decoded.ok ? decoded.statePatch.colors.bg1 : "#7f1428";
        const dotBorder = decoded.ok ? decoded.statePatch.colors.border : "#334155";
        const isOverridden = code !== DEFAULT_TIER_CODES[tier];
        const isActive = labState.activeBattleTier === tier;
        return `
          <button type="button" class="cl-battle-tier-btn ${isActive ? "is-active" : ""}" data-cl-load-battle="${esc(tier)}" title="Load ${esc(tier)} Battle design into editor">
            <span class="cl-battle-dot" style="background:${esc(dotBg)};border-color:${esc(dotBorder)};"></span>
            <span>${esc(tier)}</span>
            ${isOverridden ? `<span class="cl-battle-mod" title="Custom override saved">*</span>` : ""}
          </button>
        `;
      }).join("")}
      <button type="button" id="clSaveBattleTierBtn" class="primary cl-battle-save-btn" ${saveTargetTier ? "" : "disabled"}>
        ${saveTargetTier ? `Save to Battle (${esc(saveTargetTier)})` : "Save to Battle"}
      </button>
    </div>
  `;
  const popoverHtml = isEditClickMode && labState.activeElement
    ? renderElementPopoverHtml(labState.activeElement, { currentSilType, posesForType, effSilColor, isSilColorAuto, effTopperColor, isTopperColorAuto, bannerColors })
    : "";

  const prevControlsScroll = container.querySelector(".cl-controls")?.scrollTop ?? 0;
  const prevPopover = container.querySelector("#clElPopover");
  const prevPopoverScroll =
    prevPopover && prevPopover.dataset.clZone === labState.activeElement ? prevPopover.scrollTop : 0;
  const prevOpenDdMenu = labState.openDropdown
    ? container.querySelector(`.cl-dd-menu[data-cl-dd-menu="${labState.openDropdown}"]`)
    : null;
  const prevOpenDdScroll = prevOpenDdMenu?.scrollTop ?? 0;
  const prevWinX = window.scrollX;
  const prevWinY = window.scrollY;

  container.innerHTML = `
    <div class="cl-root">
      <div class="cl-subtabs">
        <button data-cl-subtab="builder" class="${labState.subTab === "builder" ? "cl-subtab-active" : ""}">Mix &amp; Match Builder</button>
        <button data-cl-subtab="presets" class="${labState.subTab === "presets" ? "cl-subtab-active" : ""}">Suggested Presets (5 Lineups)</button>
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
                <input
                  type="search"
                  id="clPlayerSearch"
                  list="clPlayerDatalist"
                  value=""
                  placeholder="${esc(playerIndex.labelById.get(primaryCard?.id) || "Search player...")}"
                  autocomplete="off"
                />
                <datalist id="clPlayerDatalist">
                  ${playerIndex.options.map((o) => `<option value="${esc(o.label)}"></option>`).join("")}
                </datalist>
              </label>
              <label><input type="checkbox" id="clDuoToggle" ${labState.duoMode ? "checked" : ""} /> Mock Duo Card (gpg / 2)</label>
              ${
                labState.duoMode && partnerIndex
                  ? `<label>Partner:
                      <input
                        type="search"
                        id="clPartnerSearch"
                        list="clPartnerDatalist"
                        value=""
                        placeholder="${esc(partnerIndex.labelById.get(partnerCard?.id) || "Search partner...")}"
                        autocomplete="off"
                      />
                      <datalist id="clPartnerDatalist">
                        ${partnerIndex.options.map((o) => `<option value="${esc(o.label)}"></option>`).join("")}
                      </datalist>
                    </label>`
                  : ""
              }
            </div>

            <div class="cl-control-group">
              <h4>2. Theme &amp; Typography</h4>
              ${optionSelectHtml("Theme Base", "theme", THEMES, labState.theme, "side")}
              ${optionSelectHtml("Typography", "typography", TYPOGRAPHY, labState.typography, "side")}
              ${optionSelectHtml("Name Banner", "nameBanner", NAME_BANNERS, labState.nameBanner, "side")}
              <div class="cl-sil-color-box">
                ${extraColorRowHtml("bannerBg", "Banner BG", bannerColors.bg, bannerColors.isBgAuto)}
                ${extraColorRowHtml("bannerText", "Banner Text", bannerColors.fg, bannerColors.isFgAuto)}
              </div>
            </div>

            <div class="cl-control-group">
              <h4>3. Body Shape, Top Edge &amp; Topper</h4>
              ${optionSelectHtml("Body Outline", "bodyShape", BODY_SHAPES, labState.bodyShape, "side")}
              ${optionSelectHtml("Top Edge Cut", "topShape", TOP_SHAPES, labState.topShape, "side")}
              ${optionSelectHtml("Topper Emblem", "topper", TOPPERS, labState.topper, "side")}
              ${topperTitleControlHtml('id="clTopperTitleInput"')}
              <div class="cl-sil-color-box">
                ${extraColorRowHtml("topperColor", "Topper Colour", effTopperColor, isTopperColorAuto, { autoId: "clTopperColorAuto", pickerId: "clTopperColorPicker", hexId: "clTopperColorHex" })}
              </div>
            </div>

            <div class="cl-control-group">
              <h4>4. Pattern, Frame &amp; Effects</h4>
              ${optionSelectHtml("Pattern", "pattern", PATTERNS, labState.pattern, "side")}
              ${optionSelectHtml("Frame / Border", "frame", FRAMES, labState.frame, "side")}
              ${optionSelectHtml("Visual Effect", "effect", EFFECTS, labState.effect, "side")}
            </div>

            <div class="cl-control-group">
              <h4>5. Custom 5-Colour Palette</h4>
              ${optionSelectHtml("Start from Preset", "colorPreset", [{ id: "custom", label: "Custom" }, ...COLOR_PRESETS], labState.colorPreset, "side", "colorPreset")}
              <div class="cl-color-grid">
                ${[
                  { key: "bg1", label: "BG Top" },
                  { key: "bg2", label: "BG Bottom" },
                  { key: "border", label: "Border" },
                  { key: "accent", label: "Accent" },
                  { key: "text", label: "Text" },
                ]
                  .map(({ key, label }) => paletteSlotHtml(key, label, labState.colors[key]))
                  .join("")}
              </div>
            </div>

            <div class="cl-control-group">
              <h4>6. Silhouette</h4>
              ${optionSelectHtml("Style / Type", "silType", SILHOUETTE_TYPES, currentSilType, "side", "silType")}
              ${
                currentSilType === "cst"
                  ? `<div class="cl-custom-sil-box">
                      <label style="font-size:11px;">Upload PNG/SVG/WebP:
                        <input type="file" id="clSilFile" accept="image/png,image/svg+xml,image/webp,image/jpeg" />
                      </label>
                      <textarea id="clSilSvgInput" rows="3" placeholder="Or paste &lt;svg&gt;...&lt;/svg&gt; markup">${esc(labState.customSilhouette.svgText || "")}</textarea>
                      <div class="row" style="gap:6px;">
                        <button type="button" id="clSilApplySvg">Apply SVG</button>
                        <button type="button" id="clSilClear">Clear</button>
                      </div>
                    </div>`
                  : optionSelectHtml("Pose / Art", "silhouette", posesForType, labState.silhouette, "side")
              }
              <div class="cl-sil-color-box">
                ${extraColorRowHtml("silhouette", "Silhouette Colour", effSilColor, isSilColorAuto, {
                  autoId: "clSilColorAuto",
                  pickerId: "clSilColorPicker",
                  hexId: "clSilColorHex",
                })}
              </div>
              ${optionSelectHtml("Picture Glitch", "silhouetteGlitch", SILHOUETTE_GLITCHES, labState.silhouetteGlitch, "side")}
            </div>

            <div class="cl-control-group">
              <h4>7. Face Elements</h4>
              <div class="cl-check-grid">
                <label><input type="checkbox" data-cl-el="silhouette" ${labState.elements.silhouette ? "checked" : ""} /> Silhouette</label>
                <label><input type="checkbox" data-cl-el="season" ${labState.elements.season ? "checked" : ""} /> Season</label>
                <label><input type="checkbox" data-cl-el="team" ${labState.elements.team ? "checked" : ""} /> Team</label>
                <label><input type="checkbox" data-cl-el="captain" ${labState.elements.captain ? "checked" : ""} /> Captain [C]</label>
                <label><input type="checkbox" data-cl-el="waterAccent" ${labState.elements.waterAccent ? "checked" : ""} /> Water Wave</label>
                <label><input type="checkbox" data-cl-el="headlineStats" ${labState.elements.headlineStats ? "checked" : ""} /> 2 Stats</label>
              </div>
            </div>
          </div>

          <div class="cl-stage">
            ${battleBarHtml}
            <div class="cl-code-bar">
              <div class="cl-code-row">
                <label><strong>Suggested For:</strong>
                  <select id="clSuggestedTierSelect">
                    ${SUGGESTED_TIERS.map((t) => `<option value="${t}" ${labState.suggestedTier === t ? "selected" : ""}>${t}</option>`).join("")}
                  </select>
                </label>
                <input type="text" id="clDesignCodeOutput" class="cl-code-input" readonly value="${esc(currentCode)}" title="Click to select Design Code" />
                <button type="button" id="clCopyCodeBtn" class="primary">Copy Code</button>
                <button type="button" id="clRandomizeBtn">Randomize</button>
              </div>
              <div class="cl-code-row">
                <input type="text" id="clDesignCodeInput" class="cl-code-input" placeholder="Paste CL2|... code to load" />
                <button type="button" id="clLoadCodeBtn">Load Code</button>
                ${
                  labState.codeMessage
                    ? `<span class="${labState.codeIsError ? "cl-msg-err" : "cl-msg-ok"}">${esc(labState.codeMessage)}</span>`
                    : `<span class="muted">Store codes in a notes doc to track tier suggestions</span>`
                }
              </div>
            </div>

            <div class="cl-stage-header">
              <div>
                <strong>Live Card Preview</strong>
                <span class="muted">${isEditClickMode ? " · Click any card element to quick-edit; hover/hold for stats" : " · Click card to lock/unlock Stat Inspector"}</span>
              </div>
              <div class="cl-mode-toggle" role="group" aria-label="Builder card click mode">
                <button type="button" data-cl-click-mode="edit" class="${isEditClickMode ? "is-active" : ""}">Click-to-Edit Elements</button>
                <button type="button" data-cl-click-mode="lock" class="${!isEditClickMode ? "is-active" : ""}">Click-to-Lock Stats</button>
              </div>
            </div>
            <div class="cl-preview-area">
              <div class="cl-preview-card-stage">
                ${displayCard ? renderCardHtml(displayCard, labState, false, isEditClickMode) : ""}
                ${popoverHtml}
              </div>
              <div id="clInspectorSlot">${renderInspectorHtml(labState.inspectedCard, statMeta, labState.inspectorLocked)}</div>
            </div>
          </div>
        </div>
      `
          : `
        <div class="cl-stage">
          <div class="cl-stage-header">
            <strong>Suggested Presets — 5 Full 6-Tier Lineups</strong>
            <span class="muted">Click "Edit" to open any card in the Builder, or "Copy" to grab its Design Code</span>
          </div>
          <div style="display:flex; gap:16px; align-items:flex-start; flex-wrap:wrap;">
            <div class="cl-presets-list" style="flex:1; min-width:300px;">
              ${PRESET_SETS.map(
                (set) => `
                <div class="cl-preset-row">
                  <div class="cl-preset-row-head">
                    <div>
                      <strong>${esc(set.title)}</strong> <span class="muted">— ${esc(set.desc)}</span>
                    </div>
                    <button type="button" data-cl-copy-set="${esc(set.id)}">Copy All 6 Codes</button>
                  </div>
                  <div class="cl-preset-cards">
                    ${set.items
                      .map((item, idx) => {
                        const c = pickByTier(item.suggestedTier);
                        if (!c) return "";
                        const uniqueCard = { ...c, id: `${set.id}|${item.suggestedTier}|${c.id}` };
                        cardLookup.set(uniqueCard.id, uniqueCard);
                        const fullOpts = {
                          ...item,
                          customSilhouette: { kind: null, dataUrl: "", svgText: "" },
                          elements: labState.elements,
                        };
                        const code = encodeDesignCode(fullOpts);
                        return `
                          <div class="cl-preset-card-col">
                            ${renderCardHtml(uniqueCard, fullOpts, true)}
                            <div class="cl-preset-card-actions">
                              <button type="button" data-cl-edit-preset="${esc(set.id)}:${idx}">Edit</button>
                              <button type="button" data-cl-copy-code="${esc(code)}">Copy</button>
                            </div>
                          </div>
                        `;
                      })
                      .join("")}
                  </div>
                </div>
              `
              ).join("")}
            </div>
            <div id="clInspectorSlot">${renderInspectorHtml(labState.inspectedCard, statMeta, labState.inspectorLocked)}</div>
          </div>
        </div>
      `
      }
    </div>
  `;

  const nextControls = container.querySelector(".cl-controls");
  if (nextControls && prevControlsScroll) nextControls.scrollTop = prevControlsScroll;
  const nextPopover = container.querySelector("#clElPopover");
  if (nextPopover && prevPopoverScroll) nextPopover.scrollTop = prevPopoverScroll;
  if (labState.openDropdown) {
    const nextOpenDdMenu = container.querySelector(`.cl-dd-menu[data-cl-dd-menu="${labState.openDropdown}"]`);
    if (nextOpenDdMenu && prevOpenDdScroll) nextOpenDdMenu.scrollTop = prevOpenDdScroll;
  }
  if (window.scrollX !== prevWinX || window.scrollY !== prevWinY) {
    window.scrollTo(prevWinX, prevWinY);
  }

  // Sub-tab switching
  container.querySelectorAll("[data-cl-subtab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      labState.subTab = btn.dataset.clSubtab;
      labState.openDropdown = null;
      labState.inspectorLocked = false;
      labState.inspectedCard = null;
      renderCardLabTab(container, cardsData);
    });
  });

  if (labState.subTab === "builder") {
    const bindSelect = (selector, prop) => {
      container.querySelector(selector)?.addEventListener("change", (e) => {
        labState[prop] = e.target.value;
        labState.codeMessage = "";
        renderCardLabTab(container, cardsData);
      });
    };

    const applySearchSelection = (prop, matchedId) => {
      labState[prop] = matchedId;
      labState.codeMessage = "";
      labState.codeIsError = false;
      if (prop === "selectedCardId") {
        const matchedCard = cards.find((c) => c.id === matchedId);
        const tier = matchedCard && TIER_ORDER.includes(matchedCard.tier) ? matchedCard.tier : null;
        if (tier) {
          const codes = getTierDesignCodes();
          const res = decodeDesignCode(codes[tier] || DEFAULT_TIER_CODES[tier]);
          if (res.ok) {
            Object.assign(labState, res.statePatch);
            labState.activeBattleTier = tier;
            labState.suggestedTier = tier;
          }
        }
      }
      renderCardLabTab(container, cardsData);
    };

    const bindCardSearch = (selector, index, prop) => {
      const inp = container.querySelector(selector);
      if (!inp || !index) return;
      inp.addEventListener("input", () => {
        const matchedId = index.byLabel.get(inp.value.trim().toLowerCase());
        if (matchedId) {
          applySearchSelection(prop, matchedId);
        }
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        const q = inp.value.trim().toLowerCase();
        if (!q) return;
        const matchedId =
          index.byLabel.get(q) ||
          index.options.find((o) => o.label.toLowerCase().includes(q))?.id;
        if (matchedId) {
          applySearchSelection(prop, matchedId);
        }
      });
    };

    bindSelect("#clTierFilter", "tierFilter");
    bindCardSearch("#clPlayerSearch", playerIndex, "selectedCardId");
    bindCardSearch("#clPartnerSearch", partnerIndex, "duoPartnerId");

    container.querySelectorAll("[data-cl-topper-title]").forEach((inp) => {
      inp.addEventListener("input", () => {
        labState.topperTitle = inp.value.slice(0, 24);
        labState.codeMessage = "";
        container.querySelectorAll("[data-cl-topper-title]").forEach((other) => {
          if (other !== inp) other.value = labState.topperTitle;
        });
        container.querySelectorAll("[data-cl-clear-topper-title]").forEach((btn) => {
          btn.disabled = !TEXT_TOPPERS.has(labState.topper) || !labState.topperTitle;
        });
        const topperEl = container.querySelector(".cl-preview-area .cl-topper");
        if (topperEl && displayCard) {
          const fresh = topperSvg(labState.topper, displayCard.tier, labState.topperTitle);
          const tmp = document.createElement("div");
          tmp.innerHTML = fresh;
          const freshSvg = tmp.querySelector("svg");
          if (freshSvg) {
            const oldSvg = topperEl.querySelector("svg");
            if (oldSvg) oldSvg.replaceWith(freshSvg);
          }
        }
        const codeOutEl = container.querySelector("#clDesignCodeOutput");
        if (codeOutEl) codeOutEl.value = encodeDesignCode(labState);
      });
    });

    container.querySelectorAll("[data-cl-clear-topper-title]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.topperTitle = "";
        labState.codeMessage = "";
        renderCardLabTab(container, cardsData);
      });
    });

    container.querySelectorAll("[data-cl-dd-toggle]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const key = btn.dataset.clDdToggle;
        labState.openDropdown = labState.openDropdown === key ? null : key;
        renderCardLabTab(container, cardsData);
      });
    });

    container.querySelectorAll("[data-cl-dd-opt]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const key = btn.dataset.clDdOpt;
        const kind = btn.dataset.clDdKind;
        const prop = btn.dataset.clDdProp;
        const val = btn.dataset.clDdVal;

        if (kind === "silType") {
          const cur = SILHOUETTE_BY_ID.get(labState.silhouette);
          const curPose = cur?.poseNum;
          let nextSil = null;
          if ((val === "mod" || val === "ret") && curPose != null) {
            nextSil = SILHOUETTES.find((s) => s.type === val && s.poseNum === curPose);
          }
          if (!nextSil) {
            nextSil = SILHOUETTES.find((s) => s.type === val) || SILHOUETTES[0];
          }
          labState.silhouette = nextSil.id;
        } else if (kind === "colorPreset") {
          labState.colorPreset = val;
          const preset = COLOR_PRESETS.find((p) => p.id === val);
          if (preset) {
            labState.colors = { ...preset.colors };
          }
        } else if (prop) {
          labState[prop] = val;
          if (prop === "pattern" && PATTERNS.find((p) => p.id === val)?.animated) {
            labState.effect = "non";
          }
        }

        labState.codeMessage = "";
        labState.openDropdown = key;
        renderCardLabTab(container, cardsData);
      });
    });

    container.querySelectorAll("[data-cl-click-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.clClickMode;
        labState.builderClickMode = mode;
        if (mode === "lock") {
          labState.activeElement = null;
          if (labState.openDropdown?.startsWith("pop:")) labState.openDropdown = null;
        } else {
          labState.inspectorLocked = false;
        }
        renderCardLabTab(container, cardsData);
      });
    });

    container.querySelector("#clPopoverCloseBtn")?.addEventListener("click", () => {
      labState.activeElement = null;
      if (labState.openDropdown?.startsWith("pop:")) labState.openDropdown = null;
      renderCardLabTab(container, cardsData);
    });

    if (labState.builderClickMode === "edit") {
      container.querySelectorAll(".cl-preview-area [data-cl-el-zone]").forEach((zoneEl) => {
        zoneEl.addEventListener("click", (e) => {
          e.stopPropagation();
          const zone = zoneEl.dataset.clElZone;
          const nextZone = labState.activeElement === zone ? null : zone;
          if (nextZone !== labState.activeElement && labState.openDropdown?.startsWith("pop:")) {
            labState.openDropdown = null;
          }
          labState.activeElement = nextZone;
          renderCardLabTab(container, cardsData);
        });
      });
    }

    container.querySelector("#clDuoToggle")?.addEventListener("change", (e) => {
      labState.duoMode = e.target.checked;
      renderCardLabTab(container, cardsData);
    });

    container.querySelector("#clSuggestedTierSelect")?.addEventListener("change", (e) => {
      labState.suggestedTier = e.target.value;
      syncLiveCardPreview(container);
    });

    const setPresetCustomUi = () => {
      const lbl = container.querySelector('[data-cl-dd-key="side:colorPreset"] .cl-dd-trigger-label');
      if (lbl) lbl.textContent = "Custom";
      container.querySelectorAll('[data-cl-dd-opt="side:colorPreset"]').forEach((opt) => {
        const isCust = opt.dataset.clDdVal === "custom";
        opt.classList.toggle("is-selected", isCust);
        opt.setAttribute("aria-selected", isCust ? "true" : "false");
      });
    };

    // Live 5-colour picker (no full re-render on drag so native picker stays open)
    container.querySelectorAll("[data-cl-color]").forEach((picker) => {
      const key = picker.dataset.clColor;
      picker.addEventListener("input", (e) => {
        labState.colors[key] = e.target.value;
        labState.colorPreset = "custom";
        setPresetCustomUi();
        syncLiveCardPreview(container);
      });
    });


    container.querySelectorAll("[data-cl-hex]").forEach((hexInput) => {
      const key = hexInput.dataset.clHex;
      hexInput.addEventListener("change", (e) => {
        const val = normalizeHex(e.target.value, labState.colors[key]);
        labState.colors[key] = val;
        labState.colorPreset = "custom";
        e.target.value = val;
        setPresetCustomUi();
        syncLiveCardPreview(container);
      });
    });


    container.querySelectorAll("[data-cl-border-grad]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        labState.borderGradient = e.target.checked;
        labState.codeMessage = "";
        renderCardLabTab(container, cardsData);
      });
    });

    const EXTRA_STATE_KEY = {
      silhouette: "silhouetteColor",
      topperColor: "topperColor",
      bannerBg: "bannerBg",
      bannerText: "bannerText",
    };

    const currentExtraEffective = (slot) => {
      if (slot === "silhouette") return resolveSilhouetteColor(labState.silhouetteColor, labState.colors.text);
      if (slot === "topperColor") return resolveSilhouetteColor(labState.topperColor, labState.colors.text);
      const b = resolveBannerColors(labState);
      return slot === "bannerBg" ? b.bg : b.fg;
    };

    // Clickable colour swatches (5 card palette slots + silhouette + banner BG/text)
    container.querySelectorAll("[data-cl-swatch-slot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slot = btn.dataset.clSwatchSlot;
        const hex = btn.dataset.clSwatchHex;
        if (EXTRA_STATE_KEY[slot]) {
          labState[EXTRA_STATE_KEY[slot]] = hex;
        } else {
          labState.colors[slot] = hex;
          labState.colorPreset = "custom";
          setPresetCustomUi();
        }
        syncLiveCardPreview(container);
      });
    });

    const applyHexToSlot = (slot, rawHex) => {
      const val = normalizeHex(rawHex, null);
      if (!val) return false;
      if (EXTRA_STATE_KEY[slot]) {
        labState[EXTRA_STATE_KEY[slot]] = val;
      } else {
        labState.colors[slot] = val;
        labState.colorPreset = "custom";
        setPresetCustomUi();
      }
      syncLiveCardPreview(container);
      return true;
    };

    let lastCopiedHex = "";

    container.querySelectorAll("[data-cl-copy-hex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const slot = btn.dataset.clCopyHex;
        const hex = EXTRA_STATE_KEY[slot] ? currentExtraEffective(slot) : labState.colors[slot];
        lastCopiedHex = hex;
        copyTextWithFeedback(hex, btn, "Copy");
      });
    });

    container.querySelectorAll("[data-cl-paste-hex]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const slot = btn.dataset.clPasteHex;
        let text = "";
        if (navigator.clipboard?.readText) {
          try {
            text = await navigator.clipboard.readText();
          } catch {
            text = "";
          }
        }
        if (!normalizeHex(text, null)) {
          text = window.prompt("Paste hex colour (e.g. #7f1428):", lastCopiedHex || "#7f1428") || "";
        }
        if (applyHexToSlot(slot, text)) {
          btn.textContent = "Pasted!";
          setTimeout(() => {
            if (btn.isConnected) btn.textContent = "Paste";
          }, 1100);
        }
      });
    });


    // Auto / picker / hex handlers for Silhouette Colour & Banner BG / Banner Text (sidebar + popover)
    container.querySelectorAll("[data-cl-auto]").forEach((cb) => {
      const slot = cb.dataset.clAuto;
      const stateProp = EXTRA_STATE_KEY[slot];
      cb.addEventListener("change", (e) => {
        labState[stateProp] = e.target.checked ? "auto" : currentExtraEffective(slot);
        syncLiveCardPreview(container);
      });
    });


    container.querySelectorAll("[data-cl-extra-color]").forEach((picker) => {
      const slot = picker.dataset.clExtraColor;
      const stateProp = EXTRA_STATE_KEY[slot];
      picker.addEventListener("input", (e) => {
        labState[stateProp] = e.target.value;
        syncLiveCardPreview(container);
      });
    });


    container.querySelectorAll("[data-cl-extra-hex]").forEach((hexIn) => {
      const slot = hexIn.dataset.clExtraHex;
      const stateProp = EXTRA_STATE_KEY[slot];
      hexIn.addEventListener("change", (e) => {
        const val = normalizeHex(e.target.value, currentExtraEffective(slot));
        labState[stateProp] = val;
        e.target.value = val;
        syncLiveCardPreview(container);
      });
    });


    // Custom silhouette upload / paste
    container.querySelector("#clSilFile")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        labState.customSilhouette = {
          kind: "image",
          dataUrl: String(reader.result || ""),
          svgText: "",
        };
        renderCardLabTab(container, cardsData);
      };
      reader.readAsDataURL(file);
    });

    container.querySelector("#clSilApplySvg")?.addEventListener("click", () => {
      const raw = container.querySelector("#clSilSvgInput")?.value || "";
      const cleaned = sanitizeSvgMarkup(raw);
      if (!cleaned) {
        labState.codeMessage = "SVG must contain a valid <svg>...</svg> element.";
        labState.codeIsError = true;
        renderCardLabTab(container, cardsData);
        return;
      }
      labState.customSilhouette = { kind: "svg", dataUrl: "", svgText: cleaned };
      labState.codeMessage = "Applied custom SVG silhouette.";
      labState.codeIsError = false;
      renderCardLabTab(container, cardsData);
    });

    container.querySelector("#clSilClear")?.addEventListener("click", () => {
      labState.customSilhouette = { kind: null, dataUrl: "", svgText: "" };
      renderCardLabTab(container, cardsData);
    });

    // Face element toggles
    container.querySelectorAll("[data-cl-el]").forEach((cb) => {
      cb.addEventListener("change", (e) => {
        labState.elements[cb.dataset.clEl] = e.target.checked;
        renderCardLabTab(container, cardsData);
      });
    });

    // Design Code controls
    const codeOut = container.querySelector("#clDesignCodeOutput");
    codeOut?.addEventListener("focus", () => codeOut.select());

    const copyBtn = container.querySelector("#clCopyCodeBtn");
    copyBtn?.addEventListener("click", () => {
      copyTextWithFeedback(encodeDesignCode(labState), copyBtn, "Copy Code");
    });

    container.querySelector("#clRandomizeBtn")?.addEventListener("click", () => {
      randomizeLabDesign();
      renderCardLabTab(container, cardsData);
    });

    container.querySelector("#clLoadCodeBtn")?.addEventListener("click", () => {
      const inputVal = container.querySelector("#clDesignCodeInput")?.value || "";
      const res = decodeDesignCode(inputVal);
      if (!res.ok) {
        labState.codeMessage = res.error;
        labState.codeIsError = true;
        renderCardLabTab(container, cardsData);
        return;
      }
      Object.assign(labState, res.statePatch);
      labState.activeBattleTier = TIER_ORDER.includes(res.statePatch.suggestedTier) ? res.statePatch.suggestedTier : null;
      labState.codeMessage = `Loaded design (Suggested: ${res.statePatch.suggestedTier}).`;
      labState.codeIsError = false;
      renderCardLabTab(container, cardsData);
    });

    container.querySelectorAll("[data-cl-load-battle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const tier = btn.dataset.clLoadBattle;
        const codes = getTierDesignCodes();
        const res = decodeDesignCode(codes[tier]);
        if (!res.ok) {
          labState.codeMessage = res.error;
          labState.codeIsError = true;
          renderCardLabTab(container, cardsData);
          return;
        }
        Object.assign(labState, res.statePatch);
        labState.activeBattleTier = tier;
        labState.suggestedTier = tier;
        labState.duoMode = false;
        labState.tierFilter = "All";
        const sample = cards.find((c) => c.tier === tier);
        if (sample) labState.selectedCardId = sample.id;
        labState.codeMessage = `Loaded Battle design: ${tier}.`;
        labState.codeIsError = false;
        renderCardLabTab(container, cardsData);
      });
    });

    container.querySelector("#clSaveBattleTierBtn")?.addEventListener("click", () => {
      const targetTier = labState.activeBattleTier || (TIER_ORDER.includes(labState.suggestedTier) ? labState.suggestedTier : null);
      if (!targetTier) return;
      labState.suggestedTier = targetTier;
      const code = encodeDesignCode(labState);
      const saved = setTierDesignCode(targetTier, code);
      if (!saved.ok) {
        labState.codeMessage = saved.error;
        labState.codeIsError = true;
      } else {
        labState.activeBattleTier = targetTier;
        labState.codeMessage = `Saved to Battle (${targetTier})!`;
        labState.codeIsError = false;
      }
      renderCardLabTab(container, cardsData);
    });
  } else {
    // Presets tab actions
    container.querySelectorAll("[data-cl-copy-code]").forEach((btn) => {
      btn.addEventListener("click", () => {
        copyTextWithFeedback(btn.dataset.clCopyCode, btn, "Copy");
      });
    });

    container.querySelectorAll("[data-cl-copy-set]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const set = PRESET_SETS.find((s) => s.id === btn.dataset.clCopySet);
        if (!set) return;
        const lines = set.items
          .map((item) => encodeDesignCode({ ...item, elements: labState.elements }))
          .join("\n");
        copyTextWithFeedback(lines, btn, "Copy All 6 Codes");
      });
    });

    container.querySelectorAll("[data-cl-edit-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [setId, idxStr] = btn.dataset.clEditPreset.split(":");
        const set = PRESET_SETS.find((s) => s.id === setId);
        const item = set?.items[Number(idxStr)];
        if (!item) return;
        Object.assign(labState, {
          suggestedTier: item.suggestedTier,
          theme: item.theme,
          bodyShape: item.bodyShape,
          topShape: item.topShape,
          topper: item.topper,
          topperTitle: item.topperTitle || "",
          topperColor: item.topperColor || "auto",
          pattern: item.pattern,
          frame: item.frame,
          typography: item.typography,
          nameBanner: item.nameBanner,
          bannerBg: item.bannerBg || "auto",
          bannerText: item.bannerText || "auto",
          effect: item.effect,
          silhouette: item.silhouette,
          silhouetteColor: item.silhouetteColor || "auto",
          silhouetteGlitch: item.silhouetteGlitch || "non",
          colorPreset: "custom",
          colors: { ...item.colors },
          borderGradient: Boolean(item.borderGradient),
          subTab: "builder",
          codeMessage: `Loaded "${set.title}" (${item.suggestedTier}) into Builder.`,
          codeIsError: false,
          inspectorLocked: false,
          inspectedCard: null,
        });
        renderCardLabTab(container, cardsData);
      });
    });
  }

  attachCardInteractions(container, cardLookup, statMeta);
}

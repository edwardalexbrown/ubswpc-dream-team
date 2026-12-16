// Shared Card Renderer — Single HTML/SVG/CSS-var pipeline used by Card Lab & Mobile Battle UI

export const LAB_TIERS = ["Career", "Prime", "Talisman", "EUSA", "Immortal"];
export const SUGGESTED_TIERS = ["Any", "Career", "Prime", "Talisman", "EUSA", "Immortal", "Duo"];

export const THEMES = [
  { id: "fut", label: "Bristol Maroon (Modern FUT)" },
  { id: "retro", label: "90s / 16-Bit Retro" },
  { id: "8bit", label: "8-Bit Pixel Cartridge" },
  { id: "arcade", label: "Cabinet Arcade" },
  { id: "neon", label: "Dark CRT Neon" },
  { id: "classic", label: "Classic Top Trumps" },
];

export const BODY_SHAPES = [
  { id: "rect", label: "Standard Rectangle" },
  { id: "shd", label: "FUT Pointed Shield" },
  { id: "chm", label: "Retro Chamfered" },
  { id: "tpr", label: "Tapered Crest" },
  { id: "pix", label: "8-Bit Pixel Corners" },
  { id: "tkt", label: "Arcade Ticket" },
];

export const TOP_SHAPES = [
  { id: "flt", label: "Flat Standard" },
  { id: "crn", label: "Pointed Crown / Peak" },
  { id: "arc", label: "Curved Dome / Arch" },
  { id: "fnt", label: "Notched FUT Arch" },
  { id: "wng", label: "Angled Wings" },
  { id: "wav", label: "Wave-Cut Top" },
  { id: "chv", label: "V-Chevron Peak" },
  { id: "twn", label: "Twin-Peak / Battlement" },
  { id: "pxs", label: "8-Bit Pixel Stepped Top" },
];

export const TOPPERS = [
  { id: "non", label: "None" },
  { id: "gol", label: "Goal-Frame Crossbar" },
  { id: "cap", label: "Polo Cap Arch" },
  { id: "bal", label: "Water Polo Ball Crest" },
  { id: "typ", label: "Card Type Crest (Lines)" },
  { id: "lrl", label: "Laurel Wreath" },
  { id: "trp", label: "Trophy Banner" },
  { id: "wav", label: "Wave Crest" },
  { id: "crn", label: "Mini Crown & Stars" },
  { id: "mrq", label: "Arcade Marquee Bar" },
];

export const PATTERNS = [
  { id: "non", label: "Clean Gradient" },
  { id: "rip", label: "Water Ripples" },
  { id: "str", label: "Diagonal Stripes" },
  { id: "sun", label: "Sunburst Rays" },
  { id: "hlt", label: "Halftone Dots" },
  { id: "met", label: "Brushed Metallic Sheen" },
  { id: "pxd", label: "8-Bit Pixel Dither / Grid" },
  { id: "arc", label: "Arcade Perspective Grid" },
];

export const FRAMES = [
  { id: "sld", label: "Solid Clean" },
  { id: "dbl", label: "Double Line" },
  { id: "bvl", label: "Inner Metallic Bevel" },
  { id: "brk", label: "Corner Brackets" },
  { id: "dsh", label: "Dashed / Retro Stitch" },
  { id: "neo", label: "Neon Outer Glow" },
  { id: "pix", label: "8-Bit Chunky Pixel Frame" },
];

export const TYPOGRAPHY = [
  { id: "mod", label: "Modern Bold" },
  { id: "spt", label: "Sports Condensed" },
  { id: "16b", label: "16-Bit Retro" },
  { id: "8bt", label: "8-Bit Arcade" },
  { id: "srf", label: "Classic Serif" },
];

export const NAME_BANNERS = [
  { id: "cln", label: "Clean (No Banner)" },
  { id: "rib", label: "Ribbon / Plate" },
  { id: "sls", label: "Angled Slash" },
  { id: "pix", label: "8-Bit Pixel Bar" },
  { id: "arc", label: "Arcade Neon Bar" },
];

export const EFFECTS = [
  { id: "non", label: "None" },
  { id: "shm", label: "Diagonal Shimmer" },
  { id: "hol", label: "Holo Rainbow" },
  { id: "glw", label: "Glow Pulse" },
  { id: "crt", label: "CRT Scanlines" },
  { id: "fol", label: "Foil Sweep" },
  { id: "spk", label: "Sparkle / Glitter" },
  { id: "cst", label: "Water Caustics" },
  { id: "glt", label: "Metallic Glint" },
];

export const SILHOUETTE_TYPES = [
  { id: "mod", label: "Modern Shaded (15)" },
  { id: "ret", label: "Retro Pixel (12)" },
  { id: "cst", label: "Custom Upload / Paste SVG" },
];

export const SILHOUETTES = [
  { id: "m01", type: "mod", poseNum: 1, label: "01: High Shot", file: "./silhouettes/m01-high-shot.png" },
  { id: "m02", type: "mod", poseNum: 2, label: "02: One-Arm Block", file: "./silhouettes/m02-one-arm-block.png" },
  { id: "m03", type: "mod", poseNum: 3, label: "03: Two-Arm Wide Block", file: "./silhouettes/m03-wide-block.png" },
  { id: "m04", type: "mod", poseNum: 4, label: "04: Leaning Shot", file: "./silhouettes/m04-leaning-shot.png" },
  { id: "m05", type: "mod", poseNum: 5, label: "05: Freestyle Swimmer", file: "./silhouettes/m05-freestyle-swim.png" },
  { id: "m06", type: "mod", poseNum: 6, label: "06: Upright High Shot", file: "./silhouettes/m06-upright-shot.png" },
  { id: "m07", type: "mod", poseNum: 7, label: "07: GK in Goal (High)", file: "./silhouettes/m07-gk-goal-high.png" },
  { id: "m08", type: "mod", poseNum: 8, label: "08: Low Ball Hold", file: "./silhouettes/m08-low-ball-hold.png" },
  { id: "m09", type: "mod", poseNum: 9, label: "09: Duo Shot & Block", file: "./silhouettes/m09-duo-shot-block.png" },
  { id: "m10", type: "mod", poseNum: 10, label: "10: High Wind-Up Shot", file: "./silhouettes/m10-windup-shot.png" },
  { id: "m11", type: "mod", poseNum: 11, label: "11: Pass & Flying Ball", file: "./silhouettes/m11-pass-flying-ball.png" },
  { id: "m12", type: "mod", poseNum: 12, label: "12: Sprint Swimmer", file: "./silhouettes/m12-swimmer-short.png" },
  { id: "m13", type: "mod", poseNum: 13, label: "13: GK in Goal (Wide)", file: "./silhouettes/m13-gk-goal-wide.png" },
  { id: "m14", type: "mod", poseNum: 14, label: "14: Back-Turn High Shot", file: "./silhouettes/m14-back-high-shot.png" },
  { id: "m15", type: "mod", poseNum: 15, label: "15: Reaching Swimmer", file: "./silhouettes/m15-stretch-swim.png" },

  { id: "r01", type: "ret", poseNum: 1, label: "01: High Shot", file: "./silhouettes/r01-high-shot.png", pixelated: true },
  { id: "r02", type: "ret", poseNum: 2, label: "02: One-Arm Block", file: "./silhouettes/r02-one-arm-block.png", pixelated: true },
  { id: "r03", type: "ret", poseNum: 3, label: "03: Two-Arm Wide Block", file: "./silhouettes/r03-wide-block.png", pixelated: true },
  { id: "r04", type: "ret", poseNum: 4, label: "04: Leaning Shot", file: "./silhouettes/r04-leaning-shot.png", pixelated: true },
  { id: "r05", type: "ret", poseNum: 5, label: "05: Freestyle Swimmer", file: "./silhouettes/r05-freestyle-swim.png", pixelated: true },
  { id: "r06", type: "ret", poseNum: 6, label: "06: Upright High Shot", file: "./silhouettes/r06-upright-shot.png", pixelated: true },
  { id: "r07", type: "ret", poseNum: 7, label: "07: GK in Goal (High)", file: "./silhouettes/r07-gk-goal-high.png", pixelated: true },
  { id: "r08", type: "ret", poseNum: 8, label: "08: Low Ball Hold", file: "./silhouettes/r08-low-ball-hold.png", pixelated: true },
  { id: "r09", type: "ret", poseNum: 9, label: "09: Duo Shot & Block", file: "./silhouettes/r09-duo-shot-block.png", pixelated: true },
  { id: "r10", type: "ret", poseNum: 10, label: "10: High Wind-Up Shot", file: "./silhouettes/r10-windup-shot.png", pixelated: true },
  { id: "r11", type: "ret", poseNum: 11, label: "11: Pass & Flying Ball", file: "./silhouettes/r11-pass-flying-ball.png", pixelated: true },
  { id: "r12", type: "ret", poseNum: 12, label: "12: Splash Swimmer", file: "./silhouettes/r12-swimmer-splash.png", pixelated: true },

  { id: "cst", type: "cst", label: "Custom Upload / Paste SVG" },
];

export const SILHOUETTE_BY_ID = new Map(SILHOUETTES.map((s) => [s.id, s]));

export const COLOR_SWATCHES = [
  "#ffffff",
  "#fef3c7",
  "#cbd5e1",
  "#334155",
  "#111827",
  "#7f1428",
  "#2d050e",
  "#eab308",
  "#d97706",
  "#0ea5e9",
  "#22d3ee",
  "#ec4899",
  "#10b981",
];

export const COLOR_PRESETS = [
  {
    id: "white",
    label: "White (Default Career)",
    colors: { bg1: "#ffffff", bg2: "#e2e8f0", border: "#64748b", accent: "#0f4c81", text: "#1b1f23" },
  },
  {
    id: "maroon",
    label: "Bristol Maroon",
    colors: { bg1: "#7f1428", bg2: "#2d050e", border: "#d4af37", accent: "#b8223d", text: "#ffffff" },
  },
  {
    id: "gold",
    label: "Gold (Immortal)",
    colors: { bg1: "#a16207", bg2: "#291402", border: "#fde047", accent: "#eab308", text: "#fefce8" },
  },
  {
    id: "bronze",
    label: "Bronze / Copper (Prime)",
    colors: { bg1: "#9a4419", bg2: "#351205", border: "#f59e0b", accent: "#d97706", text: "#fff7ed" },
  },
  {
    id: "ocean",
    label: "Ocean / EUSA",
    colors: { bg1: "#0369a1", bg2: "#082f49", border: "#38bdf8", accent: "#0ea5e9", text: "#f0f9ff" },
  },
  {
    id: "obsidian",
    label: "Prismatic / Obsidian",
    colors: { bg1: "#27174f", bg2: "#09090b", border: "#c084fc", accent: "#9333ea", text: "#f8fafc" },
  },
  {
    id: "8bit-gb",
    label: "8-Bit Game Boy Green",
    colors: { bg1: "#9bbc0f", bg2: "#8bac0f", border: "#0f380f", accent: "#306230", text: "#0f380f" },
  },
  {
    id: "8bit-nes",
    label: "8-Bit NES Cartridge",
    colors: { bg1: "#222034", bg2: "#141020", border: "#e43b44", accent: "#feae34", text: "#f4f4f4" },
  },
  {
    id: "arcade-cyb",
    label: "Arcade Cyber Pink",
    colors: { bg1: "#1d1035", bg2: "#090614", border: "#22d3ee", accent: "#ec4899", text: "#f0fdfa" },
  },
  {
    id: "arcade-emr",
    label: "Arcade Emerald",
    colors: { bg1: "#072c21", bg2: "#02110d", border: "#34d399", accent: "#10b981", text: "#ecfdf5" },
  },
  {
    id: "retro-crm",
    label: "Retro Cream Print",
    colors: { bg1: "#f7f3e6", bg2: "#e6dec8", border: "#1f2937", accent: "#9b1c31", text: "#18181b" },
  },
];

export const ELEMENT_KEYS = [
  "silhouette",
  "season",
  "team",
  "tierBadge",
  "position",
  "captain",
  "waterAccent",
  "headlineStats",
];

const VALID_SETS = {
  S: new Set(SUGGESTED_TIERS),
  th: new Set(THEMES.map((x) => x.id)),
  bd: new Set(BODY_SHAPES.map((x) => x.id)),
  tp: new Set(TOP_SHAPES.map((x) => x.id)),
  to: new Set(TOPPERS.map((x) => x.id)),
  pt: new Set(PATTERNS.map((x) => x.id)),
  fr: new Set(FRAMES.map((x) => x.id)),
  ty: new Set(TYPOGRAPHY.map((x) => x.id)),
  nb: new Set(NAME_BANNERS.map((x) => x.id)),
  fx: new Set(EFFECTS.map((x) => x.id)),
  si: new Set(SILHOUETTES.map((x) => x.id)),
};

export function esc(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function fmtStat(val) {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return typeof val === "number" && !Number.isInteger(val) ? val.toFixed(2) : String(val);
}

export function normalizeHex(hex, fallback = "#000000") {
  const clean = String(hex || "").trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(clean)) return `#${clean}`;
  if (/^[0-9a-f]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`;
  }
  return fallback;
}

export function hexToRgb(hex) {
  const norm = normalizeHex(hex, "#000000").slice(1);
  return {
    r: parseInt(norm.slice(0, 2), 16),
    g: parseInt(norm.slice(2, 4), 16),
    b: parseInt(norm.slice(4, 6), 16),
  };
}

export function hexToRgba(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function relativeLuminance(hex) {
  const { r, g, b } = hexToRgb(hex);
  const srgb = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0] + 0.7152 * srgb[1] + 0.0722 * srgb[2];
}

export function computeCardColorVars(colors) {
  const bg1 = normalizeHex(colors?.bg1, "#7f1428");
  const bg2 = normalizeHex(colors?.bg2, "#2d050e");
  const border = normalizeHex(colors?.border, "#d4af37");
  const accent = normalizeHex(colors?.accent, "#b8223d");
  const text = normalizeHex(colors?.text, "#ffffff");

  const bgIsLight = relativeLuminance(bg1) > 0.42;
  const accentIsLight = relativeLuminance(accent) > 0.45;

  return {
    "--cl-bg1": bg1,
    "--cl-bg2": bg2,
    "--cl-border": border,
    "--cl-accent": accent,
    "--cl-fg": text,
    "--cl-muted": hexToRgba(text, 0.76),
    "--cl-surface": bgIsLight ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.11)",
    "--cl-badge-bg": accent,
    "--cl-badge-fg": accentIsLight ? "#111827" : "#ffffff",
  };
}

export function colorVarsToStyleString(vars) {
  return Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
}

// =========================================================
// UNIFIED POLYGON GEOMETRY & SVG FRAMES
// =========================================================

export function getCardPolygonPoints(topShape, bodyShape) {
  let topPts;
  switch (topShape) {
    case "crn":
      topPts = [[0, 6], [28, 6], [50, 0], [72, 6], [100, 6]];
      break;
    case "arc":
      topPts = [[0, 8], [16, 3.5], [34, 1], [50, 0], [66, 1], [84, 3.5], [100, 8]];
      break;
    case "fnt":
      topPts = [[0, 6], [14, 6], [20, 2], [41, 2], [46, 0], [54, 0], [59, 2], [80, 2], [86, 6], [100, 6]];
      break;
    case "wng":
      topPts = [[0, 0], [18, 0], [28, 5], [72, 5], [82, 0], [100, 0]];
      break;
    case "wav":
      topPts = [[0, 5], [15, 1.5], [30, 5], [50, 1], [70, 5], [85, 1.5], [100, 5]];
      break;
    case "chv":
      topPts = [[0, 8], [50, 0], [100, 8]];
      break;
    case "twn":
      topPts = [[0, 7], [15, 0], [32, 0], [42, 6], [58, 6], [68, 0], [85, 0], [100, 7]];
      break;
    case "pxs":
      topPts = [
        [0, 6], [14, 6], [14, 3], [32, 3], [32, 0],
        [68, 0], [68, 3], [86, 3], [86, 6], [100, 6],
      ];
      break;
    case "flt":
    default:
      topPts = [[0, 0], [100, 0]];
      break;
  }

  let bodyPts;
  switch (bodyShape) {
    case "shd":
      bodyPts = [[100, 84], [50, 100], [0, 84]];
      break;
    case "chm":
      bodyPts = [[100, 93], [91, 100], [9, 100], [0, 93]];
      break;
    case "tpr":
      bodyPts = [[100, 62], [93, 91], [50, 100], [7, 91], [0, 62]];
      break;
    case "pix":
      bodyPts = [
        [100, 93], [95, 93], [95, 96.5], [90, 96.5], [90, 100],
        [10, 100], [10, 96.5], [5, 96.5], [5, 93], [0, 93],
      ];
      break;
    case "tkt":
      bodyPts = [
        [100, 42], [96, 45], [96, 55], [100, 58], [100, 94], [93, 100],
        [7, 100], [0, 94], [0, 58], [4, 55], [4, 45], [0, 42],
      ];
      break;
    case "rect":
    default:
      bodyPts = [[100, 100], [0, 100]];
      break;
  }

  if (topShape === "flt" && bodyShape === "chm") {
    topPts = [[0, 6], [9, 0], [91, 0], [100, 6]];
  } else if (topShape === "flt" && bodyShape === "pix") {
    topPts = [
      [0, 6], [5, 6], [5, 3], [10, 3], [10, 0],
      [90, 0], [90, 3], [95, 3], [95, 6], [100, 6],
    ];
  }

  return [...topPts, ...bodyPts];
}

export function polygonToClipPath(pts) {
  return `polygon(${pts.map(([x, y]) => `${x}% ${y}%`).join(", ")})`;
}

export function ptsToSvgPoints(pts, w = 230, h = 330, insetPx = 0) {
  const cx = w / 2;
  const cy = h / 2;
  return pts
    .map(([xPct, yPct]) => {
      let x = (xPct / 100) * w;
      let y = (yPct / 100) * h;
      if (insetPx !== 0) {
        const dx = x - cx;
        const dy = y - cy;
        const dist = Math.hypot(dx, dy) || 1;
        const scale = Math.max(0.2, (dist - insetPx) / dist);
        x = cx + dx * scale;
        y = cy + dy * scale;
      }
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

export function renderFrameSvg(pts, frameStyle) {
  const outer = ptsToSvgPoints(pts, 230, 330, 1.5);
  const inner = ptsToSvgPoints(pts, 230, 330, 7);
  const bevel = ptsToSvgPoints(pts, 230, 330, 5);

  let layers = "";
  switch (frameStyle) {
    case "dbl":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="3.5" stroke-linejoin="round" />
        <polygon points="${inner}" fill="none" stroke="var(--cl-border)" stroke-width="1.3" stroke-opacity="0.85" stroke-linejoin="round" />
      `;
      break;
    case "bvl":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="4" stroke-linejoin="round" />
        <polygon points="${bevel}" fill="none" stroke="#ffffff" stroke-width="1.5" stroke-opacity="0.38" stroke-linejoin="round" />
        <polygon points="${inner}" fill="none" stroke="#000000" stroke-width="1" stroke-opacity="0.28" stroke-linejoin="round" />
      `;
      break;
    case "brk":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="2" stroke-opacity="0.45" />
        <path d="M8,32 L8,8 L34,8 M196,8 L222,8 L222,32 M8,290 L8,320 L34,320 M196,320 L222,320 L222,290"
              fill="none" stroke="var(--cl-border)" stroke-width="4" stroke-linecap="square" />
      `;
      break;
    case "dsh":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="3" />
        <polygon points="${inner}" fill="none" stroke="var(--cl-border)" stroke-width="1.5" stroke-dasharray="6 4" stroke-opacity="0.85" />
      `;
      break;
    case "neo":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="6" stroke-opacity="0.35" stroke-linejoin="round" />
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="2.5" stroke-linejoin="round" />
        <polygon points="${inner}" fill="none" stroke="var(--cl-accent)" stroke-width="1.2" stroke-opacity="0.7" />
      `;
      break;
    case "pix":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="6" stroke-linejoin="miter" />
        <polygon points="${inner}" fill="none" stroke="var(--cl-fg)" stroke-width="2" stroke-opacity="0.45" stroke-dasharray="4 4" />
      `;
      break;
    case "sld":
    default:
      layers = `<polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="3.5" stroke-linejoin="round" />`;
      break;
  }

  return `<svg class="cl-frame-svg" viewBox="0 0 230 330" preserveAspectRatio="none" aria-hidden="true">${layers}</svg>`;
}

// =========================================================
// DECORATIVE TOPPERS & SILHOUETTES (Unique <filter id> per card)
// =========================================================

export function topperSvg(topperId, tierLabel = "") {
  switch (topperId) {
    case "gol":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20" preserveAspectRatio="none"><path d="M16,18 L16,4 L184,4 L184,18" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16,9 L184,9 M44,4 L44,18 M72,4 L72,18 M100,4 L100,18 M128,4 L128,18 M156,4 L156,18" stroke="currentColor" stroke-width="0.9" opacity="0.45"/></svg></div>`;
    case "cap":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><path d="M60,17 C72,3 128,3 140,17 Z" fill="currentColor" opacity="0.28"/><path d="M60,17 L140,17" stroke="currentColor" stroke-width="2" opacity="0.5"/><circle cx="100" cy="11" r="4.5" fill="currentColor" opacity="0.75"/></svg></div>`;
    case "bal":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><line x1="22" y1="10" x2="82" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.4"/><line x1="118" y1="10" x2="178" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.4"/><circle cx="100" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.85"/><path d="M94,5 Q100,10 94,15 M106,5 Q100,10 106,15 M93,10 L107,10" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.7"/></svg></div>`;
    case "typ": {
      const label = String(tierLabel || "CARD").toUpperCase();
      const halfW = Math.min(50, Math.max(20, label.length * 4.4 + 6));
      const lx2 = (100 - halfW).toFixed(1);
      const rx1 = (100 + halfW).toFixed(1);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><line x1="20" y1="10" x2="${lx2}" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.48"/><line x1="${rx1}" y1="10" x2="180" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.48"/><text x="100" y="13.5" text-anchor="middle" fill="currentColor" font-size="9.5" font-weight="800" letter-spacing="1.1">${esc(label)}</text></svg></div>`;
    }
    case "lrl":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><path d="M68,16 C56,12 56,5 68,3 M64,14 C58,10 60,6 68,5 M132,16 C144,12 144,5 132,3 M136,14 C142,10 140,6 132,5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" opacity="0.78"/><polygon points="100,3 102.5,8 108,8.5 103.5,12 105,17 100,14 95,17 96.5,12 92,8.5 97.5,8" fill="currentColor" opacity="0.85"/></svg></div>`;
    case "trp":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><polygon points="34,3 166,3 156,16 44,16" fill="currentColor" opacity="0.26"/><path d="M94,5 L106,5 L104,11 C104,13 96,13 96,11 Z M98,13 L102,13 L103,16 L97,16 Z" fill="currentColor" opacity="0.85"/></svg></div>`;
    case "wav":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20" preserveAspectRatio="none"><path d="M0,12 Q25,2 50,12 T100,12 T150,12 T200,12 L200,20 L0,20 Z" fill="currentColor" opacity="0.35"/></svg></div>`;
    case "crn":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><polygon points="82,16 86,5 94,11 100,3 106,11 114,5 118,16" fill="currentColor" opacity="0.8"/><circle cx="70" cy="11" r="2" fill="currentColor" opacity="0.65"/><circle cx="130" cy="11" r="2" fill="currentColor" opacity="0.65"/></svg></div>`;
    case "mrq":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20" preserveAspectRatio="none"><rect x="14" y="3" width="172" height="14" rx="2" fill="currentColor" opacity="0.22" stroke="currentColor" stroke-width="1.4"/><circle cx="24" cy="10" r="2" fill="currentColor"/><circle cx="44" cy="10" r="2" fill="currentColor"/><circle cx="156" cy="10" r="2" fill="currentColor"/><circle cx="176" cy="10" r="2" fill="currentColor"/><rect x="64" y="7" width="72" height="6" rx="1" fill="currentColor" opacity="0.7"/></svg></div>`;
    case "non":
    default:
      return "";
  }
}

export function sanitizeSvgMarkup(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed.toLowerCase().includes("<svg")) return "";
  return trimmed
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
}

let silhouetteFilterSeq = 0;

export function nextSilhouetteFilterId(prefix = "cl-sil-f") {
  silhouetteFilterSeq += 1;
  return `${prefix}-${silhouetteFilterSeq}`;
}

export function buildShadeTintMatrix(hexColor) {
  const norm = normalizeHex(hexColor, "#ffffff");
  const { r, g, b } = hexToRgb(norm);
  const rf = (r / 255).toFixed(4);
  const gf = (g / 255).toFixed(4);
  const bf = (b / 255).toFixed(4);
  const lum = relativeLuminance(norm);
  if (lum > 0.78) {
    return `-0.35 0 0 0 ${rf} 0 -0.35 0 0 ${gf} 0 0 -0.35 0 ${bf} 0 0 0 1 0`;
  }
  const sr = ((1 - r / 255) * 1.35).toFixed(4);
  const sg = ((1 - g / 255) * 1.35).toFixed(4);
  const sb = ((1 - b / 255) * 1.35).toFixed(4);
  return `${sr} 0 0 0 ${rf} 0 ${sg} 0 0 ${gf} 0 0 ${sb} 0 ${bf} 0 0 0 1 0`;
}

export function resolveSilhouetteColor(silhouetteColor, textColor) {
  if (!silhouetteColor || silhouetteColor === "auto") {
    return normalizeHex(textColor, "#ffffff");
  }
  return normalizeHex(silhouetteColor, textColor || "#ffffff");
}

export function silhouetteHtml(silhouetteId, isDuo, customSil, silhouetteColor, textColor, extraClass = "") {
  let effectiveId = silhouetteId;
  if (isDuo && silhouetteId === "m01") effectiveId = "m09";
  else if (isDuo && silhouetteId === "r01") effectiveId = "r09";
  const effColor = resolveSilhouetteColor(silhouetteColor, textColor);

  if (effectiveId === "cst") {
    if (customSil?.kind === "image" && customSil.dataUrl) {
      return `<img class="cl-silhouette-img" src="${esc(customSil.dataUrl)}" alt="Custom silhouette" />`;
    }
    if (customSil?.kind === "svg" && customSil.svgText) {
      return `<div class="cl-silhouette-custom-svg" style="color:${esc(effColor)}">${customSil.svgText}</div>`;
    }
    return `<span class="muted" style="font-size:11px;">Upload PNG/SVG or paste SVG in section 6</span>`;
  }

  const silEntry = SILHOUETTE_BY_ID.get(effectiveId);
  if (!silEntry?.file) {
    return `<span class="muted" style="font-size:11px;">Select a silhouette</span>`;
  }

  const resolvedUrl = new URL(silEntry.file, import.meta.url).href;
  const filterId = nextSilhouetteFilterId("cl-sil-f");
  const matrix = buildShadeTintMatrix(effColor);
  const cls = [
    "cl-silhouette-raster",
    silEntry.pixelated ? "cl-sil-pixel" : "",
    extraClass,
  ].filter(Boolean).join(" ");

  return `
    <svg class="${cls}" viewBox="0 0 100 100" role="img" aria-label="${esc(silEntry.label)}" data-sil-id="${esc(silEntry.id)}">
      <defs>
        <filter id="${filterId}" color-interpolation-filters="sRGB">
          <feColorMatrix type="matrix" data-cl-sil-matrix="1" values="${matrix}" />
        </filter>
      </defs>
      <image href="${esc(resolvedUrl)}" width="100" height="100" preserveAspectRatio="xMidYMax meet" filter="url(#${filterId})" />
    </svg>`;
}

// =========================================================
// SHORT READABLE DESIGN CODE (CL2)
// =========================================================

export function encodeDesignCode(opts) {
  const c = opts.colors || COLOR_PRESETS[0].colors;
  const hex5 = [c.bg1, c.bg2, c.border, c.accent, c.text]
    .map((h) => normalizeHex(h, "#000000").slice(1))
    .join(",");
  const elMask = ELEMENT_KEYS.map((k) => (opts.elements?.[k] ? "1" : "0")).join("");
  const tier = VALID_SETS.S.has(opts.suggestedTier) ? opts.suggestedTier : "Any";

  const scVal =
    !opts.silhouetteColor || opts.silhouetteColor === "auto"
      ? "auto"
      : normalizeHex(opts.silhouetteColor, "#ffffff").slice(1);
  const nbgVal =
    !opts.bannerBg || opts.bannerBg === "auto"
      ? "auto"
      : normalizeHex(opts.bannerBg, "#000000").slice(1);
  const nfgVal =
    !opts.bannerText || opts.bannerText === "auto"
      ? "auto"
      : normalizeHex(opts.bannerText, "#ffffff").slice(1);

  return [
    "CL2",
    `S:${tier}`,
    `th:${opts.theme || "fut"}`,
    `bd:${opts.bodyShape || "rect"}`,
    `tp:${opts.topShape || "flt"}`,
    `to:${opts.topper || "non"}`,
    `pt:${opts.pattern || "non"}`,
    `fr:${opts.frame || "sld"}`,
    `ty:${opts.typography || "mod"}`,
    `nb:${opts.nameBanner || "cln"}`,
    `fx:${opts.effect || "non"}`,
    `si:${opts.silhouette || "m01"}`,
    `c:${hex5}`,
    `el:${elMask}`,
    `sc:${scVal}`,
    `nbg:${nbgVal}`,
    `nfg:${nfgVal}`,
  ].join("|");
}

export function decodeDesignCode(raw) {
  const text = String(raw || "").trim();
  if (!text) return { ok: false, error: "Paste a CL2|... design code first." };

  const parts = text.split("|");
  if (parts[0] !== "CL2") {
    return { ok: false, error: "Code must start with CL2|" };
  }

  const kv = {};
  for (let i = 1; i < parts.length; i++) {
    const idx = parts[i].indexOf(":");
    if (idx === -1) return { ok: false, error: `Invalid token "${parts[i]}"` };
    const k = parts[i].slice(0, idx);
    const v = parts[i].slice(idx + 1);
    kv[k] = v;
  }

  const requiredKeys = ["S", "th", "bd", "tp", "to", "pt", "fr", "ty", "nb", "fx", "si", "c", "el"];
  for (const key of requiredKeys) {
    if (kv[key] === undefined) {
      return { ok: false, error: `Missing field "${key}:"` };
    }
    if (VALID_SETS[key] && !VALID_SETS[key].has(kv[key])) {
      return { ok: false, error: `Unknown ${key} value "${kv[key]}"` };
    }
  }

  const hexList = kv.c.split(",");
  if (hexList.length !== 5 || hexList.some((h) => !/^[0-9a-fA-F]{6}$/.test(h))) {
    return { ok: false, error: "Color field c: must have 5 comma-separated 6-digit hex codes." };
  }

  if (!/^[01]{8}$/.test(kv.el)) {
    return { ok: false, error: "Element mask el: must be 8 bits of 0/1." };
  }

  const elements = {};
  ELEMENT_KEYS.forEach((k, idx) => {
    elements[k] = kv.el[idx] === "1";
  });

  const colors = {
    bg1: `#${hexList[0].toLowerCase()}`,
    bg2: `#${hexList[1].toLowerCase()}`,
    border: `#${hexList[2].toLowerCase()}`,
    accent: `#${hexList[3].toLowerCase()}`,
    text: `#${hexList[4].toLowerCase()}`,
  };

  const parseOptColor = (val, label) => {
    if (val === undefined || val === "auto") return { ok: true, value: "auto" };
    if (!/^[0-9a-fA-F]{6}$/.test(val)) {
      return { ok: false, error: `${label} must be "auto" or a 6-digit hex code.` };
    }
    return { ok: true, value: `#${val.toLowerCase()}` };
  };

  const scRes = parseOptColor(kv.sc, "Silhouette color sc:");
  if (!scRes.ok) return scRes;
  const nbgRes = parseOptColor(kv.nbg, "Banner BG nbg:");
  if (!nbgRes.ok) return nbgRes;
  const nfgRes = parseOptColor(kv.nfg, "Banner text nfg:");
  if (!nfgRes.ok) return nfgRes;

  return {
    ok: true,
    statePatch: {
      suggestedTier: kv.S,
      theme: kv.th,
      bodyShape: kv.bd,
      topShape: kv.tp,
      topper: kv.to,
      pattern: kv.pt,
      frame: kv.fr,
      typography: kv.ty,
      nameBanner: kv.nb,
      bannerBg: nbgRes.value,
      bannerText: nfgRes.value,
      effect: kv.fx,
      silhouette: kv.si,
      silhouetteColor: scRes.value,
      colorPreset: "custom",
      colors,
      elements,
    },
  };
}

// =========================================================
// BANNER COLOURS & SHARED CARD RENDERERS
// =========================================================

export function resolveBannerColors(opts) {
  const c = opts?.colors || COLOR_PRESETS[0].colors;
  const vars = computeCardColorVars(c);
  const style = opts?.nameBanner || "cln";
  let defaultBg = c.bg2;
  let defaultFg = vars["--cl-fg"];
  if (style === "rib" || style === "sls") {
    defaultBg = vars["--cl-badge-bg"];
    defaultFg = vars["--cl-badge-fg"];
  } else if (style === "pix") {
    defaultBg = c.text;
    defaultFg = c.bg2;
  } else if (style === "arc") {
    defaultBg = "#111827";
    defaultFg = c.text;
  }
  const hasBg = Boolean(opts?.bannerBg && opts.bannerBg !== "auto");
  const hasFg = Boolean(opts?.bannerText && opts.bannerText !== "auto");
  return {
    bg: hasBg ? normalizeHex(opts.bannerBg, defaultBg) : normalizeHex(defaultBg, "#111827"),
    fg: hasFg ? normalizeHex(opts.bannerText, defaultFg) : normalizeHex(defaultFg, "#ffffff"),
    hasBg,
    hasFg,
    isBgAuto: !hasBg,
    isFgAuto: !hasFg,
  };
}

function buildShellStyle(opts) {
  const colorVars = computeCardColorVars(opts.colors);
  const banner = resolveBannerColors(opts);
  if (banner.hasBg) colorVars["--cl-nb-bg"] = banner.bg;
  if (banner.hasFg) colorVars["--cl-nb-fg"] = banner.fg;
  return { colorStyle: colorVarsToStyleString(colorVars), banner };
}

function shortSurname(fullName) {
  const parts = String(fullName || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return parts[0] || "";
  return parts[parts.length - 1];
}

/**
 * Shared full/compact/battle card renderer.
 * Supports legacy signature renderCardHtml(card, opts, compact, interactive)
 * or options object renderCardHtml(card, opts, { compact, interactive, hideStats, footerHtml, cardClass, wrapClass, extraMeta }).
 */
export function renderCardHtml(card, opts, compactOrCfg = false, interactiveLegacy = false) {
  const cfg =
    typeof compactOrCfg === "object" && compactOrCfg !== null
      ? compactOrCfg
      : { compact: Boolean(compactOrCfg), interactive: Boolean(interactiveLegacy) };

  const {
    compact = false,
    interactive = false,
    hideStats = false,
    footerHtml = "",
    cardClass = "",
    wrapClass = "",
  } = cfg;

  const {
    theme = "fut",
    bodyShape = "rect",
    topShape = "flt",
    topper = "non",
    pattern = "non",
    frame = "sld",
    typography = "mod",
    nameBanner = "cln",
    effect = "non",
    silhouette = "m01",
    silhouetteColor = "auto",
    colors = COLOR_PRESETS[0].colors,
    customSilhouette = null,
    elements = {
      silhouette: true,
      season: true,
      team: true,
      captain: true,
      waterAccent: false,
      headlineStats: true,
    },
    activeElement = null,
  } = opts || {};

  const pts = getCardPolygonPoints(topShape, bodyShape);
  const clipPath = polygonToClipPath(pts);
  const { colorStyle, banner } = buildShellStyle(opts);

  const padTopCut = topShape !== "flt" ? "cl-pad-top-cut" : "";
  const padBotCut = bodyShape === "shd" || bodyShape === "tpr" ? "cl-pad-bot-cut" : "";
  const fxClass = effect && effect !== "non" ? `cl-fx-${effect}` : "";
  const patClass = pattern && pattern !== "non" ? `cl-pat-${pattern}` : "";
  const compactClass = compact ? "cl-card--compact" : "";
  const largeArtClass = hideStats ? "cl-card--large-art" : "";
  const editClass = interactive ? "cl-edit-mode" : "";
  const zoneAttr = (z) => (interactive ? `data-cl-el-zone="${z}"` : "");
  const selCls = (z) => (interactive && activeElement === z ? "cl-el-selected" : "");

  const eras = Array.isArray(card.seasons) && card.seasons.length > 0 ? card.seasons : [card.season];
  const seasonLabel = card.season || (eras.length > 1 ? `${eras.length} Seasons` : eras[0] || "");
  const seasonText = elements.season ? esc(seasonLabel) : "";
  const teamText = elements.team ? esc(card.team || "") : "";
  const metaParts = [seasonText, teamText].filter(Boolean).join(" · ");

  const stat1Val = card.isGK ? fmtStat(card.stats?.concededPerGame) : fmtStat(card.stats?.gpg);
  const stat1Lbl = card.isGK ? "Conc/G" : card.isDuo ? "GPG / 2" : "GPG";
  const stat2Val = card.stats?.winRate != null ? `${fmtStat(card.stats.winRate)}%` : "—";
  const stat2Lbl = "Win %";

  const topperRaw = topperSvg(topper, card.tier);
  const topperHtml = interactive && topperRaw
    ? topperRaw.replace('<div class="cl-topper">', `<div class="cl-topper ${selCls("header")}" data-cl-el-zone="header">`)
    : topperRaw;

  const bannerCls = [
    "cl-card-identity",
    `cl-banner-${nameBanner}`,
    banner.hasBg ? "cl-banner-has-bg" : "",
    banner.hasFg ? "cl-banner-has-fg" : "",
    selCls("banner"),
  ].filter(Boolean).join(" ");

  const showHeadlineStats = !hideStats && Boolean(elements.headlineStats) && Boolean(card.stats);

  return `
    <div class="cl-card-wrap ${wrapClass}" data-card-id="${esc(card.id)}" data-card-tier="${esc(card.tier || "")}">
      <div class="cl-card-shell cl-shell-theme-${theme} cl-shell-frame-${frame}" style="${colorStyle}">
        <div
          class="cl-card cl-theme-${theme} cl-typo-${typography} ${patClass} ${fxClass} ${padTopCut} ${padBotCut} ${compactClass} ${largeArtClass} ${editClass} ${cardClass} ${selCls("surface")}"
          ${zoneAttr("surface")}
          style="clip-path:${clipPath}; -webkit-clip-path:${clipPath};"
        >
          ${renderFrameSvg(pts, frame)}
          ${topperHtml}
          <div class="cl-card-top ${selCls("header")}" ${zoneAttr("header")}>
            <div>
              ${elements.captain && card.isCaptainCard ? `<span class="cl-cap-badge">[C]</span>` : ""}
            </div>
          </div>

          <div class="cl-silhouette-box ${selCls("silhouette")}" ${zoneAttr("silhouette")}>
            ${elements.silhouette ? silhouetteHtml(silhouette, card.isDuo, customSilhouette, silhouetteColor, colors?.text) : `<span class="muted">No Silhouette</span>`}
            ${
              elements.waterAccent
                ? `<svg class="cl-water-accent" viewBox="0 0 200 22" preserveAspectRatio="none"><path d="M0,10 Q25,2 50,10 T100,10 T150,10 T200,10 L200,22 L0,22 Z" fill="currentColor"/></svg>`
                : ""
            }
          </div>

          <div class="${bannerCls}" ${zoneAttr("banner")}>
            <div class="cl-card-name" title="${esc(card.name)}">${esc(card.name)}</div>
            ${metaParts ? `<div class="cl-card-meta">${metaParts}</div>` : ""}
          </div>

          ${
            showHeadlineStats
              ? `<div class="cl-headline-stats ${selCls("stats")}" ${zoneAttr("stats")}>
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
          ${footerHtml ? `<div class="cl-battle-footer">${footerHtml}</div>` : ""}
        </div>
      </div>
    </div>
  `;
}

/**
 * Compact styled Clash Result Card highlighting ONLY the active battle stat
 * with clear Win / Loss / Tie visual state.
 */
export function renderClashCardHtml(card, opts, {
  sideLabel = "",
  outcome = "tie", // "win" | "lose" | "tie"
  statLabel = "",
  rawStat = null,
  chemPct = 0,
  chemPartner = "",
  battleScore = null,
  isLowerWins = false,
} = {}) {
  const {
    theme = "fut",
    bodyShape = "rect",
    topShape = "flt",
    topper = "non",
    pattern = "non",
    frame = "sld",
    typography = "mod",
    nameBanner = "cln",
    effect = "non",
    silhouette = "m01",
    silhouetteColor = "auto",
    colors = COLOR_PRESETS[0].colors,
    customSilhouette = null,
    elements = { silhouette: true, captain: true },
  } = opts || {};

  const pts = getCardPolygonPoints(topShape, bodyShape);
  const clipPath = polygonToClipPath(pts);
  const { colorStyle, banner } = buildShellStyle(opts);

  const fxClass = effect && effect !== "non" ? `cl-fx-${effect}` : "";
  const patClass = pattern && pattern !== "non" ? `cl-pat-${pattern}` : "";
  const padTopCut = topShape !== "flt" ? "cl-pad-top-cut" : "";
  const padBotCut = bodyShape === "shd" || bodyShape === "tpr" ? "cl-pad-bot-cut" : "";
  const outcomeCls =
    outcome === "win"
      ? "bm-clash-win"
      : outcome === "lose"
        ? "bm-clash-lose"
        : "bm-clash-tie";
  const outcomeText = outcome === "win" ? "WIN" : outcome === "lose" ? "LOST" : "TIE";

  const bannerCls = [
    "cl-card-identity",
    "bm-clash-identity",
    `cl-banner-${nameBanner}`,
    banner.hasBg ? "cl-banner-has-bg" : "",
    banner.hasFg ? "cl-banner-has-fg" : "",
  ].filter(Boolean).join(" ");

  const chemStr = chemPct > 0
    ? `+${chemPct}%${chemPartner ? ` (${esc(shortSurname(chemPartner))})` : ""}`
    : "+0%";
  const metaTxt = [card.season, card.team, card.isGK ? "GK" : ""].filter(Boolean).join(" · ");

  return `
    <div class="bm-clash-card-wrap ${outcomeCls}" data-card-id="${esc(card.id)}" data-card-tier="${esc(card.tier || "")}">
      <div class="bm-clash-top-strip">
        <span class="bm-clash-who">${esc(sideLabel)}</span>
        <span class="bm-clash-outcome bm-clash-outcome-${outcome}">${outcomeText}</span>
      </div>
      <div class="cl-card-shell cl-shell-theme-${theme} cl-shell-frame-${frame} bm-clash-shell" style="${colorStyle}">
        <div
          class="cl-card bm-clash-card cl-theme-${theme} cl-typo-${typography} ${patClass} ${fxClass} ${padTopCut} ${padBotCut}"
          style="clip-path:${clipPath}; -webkit-clip-path:${clipPath};"
        >
          ${renderFrameSvg(pts, frame)}
          ${topperSvg(topper, card.tier)}
          <div class="bm-clash-mid">
            <div class="bm-clash-sil">
              ${elements.silhouette !== false ? silhouetteHtml(silhouette, card.isDuo, customSilhouette, silhouetteColor, colors?.text) : ""}
            </div>
            <div class="bm-clash-info">
              <div class="${bannerCls}">
                <div class="cl-card-name" title="${esc(card.name)}">${esc(card.name)}</div>
                ${metaTxt ? `<div class="cl-card-meta">${esc(metaTxt)}</div>` : ""}
              </div>
              <div class="bm-clash-spotlight">
                <div class="bm-clash-stat-lbl">${esc(statLabel)}${isLowerWins ? " (Low)" : ""}</div>
                <div class="bm-clash-stat-score">${esc(fmtStat(battleScore))}</div>
                <div class="bm-clash-stat-break">Base ${esc(fmtStat(rawStat))} · Chem ${chemStr}</div>
              </div>
            </div>
          </div>
          ${outcome === "lose" ? `<div class="bm-clash-cracked">CRACKED</div>` : ""}
        </div>
      </div>
    </div>
  `;
}

/**
 * Dedicated Mini Card Top variant for the 5-7 card mobile bottom hand dock.
 * Tier colours/pattern/frame + tiny tinted silhouette + short surname (no stats) + subtle GK/chem indicator.
 */
export function renderMiniCardTopHtml(card, opts, {
  selected = false,
  isStatic = false,
  chemTier = 0,
  chemPct = 0,
  dataAttr = "",
} = {}) {
  const {
    theme = "fut",
    topShape = "flt",
    pattern = "non",
    frame = "sld",
    typography = "mod",
    silhouette = "m01",
    silhouetteColor = "auto",
    colors = COLOR_PRESETS[0].colors,
    customSilhouette = null,
  } = opts || {};

  // Use top edge cut with a flat bottom so the mini card sits cleanly in the bottom dock
  const pts = getCardPolygonPoints(topShape, "rect");
  const clipPath = polygonToClipPath(pts);
  const { colorStyle } = buildShellStyle(opts);
  const patClass = pattern && pattern !== "non" ? `cl-pat-${pattern}` : "";
  const surname = shortSurname(card.name);
  const tag = isStatic ? "div" : "button";
  const typeAttr = isStatic ? "" : 'type="button"';
  const chemClass = chemTier >= 3 ? "bm-mini-pip-gold" : chemTier >= 2 ? "bm-mini-pip-ok" : chemTier >= 1 ? "bm-mini-pip-dim" : "";

  return `
    <${tag} ${typeAttr} class="bm-mini-card-btn ${selected ? "is-selected" : ""} ${isStatic ? "is-static" : ""}" ${dataAttr} title="${esc(card.name)} (${esc(card.tier || "")})" data-card-tier="${esc(card.tier || "")}">
      <div class="cl-card-shell cl-shell-theme-${theme} cl-shell-frame-${frame} bm-mini-shell" style="${colorStyle}">
        <div
          class="cl-card bm-mini-card cl-theme-${theme} cl-typo-${typography} ${patClass}"
          style="clip-path:${clipPath}; -webkit-clip-path:${clipPath};"
        >
          ${renderFrameSvg(pts, frame)}
          <div class="bm-mini-indicators">
            ${card.isGK ? `<span class="bm-mini-gk">GK</span>` : `<span class="bm-mini-spacer"></span>`}
            ${chemTier > 0 ? `<span class="bm-mini-pip ${chemClass}" title="Chem +${Math.round(chemPct * 100)}%"></span>` : ""}
          </div>
          <div class="bm-mini-sil">
            ${silhouetteHtml(silhouette, card.isDuo, customSilhouette, silhouetteColor, colors?.text, "bm-mini-sil-svg")}
          </div>
          <div class="bm-mini-name">${esc(surname)}</div>
        </div>
      </div>
    </${tag}>
  `;
}

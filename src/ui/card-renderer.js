// Shared Card Renderer — Single HTML/SVG/CSS-var pipeline used by Card Lab & Mobile Battle UI

export const LAB_TIERS = ["Career", "Prime", "Talisman", "EUSA", "Immortal", "Debut", "Hattrick Hero", "Iron Man", "Fresher", "Anchor", "Wall"];
export const SUGGESTED_TIERS = ["Any", ...LAB_TIERS, "Duo"];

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
  { id: "px2", label: "[1] 8-Bit Deep Stepped Corners" },
  { id: "pxc", label: "[1] 8-Bit Cartridge Grip" },
  { id: "pxh", label: "[1] 8-Bit Pixel Shield" },
  { id: "pxk", label: "[1] Arcade Token Ticket" },
  { id: "pxm", label: "[1] Arcade Cabinet Side-Cut" },
  { id: "pxg", label: "[1] Boss Trophy Pedestal" },
  { id: "pxd", label: "[1] 8-Bit Double-Notch Frame" },
  { id: "pxb", label: "[1] 8-Bit Battlement Base" },
  { id: "pxp", label: "[1] Arcade Bevel Chevron" },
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
  { id: "pxk", label: "[1] 8-Bit Pixel Crown" },
  { id: "pxb", label: "[1] 8-Bit Pixel Battlement" },
  { id: "pxm", label: "[1] Arcade Marquee Arch" },
  { id: "pxw", label: "[1] 8-Bit Pixel Wings" },
  { id: "pxn", label: "[1] Cartridge Tab Notch" },
  { id: "pxv", label: "[1] 8-Bit Stepped Pyramid" },
  { id: "pxu", label: "[1] 8-Bit Pixel Wave" },
  { id: "pxd", label: "[1] Arcade Double-Peak" },
  { id: "pxc", label: "[1] RPG Corner Ears" },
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
  { id: "pxb", label: "[1] Pixel Box Plaque" },
  { id: "pxi", label: "[1] 8-Bit Inverted Tag" },
  { id: "pxm", label: "[1] Arcade Marquee Lights" },
  { id: "pxs", label: "[1] Pixel Scoreboard Bar" },
  { id: "pxc", label: "[1] Pixel Crown & Tier" },
  { id: "pxt", label: "[1] Pixel Stars & Tier" },
  { id: "pxr", label: "[1] 8-Bit Pixel Ribbon" },
  { id: "pxk", label: "[1] RPG Brackets [TIER]" },
  { id: "pxw", label: "[1] Pixel Winged Crest" },
  { id: "pxg", label: "[1] Boss HP-Bar Header" },
];

export const TEXT_TOPPERS = new Set([
  "typ", "pxb", "pxi", "pxm", "pxs", "pxc", "pxt", "pxr", "pxk", "pxw", "pxg",
]);

export const PATTERNS = [
  { id: "non", label: "Clean Gradient" },
  { id: "rip", label: "Water Ripples" },
  { id: "str", label: "Diagonal Stripes" },
  { id: "sun", label: "Sunburst Rays" },
  { id: "hlt", label: "Halftone Dots" },
  { id: "met", label: "Brushed Metallic Sheen" },
  { id: "pxd", label: "8-Bit Pixel Dither / Grid" },
  { id: "arc", label: "Arcade Perspective Grid" },
  { id: "pxb", label: "[1] 8-Bit Brick Wall" },
  { id: "pxc", label: "[1] 8-Bit Checkerboard" },
  { id: "wav", label: "[1] Pool Wave Bands" },
  { id: "lan", label: "[1] Pool Lane Ropes" },
  { id: "chv", label: "[1] Chevron Zigzag" },
  { id: "hex", label: "[1] Honeycomb / Hex Mesh" },
  { id: "rad", label: "[1] Concentric Target Rings" },
  { id: "crt", label: "[1] CRT Scanline Mesh" },
  { id: "dia", label: "[1] Diamond Argyle" },
  { id: "pns", label: "[1] Pinstripe Vertical" },
  { id: "pld", label: "[1] Tartan / Plaid" },
  { id: "tri", label: "[1] Isometric Triangles" },
  { id: "bvl", label: "[1] 8-Bit Pixel Crosshatch" },
  { id: "vtx", label: "[1] Pixel Vortex Burst" },
  { id: "bub", label: "[1] Rising Pool Bubbles" },
  { id: "wbt", label: "[1] Castle Battlement" },
  { id: "wnt", label: "[1] Goal Net Mesh" },
  { id: "wpl", label: "[1] Reinforced Steel Plate" },
  { id: "wsc", label: "[1] Shield Scale Armour" },
  { id: "ach", label: "[1] Chain Link Lattice" },
  { id: "acm", label: "[1] Compass Rose Rays" },
  { id: "arp", label: "[1] Rope Braid" },
  { id: "atd", label: "[1] Tides & Current" },
  { id: "rpa", label: "[2] Animated Water Ripples", animated: true },
  { id: "sta", label: "[2] Animated Diagonal Stripes", animated: true },
  { id: "sna", label: "[2] Animated Sunburst Rays", animated: true },
  { id: "mta", label: "[2] Animated Metallic Sheen", animated: true },
  { id: "pxa", label: "[2] Animated 8-Bit Pixel Dither", animated: true },
  { id: "ara", label: "[2] Animated Arcade Grid", animated: true },
  { id: "wva", label: "[2] Animated Pool Wave Bands", animated: true },
  { id: "lna", label: "[2] Animated Pool Lane Ropes", animated: true },
  { id: "cha", label: "[2] Animated Chevron Zigzag", animated: true },
  { id: "rda", label: "[2] Animated Target Rings", animated: true },
  { id: "cra", label: "[2] Animated CRT Scanlines", animated: true },
  { id: "vta", label: "[2] Animated Pixel Vortex", animated: true },
  { id: "bua", label: "[2] Animated Rising Bubbles", animated: true },
  { id: "aca", label: "[2] Animated Compass Rays", animated: true },
  { id: "ata", label: "[2] Animated Tides & Current", animated: true },
];

export const FRAMES = [
  { id: "sld", label: "Solid Clean" },
  { id: "dbl", label: "Double Line" },
  { id: "bvl", label: "Inner Metallic Bevel" },
  { id: "brk", label: "Corner Brackets" },
  { id: "dsh", label: "Dashed / Retro Stitch" },
  { id: "neo", label: "Neon Outer Glow" },
  { id: "pix", label: "8-Bit Chunky Pixel Frame" },
  { id: "px2", label: "[1] 8-Bit Double Pixel" },
  { id: "pxr", label: "[1] RPG Window Bevel" },
  { id: "pxs", label: "[1] 8-Bit Pixel Studs" },
  { id: "pxc", label: "[1] Arcade Dual-Tone Trim" },
  { id: "pxd", label: "[1] 8-Bit Checker Pixel" },
  { id: "pxk", label: "[1] Pixel Corner Clamps" },
  { id: "pxn", label: "[1] Arcade CRT Neon Double" },
  { id: "pxg", label: "[1] Boss Triple Championship" },
  { id: "pxh", label: "[1] 8-Bit Hazard / Stripe Trim" },
];

export const TYPOGRAPHY = [
  { id: "mod", label: "Modern Bold" },
  { id: "spt", label: "Sports Condensed" },
  { id: "16b", label: "16-Bit Retro" },
  { id: "8bt", label: "8-Bit Arcade" },
  { id: "p2p", label: "Press Start 2P (Pixel)" },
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
  { id: "prs", label: "[1] Prism Refraction" },
  { id: "vgn", label: "[1] Deep Vignette Pulse" },
  { id: "flg", label: "[1] Neon Edge Sweep" },
  { id: "snr", label: "[1] Sonar Radar Pulse" },
  { id: "emb", label: "[1] Rising Embers" },
  { id: "fsh", label: "[1] 8-Bit Flash Blink" },
  { id: "aur", label: "[1] Aurora Shimmer" },
  { id: "glc", label: "[1] 8-Bit Glitch Flicker" },
  { id: "stf", label: "[1] Starfield Drift" },
  { id: "wtr", label: "[1] Underwater Light Shafts" },
];

export const SILHOUETTE_TYPES = [
  { id: "mod", label: "Modern Shaded (15)" },
  { id: "ret", label: "Retro Pixel (12)" },
  { id: "cst", label: "Custom Upload / Paste SVG" },
];

export const SILHOUETTE_GLITCHES = [
  { id: "non", label: "None" },
  { id: "rgb", label: "RGB Chromatic Split" },
  { id: "slc", label: "Horizontal Slice Tear" },
  { id: "jtr", label: "8-Bit Jitter Shake" },
  { id: "flk", label: "Signal Drop Flicker" },
  { id: "vhs", label: "VHS Tracking Warp" },
  { id: "inv", label: "Negative Flash Invert" },
  { id: "gsh", label: "Ghost Echo Double" },
  { id: "pxs", label: "Pixel Corruption Burst" },
  { id: "blk", label: "Blackout Strobe" },
  { id: "shd", label: "Cyber Shatter Drift" },
  { id: "ht1", label: "Top-Half Horizontal Tear" },
  { id: "ht2", label: "Mid-Band Ribbon Tear" },
  { id: "ht3", label: "Triple-Band Scan Tear" },
  { id: "ht4", label: "VHS Horizontal Split" },
  { id: "ht5", label: "Rapid Shear Tear" },
  { id: "row", label: "Row Shear Glitch (Full)" },
  { id: "rw2", label: "Row Shear Glitch (Heavy Double)" },
  { id: "hb1", label: "Horizontal Bars: Thin Cut" },
  { id: "hb2", label: "Horizontal Bars: Medium Blocks" },
  { id: "hb3", label: "Horizontal Bars: Staggered Anchors" },
  { id: "hb4", label: "Horizontal Bars: Directional Shear" },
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
  sg: new Set(SILHOUETTE_GLITCHES.map((x) => x.id)),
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
    case "pxk":
      topPts = [
        [0, 7], [12, 7], [12, 3], [22, 3], [22, 6], [38, 6], [38, 3], [44, 3], [44, 0],
        [56, 0], [56, 3], [62, 3], [62, 6], [78, 6], [78, 3], [88, 3], [88, 7], [100, 7],
      ];
      break;
    case "pxb":
      topPts = [
        [0, 6], [8, 6], [8, 0], [26, 0], [26, 5], [40, 5], [40, 0],
        [60, 0], [60, 5], [74, 5], [74, 0], [92, 0], [92, 6], [100, 6],
      ];
      break;
    case "pxm":
      topPts = [
        [0, 7], [10, 7], [10, 2], [18, 2], [18, 0],
        [82, 0], [82, 2], [90, 2], [90, 7], [100, 7],
      ];
      break;
    case "pxw":
      topPts = [
        [0, 0], [22, 0], [22, 3], [32, 3], [32, 6],
        [68, 6], [68, 3], [78, 3], [78, 0], [100, 0],
      ];
      break;
    case "pxn":
      topPts = [
        [0, 4], [12, 4], [12, 0], [24, 0], [24, 4], [34, 4], [34, 0],
        [66, 0], [66, 4], [76, 4], [76, 0], [88, 0], [88, 4], [100, 4],
      ];
      break;
    case "pxv":
      topPts = [
        [0, 7], [16, 7], [16, 5], [30, 5], [30, 3], [42, 3], [42, 0],
        [58, 0], [58, 3], [70, 3], [70, 5], [84, 5], [84, 7], [100, 7],
      ];
      break;
    case "pxu":
      topPts = [
        [0, 6], [10, 6], [10, 3], [22, 3], [22, 6], [36, 6], [36, 2], [46, 2], [46, 0],
        [54, 0], [54, 2], [64, 2], [64, 6], [78, 6], [78, 3], [90, 3], [90, 6], [100, 6],
      ];
      break;
    case "pxd":
      topPts = [
        [0, 6], [8, 6], [8, 2], [16, 2], [16, 0], [34, 0], [34, 3], [42, 3], [42, 6],
        [58, 6], [58, 3], [66, 3], [66, 0], [84, 0], [84, 2], [92, 2], [92, 6], [100, 6],
      ];
      break;
    case "pxc":
      topPts = [
        [0, 2], [6, 2], [6, 0], [18, 0], [18, 4],
        [82, 4], [82, 0], [94, 0], [94, 2], [100, 2],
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
    case "px2":
      bodyPts = [
        [100, 90], [96, 90], [96, 94], [92, 94], [92, 97], [87, 97], [87, 100],
        [13, 100], [13, 97], [8, 97], [8, 94], [4, 94], [4, 90], [0, 90],
      ];
      break;
    case "pxc":
      bodyPts = [
        [100, 34], [96, 34], [96, 40], [100, 40], [100, 46], [96, 46], [96, 52], [100, 52],
        [100, 95], [94, 95], [94, 100], [6, 100], [6, 95], [0, 95],
        [0, 52], [4, 52], [4, 46], [0, 46], [0, 40], [4, 40], [4, 34], [0, 34],
      ];
      break;
    case "pxh":
      bodyPts = [
        [100, 82], [92, 82], [92, 88], [80, 88], [80, 93], [66, 93], [66, 97], [56, 97], [56, 100],
        [44, 100], [44, 97], [34, 97], [34, 93], [20, 93], [20, 88], [8, 88], [8, 82], [0, 82],
      ];
      break;
    case "pxk":
      bodyPts = [
        [100, 42], [94, 42], [94, 56], [100, 56], [100, 94], [94, 94], [94, 100],
        [6, 100], [6, 94], [0, 94], [0, 56], [6, 56], [6, 42], [0, 42],
      ];
      break;
    case "pxm":
      bodyPts = [
        [100, 22], [95, 22], [95, 68], [100, 74], [100, 96], [95, 96], [95, 100],
        [5, 100], [5, 96], [0, 96], [0, 74], [5, 68], [5, 22], [0, 22],
      ];
      break;
    case "pxg":
      bodyPts = [
        [100, 66], [95, 66], [95, 86], [86, 86], [86, 94], [76, 94], [76, 100],
        [24, 100], [24, 94], [14, 94], [14, 86], [5, 86], [5, 66], [0, 66],
      ];
      break;
    case "pxd":
      bodyPts = [
        [100, 26], [95, 26], [95, 34], [100, 34], [100, 72], [95, 72], [95, 80], [100, 80],
        [100, 95], [93, 95], [93, 100], [7, 100], [7, 95], [0, 95],
        [0, 80], [5, 80], [5, 72], [0, 72], [0, 34], [5, 34], [5, 26], [0, 26],
      ];
      break;
    case "pxb":
      bodyPts = [
        [100, 96], [88, 96], [88, 100], [66, 100], [66, 96], [58, 96], [58, 100],
        [42, 100], [42, 96], [34, 96], [34, 100], [12, 100], [12, 96], [0, 96],
      ];
      break;
    case "pxp":
      bodyPts = [
        [100, 86], [90, 94], [62, 94], [50, 100], [38, 94], [10, 94], [0, 86],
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
  } else if (topShape === "flt" && bodyShape === "px2") {
    topPts = [
      [0, 9], [4, 9], [4, 6], [8, 6], [8, 3], [13, 3], [13, 0],
      [87, 0], [87, 3], [92, 3], [92, 6], [96, 6], [96, 9], [100, 9],
    ];
  } else if (topShape === "flt" && (bodyShape === "pxc" || bodyShape === "pxk")) {
    topPts = [[0, 5], [6, 5], [6, 0], [94, 0], [94, 5], [100, 5]];
  } else if (topShape === "flt" && bodyShape === "pxd") {
    topPts = [[0, 5], [7, 5], [7, 0], [93, 0], [93, 5], [100, 5]];
  } else if (topShape === "flt" && (bodyShape === "pxh" || bodyShape === "pxm" || bodyShape === "pxg" || bodyShape === "pxb")) {
    topPts = [[0, 4], [5, 4], [5, 0], [95, 0], [95, 4], [100, 4]];
  } else if (topShape === "flt" && bodyShape === "pxp") {
    topPts = [[0, 5], [8, 0], [92, 0], [100, 5]];
  }

  return [...topPts, ...bodyPts];
}

const DEEP_BOTTOM_SHAPES = new Set(["shd", "tpr", "pxh", "pxg", "pxp"]);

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

export function renderFrameSvg(pts, frameStyle, borderGradient = false) {
  const outer = ptsToSvgPoints(pts, 230, 330, 0.75);
  const mid = ptsToSvgPoints(pts, 230, 330, 4.8);
  const inner = ptsToSvgPoints(pts, 230, 330, 7);
  const inner8 = ptsToSvgPoints(pts, 230, 330, 8);
  const innerDeep = ptsToSvgPoints(pts, 230, 330, 10.5);
  const bevel = ptsToSvgPoints(pts, 230, 330, 5);
  const gradId = borderGradient ? nextSilhouetteFilterId("cl-brd-g") : "";
  const defs = borderGradient
    ? `<defs><linearGradient id="${gradId}" x1="0%" y1="0%" x2="34%" y2="100%"><stop offset="0%" stop-color="var(--cl-bg1)" /><stop offset="100%" stop-color="var(--cl-bg2)" /></linearGradient></defs>`
    : "";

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
    case "px2":
      layers = `
        <g shape-rendering="crispEdges">
          <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="4" stroke-linejoin="miter" />
          <polygon points="${inner8}" fill="none" stroke="var(--cl-border)" stroke-width="2" stroke-linejoin="miter" />
        </g>
      `;
      break;
    case "pxr":
      layers = `
        <g shape-rendering="crispEdges">
          <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="5" stroke-linejoin="miter" />
          <polygon points="${mid}" fill="none" stroke="#ffffff" stroke-width="2" stroke-opacity="0.78" stroke-linejoin="miter" />
          <polygon points="${inner8}" fill="none" stroke="var(--cl-accent)" stroke-width="1.5" stroke-opacity="0.85" stroke-linejoin="miter" />
        </g>
      `;
      break;
    case "pxs":
      layers = `
        <g shape-rendering="crispEdges">
          <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="4.5" stroke-linejoin="miter" />
          <polygon points="${inner8}" fill="none" stroke="var(--cl-border)" stroke-width="1.5" stroke-dasharray="4 4" stroke-opacity="0.75" />
          <rect x="10" y="16" width="4" height="4" fill="var(--cl-fg)" opacity="0.88" />
          <rect x="216" y="16" width="4" height="4" fill="var(--cl-fg)" opacity="0.88" />
          <rect x="10" y="163" width="4" height="4" fill="var(--cl-accent)" opacity="0.92" />
          <rect x="216" y="163" width="4" height="4" fill="var(--cl-accent)" opacity="0.92" />
          <rect x="10" y="308" width="4" height="4" fill="var(--cl-fg)" opacity="0.88" />
          <rect x="216" y="308" width="4" height="4" fill="var(--cl-fg)" opacity="0.88" />
        </g>
      `;
      break;
    case "pxc":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="5" stroke-linejoin="miter" />
        <polygon points="${mid}" fill="none" stroke="var(--cl-accent)" stroke-width="2.6" stroke-linejoin="miter" />
        <polygon points="${inner8}" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.55" stroke-linejoin="miter" />
      `;
      break;
    case "pxd":
      layers = `
        <g shape-rendering="crispEdges">
          <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="4" stroke-linejoin="miter" />
          <polygon points="${mid}" fill="none" stroke="var(--cl-accent)" stroke-width="3.2" stroke-dasharray="5 5" stroke-linejoin="miter" />
          <polygon points="${mid}" fill="none" stroke="var(--cl-fg)" stroke-width="3.2" stroke-dasharray="5 5" stroke-dashoffset="5" stroke-opacity="0.72" stroke-linejoin="miter" />
          <polygon points="${inner8}" fill="none" stroke="var(--cl-border)" stroke-width="1.2" stroke-linejoin="miter" />
        </g>
      `;
      break;
    case "pxk":
      layers = `
        <g shape-rendering="crispEdges">
          <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="2.2" stroke-opacity="0.55" stroke-linejoin="miter" />
          <polygon points="${inner8}" fill="none" stroke="var(--cl-border)" stroke-width="1" stroke-opacity="0.35" stroke-linejoin="miter" />
          <path d="M9,38 L9,16 L31,16 M199,16 L221,16 L221,38 M9,290 L9,312 L31,312 M199,312 L221,312 L221,290" fill="none" stroke="var(--cl-border)" stroke-width="4.5" stroke-linecap="square" />
          <rect x="13" y="20" width="4" height="4" fill="var(--cl-accent)" />
          <rect x="213" y="20" width="4" height="4" fill="var(--cl-accent)" />
          <rect x="13" y="304" width="4" height="4" fill="var(--cl-accent)" />
          <rect x="213" y="304" width="4" height="4" fill="var(--cl-accent)" />
          <rect x="8" y="160" width="4" height="10" fill="var(--cl-border)" />
          <rect x="218" y="160" width="4" height="10" fill="var(--cl-border)" />
        </g>
      `;
      break;
    case "pxn":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="7" stroke-opacity="0.32" stroke-linejoin="miter" />
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="2.6" stroke-linejoin="miter" />
        <polygon points="${inner8}" fill="none" stroke="var(--cl-accent)" stroke-width="2" stroke-linejoin="miter" />
        <polygon points="${innerDeep}" fill="none" stroke="#ffffff" stroke-width="1" stroke-opacity="0.45" stroke-linejoin="miter" />
      `;
      break;
    case "pxg":
      layers = `
        <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="5" stroke-linejoin="miter" />
        <polygon points="${mid}" fill="none" stroke="var(--cl-accent)" stroke-width="2.5" stroke-linejoin="miter" />
        <polygon points="${inner8}" fill="none" stroke="var(--cl-fg)" stroke-width="1.5" stroke-dasharray="6 3" stroke-opacity="0.85" stroke-linejoin="miter" />
        <polygon points="11,160 15,165 11,170 7,165" fill="var(--cl-fg)" stroke="var(--cl-border)" stroke-width="1" />
        <polygon points="219,160 223,165 219,170 215,165" fill="var(--cl-fg)" stroke="var(--cl-border)" stroke-width="1" />
      `;
      break;
    case "pxh":
      layers = `
        <g shape-rendering="crispEdges">
          <polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="3.5" stroke-linejoin="miter" />
          <polygon points="${mid}" fill="none" stroke="var(--cl-accent)" stroke-width="3.6" stroke-dasharray="8 4" stroke-opacity="0.9" stroke-linejoin="miter" />
          <polygon points="${innerDeep}" fill="none" stroke="var(--cl-border)" stroke-width="1.4" stroke-opacity="0.8" stroke-linejoin="miter" />
        </g>
      `;
      break;
    case "sld":
    default:
      layers = `<polygon points="${outer}" fill="none" stroke="var(--cl-border)" stroke-width="3.5" stroke-linejoin="round" />`;
      break;
  }

  if (borderGradient) {
    layers = layers.replace(/var\(--cl-border\)/g, `url(#${gradId})`);
  }

  return `<svg class="cl-frame-svg" viewBox="0 0 230 330" preserveAspectRatio="none" aria-hidden="true">${defs}${layers}</svg>`;
}

// =========================================================
// DECORATIVE TOPPERS & SILHOUETTES (Unique <filter id> per card)
// =========================================================

export function topperSvg(topperId, tierLabel = "", customTitle = "") {
  const rawLabel = String(customTitle || "").trim() || String(tierLabel || "CARD");
  const label = rawLabel.toUpperCase();
  const fontSize = label.length > 13 ? 7.0 : label.length > 10 ? 7.9 : 9.2;
  const charW = fontSize * 0.52;
  const halfW = Math.min(68, Math.max(26, label.length * charW + 8));
  const lx = +(100 - halfW).toFixed(1);
  const rx = +(100 + halfW).toFixed(1);
  const boxW = +(halfW * 2).toFixed(1);
  const textEl = `<text x="100" y="13.2" text-anchor="middle" fill="currentColor" font-size="${fontSize}" font-weight="800" letter-spacing="1">${esc(label)}</text>`;

  switch (topperId) {
    case "gol":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20" preserveAspectRatio="none"><path d="M16,18 L16,4 L184,4 L184,18" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16,9 L184,9 M44,4 L44,18 M72,4 L72,18 M100,4 L100,18 M128,4 L128,18 M156,4 L156,18" stroke="currentColor" stroke-width="0.9" opacity="0.45"/></svg></div>`;
    case "cap":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><path d="M60,17 C72,3 128,3 140,17 Z" fill="currentColor" opacity="0.28"/><path d="M60,17 L140,17" stroke="currentColor" stroke-width="2" opacity="0.5"/><circle cx="100" cy="11" r="4.5" fill="currentColor" opacity="0.75"/></svg></div>`;
    case "bal":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><line x1="22" y1="10" x2="82" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.4"/><line x1="118" y1="10" x2="178" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.4"/><circle cx="100" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8" opacity="0.85"/><path d="M94,5 Q100,10 94,15 M106,5 Q100,10 106,15 M93,10 L107,10" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.7"/></svg></div>`;
    case "typ": {
      const typFontSize = label.length > 13 ? 7.4 : label.length > 10 ? 8.3 : 9.5;
      const typHalfW = Math.min(68, Math.max(20, label.length * (typFontSize * 0.5) + 6));
      const lx2 = (100 - typHalfW).toFixed(1);
      const rx1 = (100 + typHalfW).toFixed(1);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><line x1="20" y1="10" x2="${lx2}" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.48"/><line x1="${rx1}" y1="10" x2="180" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.48"/><text x="100" y="13.5" text-anchor="middle" fill="currentColor" font-size="${typFontSize}" font-weight="800" letter-spacing="1.1">${esc(label)}</text></svg></div>`;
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
    case "pxb": {
      const ix = +(lx + 2).toFixed(1);
      const irx = +(rx - 2).toFixed(1);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><line x1="12" y1="10" x2="${lx}" y2="10" stroke="currentColor" stroke-width="1.8" opacity="0.55"/><line x1="${rx}" y1="10" x2="188" y2="10" stroke="currentColor" stroke-width="1.8" opacity="0.55"/><rect x="12" y="8" width="4" height="4" fill="currentColor" opacity="0.7"/><rect x="184" y="8" width="4" height="4" fill="currentColor" opacity="0.7"/><polygon points="${ix},3 ${irx},3 ${irx},5 ${rx},5 ${rx},15 ${irx},15 ${irx},17 ${ix},17 ${ix},15 ${lx},15 ${lx},5 ${ix},5" fill="currentColor" fill-opacity="0.16" stroke="currentColor" stroke-width="1.6"/></g>${textEl}</svg></div>`;
    }
    case "pxi": {
      const sqL1 = +(lx - 9).toFixed(1);
      const sqL2 = +(lx - 16).toFixed(1);
      const sqR1 = +(rx + 6).toFixed(1);
      const sqR2 = +(rx + 13).toFixed(1);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><rect x="${lx}" y="3" width="${boxW}" height="14" fill="currentColor"/><rect x="${lx + 2}" y="2" width="${boxW - 4}" height="16" fill="currentColor"/><rect x="${sqL1}" y="8" width="4" height="4" fill="currentColor" opacity="0.82"/><rect x="${sqL2}" y="9" width="3" height="2" fill="currentColor" opacity="0.52"/><rect x="${sqR1}" y="8" width="4" height="4" fill="currentColor" opacity="0.82"/><rect x="${sqR2}" y="9" width="3" height="2" fill="currentColor" opacity="0.52"/></g><text x="100" y="13.2" text-anchor="middle" fill="var(--cl-bg2, #111827)" font-size="${fontSize}" font-weight="800" letter-spacing="1">${esc(label)}</text></svg></div>`;
    }
    case "pxm":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><rect x="10" y="2" width="180" height="16" fill="currentColor" fill-opacity="0.15" stroke="currentColor" stroke-width="1.6"/><rect x="15" y="5" width="3" height="3" fill="currentColor" opacity="0.95"/><rect x="15" y="12" width="3" height="3" fill="currentColor" opacity="0.45"/><rect x="24" y="5" width="3" height="3" fill="currentColor" opacity="0.45"/><rect x="24" y="12" width="3" height="3" fill="currentColor" opacity="0.95"/><rect x="173" y="5" width="3" height="3" fill="currentColor" opacity="0.95"/><rect x="173" y="12" width="3" height="3" fill="currentColor" opacity="0.45"/><rect x="182" y="5" width="3" height="3" fill="currentColor" opacity="0.45"/><rect x="182" y="12" width="3" height="3" fill="currentColor" opacity="0.95"/></g>${textEl}</svg></div>`;
    case "pxs": {
      const cLx = +(lx - 6).toFixed(1);
      const cRx = +(rx + 6).toFixed(1);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><rect x="14" y="2" width="172" height="16" fill="currentColor" fill-opacity="0.12"/><line x1="14" y1="2.5" x2="186" y2="2.5" stroke="currentColor" stroke-width="2"/><line x1="14" y1="17.5" x2="186" y2="17.5" stroke="currentColor" stroke-width="2"/><rect x="14" y="4" width="3" height="12" fill="currentColor" opacity="0.7"/><rect x="183" y="4" width="3" height="12" fill="currentColor" opacity="0.7"/><path d="M${cLx - 5},6 L${cLx - 2},6 L${cLx + 1},10 L${cLx - 2},14 L${cLx - 5},14 L${cLx - 2},10 Z M${cLx - 11},6 L${cLx - 8},6 L${cLx - 5},10 L${cLx - 8},14 L${cLx - 11},14 L${cLx - 8},10 Z" fill="currentColor" opacity="0.75"/><path d="M${cRx + 5},6 L${cRx + 2},6 L${cRx - 1},10 L${cRx + 2},14 L${cRx + 5},14 L${cRx + 2},10 Z M${cRx + 11},6 L${cRx + 8},6 L${cRx + 5},10 L${cRx + 8},14 L${cRx + 11},14 L${cRx + 8},10 Z" fill="currentColor" opacity="0.75"/></g>${textEl}</svg></div>`;
    }
    case "pxc": {
      const cxL = +(lx - 14).toFixed(1);
      const cxR = +(rx + 2).toFixed(1);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><line x1="14" y1="16" x2="186" y2="16" stroke="currentColor" stroke-width="1.4" opacity="0.48"/><rect x="${lx}" y="14.5" width="${boxW}" height="2.5" fill="currentColor" opacity="0.85"/><polygon points="${cxL},13 ${cxL},5 ${cxL + 3},8 ${cxL + 6},4 ${cxL + 9},8 ${cxL + 12},5 ${cxL + 12},13" fill="currentColor" opacity="0.88"/><polygon points="${cxR},13 ${cxR},5 ${cxR + 3},8 ${cxR + 6},4 ${cxR + 9},8 ${cxR + 12},5 ${cxR + 12},13" fill="currentColor" opacity="0.88"/><rect x="14" y="8" width="3" height="3" fill="currentColor" opacity="0.55"/><rect x="183" y="8" width="3" height="3" fill="currentColor" opacity="0.55"/></g>${textEl}</svg></div>`;
    }
    case "pxt": {
      const sxL = +(lx - 9).toFixed(1);
      const sxR = +(rx + 9).toFixed(1);
      const lineLx = Math.max(18, lx - 18);
      const lineRx = Math.min(182, rx + 18);
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><line x1="14" y1="10" x2="${lineLx}" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><line x1="${lineRx}" y1="10" x2="186" y2="10" stroke="currentColor" stroke-width="1.5" opacity="0.45"/><rect x="${sxL - 1.5}" y="4.5" width="3" height="11" fill="currentColor" opacity="0.88"/><rect x="${sxL - 5.5}" y="8.5" width="11" height="3" fill="currentColor" opacity="0.88"/><rect x="${sxR - 1.5}" y="4.5" width="3" height="11" fill="currentColor" opacity="0.88"/><rect x="${sxR - 5.5}" y="8.5" width="11" height="3" fill="currentColor" opacity="0.88"/><rect x="14" y="8.5" width="3" height="3" fill="currentColor" opacity="0.65"/><rect x="183" y="8.5" width="3" height="3" fill="currentColor" opacity="0.65"/></g>${textEl}</svg></div>`;
    }
    case "pxr": {
      const tailL = Math.max(10, +(lx - 18).toFixed(1));
      const tailR = Math.min(190, +(rx + 18).toFixed(1));
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><polygon points="${tailL},5 ${lx},5 ${lx},15 ${tailL},15 ${tailL + 5},10" fill="currentColor" opacity="0.28"/><polygon points="${rx},5 ${tailR},5 ${tailR - 5},10 ${tailR},15 ${rx},15" fill="currentColor" opacity="0.28"/><rect x="${lx}" y="3" width="${boxW}" height="14" fill="currentColor" fill-opacity="0.22"/><line x1="${lx}" y1="3" x2="${rx}" y2="3" stroke="currentColor" stroke-width="1.8"/><line x1="${lx}" y1="17" x2="${rx}" y2="17" stroke="currentColor" stroke-width="1.8"/></g>${textEl}</svg></div>`;
    }
    case "pxk":
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><line x1="14" y1="10" x2="${lx - 6}" y2="10" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.52"/><line x1="${rx + 6}" y1="10" x2="186" y2="10" stroke="currentColor" stroke-width="1.6" stroke-dasharray="4 3" opacity="0.52"/><path d="M${lx + 4},3 L${lx - 2},3 L${lx - 2},17 L${lx + 4},17" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M${rx - 4},3 L${rx + 2},3 L${rx + 2},17 L${rx - 4},17" fill="none" stroke="currentColor" stroke-width="2.4"/><rect x="14" y="8" width="4" height="4" fill="currentColor" opacity="0.72"/><rect x="182" y="8" width="4" height="4" fill="currentColor" opacity="0.72"/></g>${textEl}</svg></div>`;
    case "pxw": {
      const wL = +(lx - 3).toFixed(1);
      const wR = +(rx + 3).toFixed(1);
      const bar1 = Math.max(12, +(wL - 26).toFixed(1));
      const bar2 = Math.max(18, +(wL - 18).toFixed(1));
      const bar3 = Math.max(24, +(wL - 10).toFixed(1));
      const rBar1 = Math.min(188, +(wR + 26).toFixed(1));
      const rBar2 = Math.min(182, +(wR + 18).toFixed(1));
      const rBar3 = Math.min(176, +(wR + 10).toFixed(1));
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><rect x="${bar1}" y="4" width="${+(wL - bar1).toFixed(1)}" height="2.6" fill="currentColor" opacity="0.85"/><rect x="${bar2}" y="8.7" width="${+(wL - bar2).toFixed(1)}" height="2.6" fill="currentColor" opacity="0.65"/><rect x="${bar3}" y="13.4" width="${+(wL - bar3).toFixed(1)}" height="2.6" fill="currentColor" opacity="0.45"/><rect x="${wR}" y="4" width="${+(rBar1 - wR).toFixed(1)}" height="2.6" fill="currentColor" opacity="0.85"/><rect x="${wR}" y="8.7" width="${+(rBar2 - wR).toFixed(1)}" height="2.6" fill="currentColor" opacity="0.65"/><rect x="${wR}" y="13.4" width="${+(rBar3 - wR).toFixed(1)}" height="2.6" fill="currentColor" opacity="0.45"/><line x1="${lx}" y1="16.5" x2="${rx}" y2="16.5" stroke="currentColor" stroke-width="1.5" opacity="0.55"/></g>${textEl}</svg></div>`;
    }
    case "pxg": {
      const segs = [];
      for (let i = 0; i < 5; i += 1) {
        const sxL = +(lx - 9 - i * 6.5).toFixed(1);
        const sxR = +(rx + 5 + i * 6.5).toFixed(1);
        const op = +(0.9 - i * 0.14).toFixed(2);
        if (sxL >= 10) segs.push(`<rect x="${sxL}" y="7.5" width="4.5" height="5" fill="currentColor" opacity="${op}"/>`);
        if (sxR + 4.5 <= 190) segs.push(`<rect x="${sxR}" y="7.5" width="4.5" height="5" fill="currentColor" opacity="${op}"/>`);
      }
      return `<div class="cl-topper"><svg viewBox="0 0 200 20"><g shape-rendering="crispEdges"><rect x="10" y="5" width="180" height="10" fill="none" stroke="currentColor" stroke-width="1.2" opacity="0.4"/><rect x="${lx}" y="2.5" width="${boxW}" height="15" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6"/>${segs.join("")}</g>${textEl}</svg></div>`;
    }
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

function buildBarDisplacementUri(barHeight, mode) {
  const rects = [];
  let idx = 0;
  for (let y = 0; y < 100; y += barHeight) {
    let r = 128;
    if (mode === "thin") {
      const seq = [20, 235, 65, 195, 10, 245, 95, 170, 35, 220];
      r = seq[idx % seq.length];
    } else if (mode === "med") {
      const seq = [15, 240, 128, 30, 225, 75, 200, 10, 245];
      r = seq[idx % seq.length];
    } else if (mode === "stag") {
      if (idx % 2 === 0) {
        r = 128;
      } else {
        const seq = [10, 245, 35, 220, 15, 240];
        r = seq[((idx - 1) / 2) % seq.length];
      }
    } else if (mode === "dir") {
      const seq = [10, 45, 20, 80, 15, 60, 25, 90];
      r = seq[idx % seq.length];
    }
    rects.push(`<rect x='0' y='${y}' width='100' height='${barHeight}' fill='rgb(${r},128,0)'/>`);
    idx++;
  }
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none' shape-rendering='crispEdges'>${rects.join("")}</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const BAR_DISPLACEMENT_URIS = {
  hb1: buildBarDisplacementUri(2.5, "thin"),
  hb2: buildBarDisplacementUri(5, "med"),
  hb3: buildBarDisplacementUri(2.5, "stag"),
  hb4: buildBarDisplacementUri(3, "dir"),
};

export function silhouetteHtml(silhouetteId, isDuo, customSil, silhouetteColor, textColor, extraClass = "", silhouetteGlitch = "non") {
  let effectiveId = silhouetteId;
  if (isDuo && silhouetteId === "m01") effectiveId = "m09";
  else if (isDuo && silhouetteId === "r01") effectiveId = "r09";
  const effColor = resolveSilhouetteColor(silhouetteColor, textColor);
  const glitchCls = silhouetteGlitch && silhouetteGlitch !== "non" ? `cl-sil-glitch-${silhouetteGlitch}` : "";

  if (effectiveId === "cst") {
    if (customSil?.kind === "image" && customSil.dataUrl) {
      return `<img class="cl-silhouette-img ${glitchCls}" src="${esc(customSil.dataUrl)}" alt="Custom silhouette" />`;
    }
    if (customSil?.kind === "svg" && customSil.svgText) {
      return `<div class="cl-silhouette-custom-svg ${glitchCls}" style="color:${esc(effColor)}">${customSil.svgText}</div>`;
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
  const isRowShear = silhouetteGlitch === "row";
  const isRowShearHeavy = silhouetteGlitch === "rw2";
  const barUri = BAR_DISPLACEMENT_URIS[silhouetteGlitch] || null;
  const barScaleValues =
    silhouetteGlitch === "hb2"
      ? "0;30;0;-36;0;0"
      : silhouetteGlitch === "hb4"
      ? "0;28;0;-32;0;0"
      : "0;24;0;-28;0;0";
  const filterBody = isRowShear
    ? `
      <feColorMatrix type="matrix" data-cl-sil-matrix="1" values="${matrix}" result="tinted" />
      <feTurbulence type="fractalNoise" baseFrequency="0.002 0.34" numOctaves="2" seed="3" result="tearNoise">
        <animate attributeName="seed" values="3;9;15;4;11;3" dur="1.4s" repeatCount="indefinite" calcMode="discrete" />
      </feTurbulence>
      <feColorMatrix in="tearNoise" type="matrix" values="1 0 0 0 0  0 0 0 0 0.5  0 0 0 0 0  0 0 0 0 1" result="horizNoise" />
      <feDisplacementMap in="tinted" in2="horizNoise" scale="10" xChannelSelector="R" yChannelSelector="G">
        <animate attributeName="scale" values="0;0;16;10;22;7;0" keyTimes="0;0.45;0.55;0.68;0.78;0.9;1" dur="1.6s" repeatCount="indefinite" calcMode="discrete" />
      </feDisplacementMap>
    `
    : isRowShearHeavy
    ? `
      <feColorMatrix type="matrix" data-cl-sil-matrix="1" values="${matrix}" result="tinted" />
      <feTurbulence type="fractalNoise" baseFrequency="0.002 0.30" numOctaves="2" seed="5" result="tearNoise">
        <animate attributeName="seed" values="5;5;12;19;5" keyTimes="0;0.82;0.833;0.917;1" dur="3.6s" repeatCount="indefinite" calcMode="discrete" />
      </feTurbulence>
      <feColorMatrix in="tearNoise" type="matrix" values="1 0 0 0 0  0 0 0 0 0.5  0 0 0 0 0  0 0 0 0 1" result="horizNoise" />
      <feDisplacementMap in="tinted" in2="horizNoise" scale="0" xChannelSelector="R" yChannelSelector="G">
        <animate attributeName="scale" values="0;28;0;34;0;0" keyTimes="0;0.833;0.875;0.917;0.96;1" dur="3.6s" repeatCount="indefinite" calcMode="discrete" />
      </feDisplacementMap>
    `
    : barUri
    ? `
      <feColorMatrix type="matrix" data-cl-sil-matrix="1" values="${matrix}" result="tinted" />
      <feImage href="${barUri}" x="0" y="0" width="100" height="100" preserveAspectRatio="none" result="barMap" />
      <feDisplacementMap in="tinted" in2="barMap" scale="0" xChannelSelector="R" yChannelSelector="G">
        <animate attributeName="scale" values="${barScaleValues}" keyTimes="0;0.833;0.875;0.917;0.96;1" dur="3.6s" repeatCount="indefinite" calcMode="discrete" />
      </feDisplacementMap>
    `
    : `<feColorMatrix type="matrix" data-cl-sil-matrix="1" values="${matrix}" />`;
  const cls = [
    "cl-silhouette-raster",
    silEntry.pixelated ? "cl-sil-pixel" : "",
    glitchCls,
    extraClass,
  ].filter(Boolean).join(" ");

  return `
    <svg class="${cls}" viewBox="0 0 100 100" role="img" aria-label="${esc(silEntry.label)}" data-sil-id="${esc(silEntry.id)}">
      <defs>
        <filter id="${filterId}" x="-35%" y="0%" width="170%" height="100%" color-interpolation-filters="sRGB">
          ${filterBody}
        </filter>
      </defs>
      <image href="${esc(resolvedUrl)}" width="100" height="100" preserveAspectRatio="xMidYMax meet" filter="url(#${filterId})" />
    </svg>`;
}

const preloadedSilhouetteUrls = new Set();
const preloadedSilhouetteImgs = [];

/** Preload silhouette raster images (optionally scoped to "ret" or "mod") asynchronously so transitions have zero image decode stall. */
export function preloadCardSilhouettes(group = null) {
  if (typeof Image === "undefined") return;
  const targetGroup = group === "ret" || group === "mod" ? group : null;
  for (const entry of SILHOUETTE_BY_ID.values()) {
    if (!entry?.file) continue;
    if (targetGroup && entry.type !== targetGroup) continue;
    const url = new URL(entry.file, import.meta.url).href;
    if (preloadedSilhouetteUrls.has(url)) continue;
    preloadedSilhouetteUrls.add(url);
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    img.decode?.().catch(() => {});
    preloadedSilhouetteImgs.push(img);
  }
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
  const customTitle = String(opts.topperTitle || "").trim().slice(0, 24);
  const tcVal =
    !opts.topperColor || opts.topperColor === "auto"
      ? "auto"
      : normalizeHex(opts.topperColor, "#ffffff").slice(1);

  const tokens = [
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
  ];
  if (customTitle) {
    tokens.push(`tt:${encodeURIComponent(customTitle)}`);
  }
  if (tcVal !== "auto") {
    tokens.push(`tc:${tcVal}`);
  }
  if (opts.borderGradient) {
    tokens.push("bgr:1");
  }
  if (opts.silhouetteGlitch && opts.silhouetteGlitch !== "non") {
    tokens.push(`sg:${opts.silhouetteGlitch}`);
  }
  return tokens.join("|");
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
  const tcRes = parseOptColor(kv.tc, "Topper color tc:");
  if (!tcRes.ok) return tcRes;
  const sgVal = kv.sg !== undefined ? kv.sg : "non";
  if (!VALID_SETS.sg.has(sgVal)) {
    return { ok: false, error: `Unknown sg value "${sgVal}"` };
  }

  let topperTitle = "";
  if (kv.tt !== undefined) {
    try {
      topperTitle = decodeURIComponent(kv.tt).trim().slice(0, 24);
    } catch {
      topperTitle = String(kv.tt || "").trim().slice(0, 24);
    }
  }

  return {
    ok: true,
    statePatch: {
      suggestedTier: kv.S,
      theme: kv.th,
      bodyShape: kv.bd,
      topShape: kv.tp,
      topper: kv.to,
      topperTitle,
      topperColor: tcRes.value,
      pattern: kv.pt,
      frame: kv.fr,
      typography: kv.ty,
      nameBanner: kv.nb,
      bannerBg: nbgRes.value,
      bannerText: nfgRes.value,
      effect: kv.fx,
      silhouette: kv.si,
      silhouetteColor: scRes.value,
      silhouetteGlitch: sgVal,
      colorPreset: "custom",
      colors,
      borderGradient: kv.bgr === "1",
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
  if (opts?.topperColor && opts.topperColor !== "auto") {
    colorVars["--cl-topper-fg"] = normalizeHex(opts.topperColor, colorVars["--cl-fg"]);
  }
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
    topperTitle = "",
    pattern = "non",
    frame = "sld",
    typography = "mod",
    nameBanner = "cln",
    effect = "non",
    silhouette = "m01",
    silhouetteColor = "auto",
    silhouetteGlitch = "non",
    colors = COLOR_PRESETS[0].colors,
    customSilhouette = null,
    elements = {
      silhouette: true,
      season: true,
      team: true,
      captain: false,
      waterAccent: false,
      headlineStats: true,
    },
    activeElement = null,
  } = opts || {};

  const pts = getCardPolygonPoints(topShape, bodyShape);
  const clipPath = polygonToClipPath(pts);
  const { colorStyle, banner } = buildShellStyle(opts);

  const padTopCut = topShape !== "flt" ? "cl-pad-top-cut" : "";
  const padBotCut = DEEP_BOTTOM_SHAPES.has(bodyShape) ? "cl-pad-bot-cut" : "";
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
  const metaParts = card.matchLabel
    ? esc(card.matchLabel)
    : [seasonText, teamText].filter(Boolean).join(" · ");

  const stat1Val = card.isGK ? fmtStat(card.stats?.concededPerGame) : fmtStat(card.stats?.gpg);
  const stat1Lbl = card.isGK ? "Conc/G" : card.isDuo ? "GPG / 2" : "GPG";
  const stat2Val = card.stats?.winRate != null ? `${fmtStat(card.stats.winRate)}%` : "—";
  const stat2Lbl = "Win %";

  const topperRaw = topperSvg(topper, card.tier, topperTitle);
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
          ${renderFrameSvg(pts, frame, Boolean(opts?.borderGradient))}
          ${topperHtml}
          <div class="cl-card-top ${selCls("header")}" ${zoneAttr("header")}>
            <div>
              ${elements.captain && card.isCaptainCard ? `<span class="cl-cap-badge">[C]</span>` : ""}
            </div>
          </div>

          <div class="cl-silhouette-box ${selCls("silhouette")}" ${zoneAttr("silhouette")}>
            ${elements.silhouette ? silhouetteHtml(silhouette, card.isDuo, customSilhouette, silhouetteColor, colors?.text, "", silhouetteGlitch) : `<span class="muted">No Silhouette</span>`}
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
          ${!hideStats && footerHtml ? `<div class="cl-battle-footer">${footerHtml}</div>` : ""}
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
  revealStat = true,
  statUnit = "",
} = {}) {
  const {
    theme = "fut",
    bodyShape = "rect",
    topShape = "flt",
    topper = "non",
    topperTitle = "",
    pattern = "non",
    frame = "sld",
    typography = "mod",
    nameBanner = "cln",
    effect = "non",
    silhouette = "m01",
    silhouetteColor = "auto",
    silhouetteGlitch = "non",
    colors = COLOR_PRESETS[0].colors,
    customSilhouette = null,
    elements = { silhouette: true, captain: false },
  } = opts || {};

  const pts = getCardPolygonPoints(topShape, bodyShape);
  const clipPath = polygonToClipPath(pts);
  const { colorStyle, banner } = buildShellStyle(opts);

  const fxClass = effect && effect !== "non" ? `cl-fx-${effect}` : "";
  const patClass = pattern && pattern !== "non" ? `cl-pat-${pattern}` : "";
  const padTopCut = topShape !== "flt" ? "cl-pad-top-cut" : "";
  const padBotCut = DEEP_BOTTOM_SHAPES.has(bodyShape) ? "cl-pad-bot-cut" : "";
  const outcomeCls = revealStat
    ? outcome === "win"
      ? "bm-clash-win"
      : outcome === "lose"
        ? "bm-clash-lose"
        : "bm-clash-tie"
    : "bm-clash-pending";
  const outcomeText = outcome === "win" ? "WIN" : outcome === "lose" ? "LOST" : "TIE";

  const bannerCls = [
    "cl-card-identity",
    "bm-clash-identity",
    `cl-banner-${nameBanner}`,
    banner.hasBg ? "cl-banner-has-bg" : "",
    banner.hasFg ? "cl-banner-has-fg" : "",
  ].filter(Boolean).join(" ");

  const chemStr = `${chemPct}% chemistry`;
  const scoreDisplay =
    battleScore === null || battleScore === undefined
      ? "—"
      : `${fmtStat(battleScore)}${statUnit}`;
  const metaTxt = [card.season, card.team, card.isGK ? "GK" : ""].filter(Boolean).join(" · ");

  const buildShellHtml = () => `
      <div class="cl-card-shell cl-shell-theme-${theme} cl-shell-frame-${frame} bm-clash-shell" style="${colorStyle}">
        <div
          class="cl-card bm-clash-card cl-theme-${theme} cl-typo-${typography} ${patClass} ${fxClass} ${padTopCut} ${padBotCut}"
          style="clip-path:${clipPath}; -webkit-clip-path:${clipPath};"
        >
          ${renderFrameSvg(pts, frame, Boolean(opts?.borderGradient))}
          ${topperSvg(topper, card.tier, topperTitle)}
          <div class="bm-clash-sil">
            ${elements.silhouette !== false ? silhouetteHtml(silhouette, card.isDuo, customSilhouette, silhouetteColor, colors?.text, "", opts?.silhouetteGlitch || "non") : ""}
          </div>
          <div class="${bannerCls}">
            <div class="cl-card-name" title="${esc(card.name)}">${esc(card.name)}</div>
            ${metaTxt ? `<div class="cl-card-meta">${esc(metaTxt)}</div>` : ""}
          </div>
          ${revealStat ? `
          <div class="bm-clash-spotlight is-revealed">
            <div class="bm-clash-stat-score">${esc(scoreDisplay)}</div>
            <div class="bm-clash-stat-break">${esc(fmtStat(rawStat))} + ${esc(chemStr)}</div>
          </div>
          ` : `
          <div class="bm-clash-spotlight is-hidden" aria-hidden="true">
            <div class="bm-clash-stat-score">&nbsp;</div>
            <div class="bm-clash-stat-break">&nbsp;</div>
          </div>
          `}
        </div>
      </div>
  `;

  const isSplittable = revealStat && outcome === "lose";
  const wrapCls = `bm-clash-card-wrap ${outcomeCls}${isSplittable ? " bm-clash-splittable" : ""}`;
  const innerHtml = isSplittable
    ? `<div class="bm-clash-split-half bm-clash-split-left">${buildShellHtml()}</div><div class="bm-clash-split-half bm-clash-split-right" aria-hidden="true">${buildShellHtml()}</div>`
    : buildShellHtml();

  return `
    <div class="${wrapCls}" data-card-id="${esc(card.id)}" data-card-tier="${esc(card.tier || "")}">
      ${innerHtml}
    </div>
  `;
}

/**
 * Dedicated Mini Card Top variant for the 5-7 card mobile bottom hand dock.
 * Tier colours/pattern/frame + tiny tinted silhouette + short surname (no stats) + centered silhouette-colored chemistry dots.
 */
export function renderMiniCardTopHtml(card, opts, {
  selected = false,
  isStatic = false,
  chemTier = 0,
  chemPct = 0,
  dataAttr = "",
  forceRect = false,
  fullName = false,
} = {}) {
  const {
    theme = "fut",
    bodyShape = "rect",
    topShape = "flt",
    pattern = "non",
    frame = "sld",
    typography = "mod",
    silhouette = "m01",
    silhouetteColor = "auto",
    colors = COLOR_PRESETS[0].colors,
    customSilhouette = null,
  } = opts || {};

  // Use the same top edge cut and bodyShape bottom edge as the full card unless forceRect is enabled
  const pts = forceRect
    ? getCardPolygonPoints("flt", "rect")
    : getCardPolygonPoints(topShape, bodyShape);
  const clipPath = polygonToClipPath(pts);
  const padBotCut = !forceRect && DEEP_BOTTOM_SHAPES.has(bodyShape) ? "cl-pad-bot-cut" : "";
  const { colorStyle } = buildShellStyle(opts);
  const patClass = pattern && pattern !== "non" ? `cl-pat-${pattern}` : "";
  const displayName = fullName ? String(card.name || "") : shortSurname(card.name);
  const tag = isStatic ? "div" : "button";
  const typeAttr = isStatic ? "" : 'type="button"';
  const tierCount = Math.max(0, Math.min(3, Number(chemTier) || 0));
  const dotColor = resolveSilhouetteColor(silhouetteColor, colors?.text);
  const pipsHtml = Array.from({ length: tierCount }, () =>
    `<span class="bm-mini-pip" style="background:${esc(dotColor)};"></span>`
  ).join("");

  return `
    <${tag} ${typeAttr} class="bm-mini-card-btn ${selected ? "is-selected" : ""} ${isStatic ? "is-static" : ""}" ${dataAttr} title="${esc(card.name)} (${esc(card.tier || "")}) · Chem ${tierCount}/3" data-card-tier="${esc(card.tier || "")}">
      <div class="cl-card-shell cl-shell-theme-${theme} cl-shell-frame-${frame} bm-mini-shell" style="${colorStyle}">
        <div
          class="cl-card bm-mini-card ${forceRect ? "bm-mini-card-rect" : ""} cl-theme-${theme} cl-typo-${typography} ${patClass} ${padBotCut}"
          style="clip-path:${clipPath}; -webkit-clip-path:${clipPath};"
        >
          ${renderFrameSvg(pts, frame, Boolean(opts?.borderGradient))}
          <div class="bm-mini-indicators">
            <span class="bm-mini-pips" data-dot-color="${esc(dotColor)}" title="Chem ${tierCount}/3 (+${Math.round(chemPct * 100)}%)">${pipsHtml}</span>
          </div>
          <div class="bm-mini-sil">
            ${silhouetteHtml(silhouette, card.isDuo, customSilhouette, silhouetteColor, colors?.text, "bm-mini-sil-svg", opts?.silhouetteGlitch || "non")}
          </div>
          <div class="bm-mini-name ${fullName ? "bm-mini-name-full" : ""}">${esc(displayName)}</div>
        </div>
      </div>
    </${tag}>
  `;
}

// Tier Card Design Config, localStorage Dev Overrides & Single-Group Smart Poses

import {
  LAB_TIERS,
  SILHOUETTE_BY_ID,
  decodeDesignCode,
} from "./card-renderer.js";

const STORAGE_KEY_CODES = "ubswpc_battle_card_codes_v1";
const STORAGE_KEY_STYLED = "ubswpc_battle_styled_cards_v1";

export const TIER_ORDER = [...LAB_TIERS]; // ["Career", "Prime", "Talisman", "EUSA", "Immortal"]

export const DEFAULT_TIER_CODES = {
  Career:
    "CL2|S:Any|th:8bit|bd:pix|tp:pxs|to:typ|pt:met|fr:dbl|ty:8bt|nb:cln|fx:non|si:r02|c:f7f3e6,e6dec8,e6dec8,9b1c31,18181b|el:11100101|sc:auto|nbg:auto|nfg:auto",
  Prime:
    "CL2|S:Any|th:8bit|bd:pix|tp:wng|to:typ|pt:met|fr:sld|ty:8bt|nb:cln|fx:shm|si:r02|c:f7f3e6,e6dec8,4c0b17,9b1c31,4c0b17|el:11100101|sc:4c0b17|nbg:auto|nfg:4c0b17",
  Talisman:
    "CL2|S:Any|th:8bit|bd:pix|tp:pxs|to:typ|pt:met|fr:dbl|ty:8bt|nb:cln|fx:non|si:r02|c:7f1428,2d050e,7f1428,b8223d,ffffff|el:11100101|sc:ededed|nbg:auto|nfg:ffffff",
  EUSA:
    "CL2|S:Any|th:8bit|bd:pix|tp:wav|to:typ|pt:met|fr:dbl|ty:8bt|nb:cln|fx:glt|si:r02|c:d51538,cf9c02,8a6700,b8223d,ffffff|el:11100101|sc:ededed|nbg:auto|nfg:ffffff",
  Immortal:
    "CL2|S:Any|th:8bit|bd:pix|tp:fnt|to:typ|pt:met|fr:dbl|ty:8bt|nb:cln|fx:non|si:r02|c:27174f,09090b,c084fc,9333ea,f8fafc|el:11100101|sc:ededed|nbg:auto|nfg:ffffff",
};

const GK_POSES = {
  mod: ["m07", "m13"],
  ret: ["r07"],
};

const OUTFIELD_POSES = {
  mod: ["m01", "m02", "m03", "m04", "m05", "m06", "m08", "m10", "m11", "m12", "m14", "m15"],
  ret: ["r01", "r02", "r03", "r04", "r05", "r06", "r08", "r10", "r11", "r12"],
};

const DUO_POSE = {
  mod: "m09",
  ret: "r09",
};

function readStorageJson(key) {
  try {
    const raw = window.localStorage?.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeStorageJson(key, value) {
  try {
    if (value === null) {
      window.localStorage?.removeItem(key);
    } else {
      window.localStorage?.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota / private mode errors
  }
}

// In-memory cache synced with localStorage
let tierOverrides = readStorageJson(STORAGE_KEY_CODES) || {};
let styledCardsEnabled = (() => {
  const saved = readStorageJson(STORAGE_KEY_STYLED);
  return typeof saved === "boolean" ? saved : true;
})();

export function getStyledCardsEnabled() {
  return styledCardsEnabled;
}

export function setStyledCardsEnabled(enabled) {
  styledCardsEnabled = Boolean(enabled);
  writeStorageJson(STORAGE_KEY_STYLED, styledCardsEnabled);
  return styledCardsEnabled;
}

export function getTierDesignCodes() {
  const out = {};
  for (const tier of TIER_ORDER) {
    out[tier] =
      typeof tierOverrides[tier] === "string" && tierOverrides[tier].trim()
        ? tierOverrides[tier].trim()
        : DEFAULT_TIER_CODES[tier];
  }
  return out;
}

export function hasCustomTierOverrides() {
  return TIER_ORDER.some(
    (t) =>
      typeof tierOverrides[t] === "string" &&
      tierOverrides[t].trim() !== "" &&
      tierOverrides[t].trim() !== DEFAULT_TIER_CODES[t]
  );
}

export function setTierDesignCode(tier, rawCode) {
  if (!TIER_ORDER.includes(tier)) {
    return { ok: false, error: `Unknown tier "${tier}".` };
  }
  const code = String(rawCode || "").trim();
  const decoded = decodeDesignCode(code);
  if (!decoded.ok) {
    return { ok: false, error: `${tier}: ${decoded.error}` };
  }
  if (code === DEFAULT_TIER_CODES[tier]) {
    delete tierOverrides[tier];
  } else {
    tierOverrides[tier] = code;
  }
  writeStorageJson(STORAGE_KEY_CODES, tierOverrides);
  return { ok: true, code };
}

export function applyTierDesignCodes(codeMap) {
  const errors = [];
  const nextOverrides = { ...tierOverrides };
  for (const tier of TIER_ORDER) {
    if (codeMap[tier] === undefined) continue;
    const code = String(codeMap[tier] || "").trim();
    if (!code) {
      delete nextOverrides[tier];
      continue;
    }
    const decoded = decodeDesignCode(code);
    if (!decoded.ok) {
      errors.push(`${tier}: ${decoded.error}`);
      continue;
    }
    if (code === DEFAULT_TIER_CODES[tier]) {
      delete nextOverrides[tier];
    } else {
      nextOverrides[tier] = code;
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }
  tierOverrides = nextOverrides;
  writeStorageJson(STORAGE_KEY_CODES, tierOverrides);
  return { ok: true, errors: [] };
}

export function resetTierDesignCodes() {
  tierOverrides = {};
  writeStorageJson(STORAGE_KEY_CODES, null);
}

/**
 * Detect the single silhouette group ("mod" or "ret") from the first tier's code ("Career").
 * All smart-pose assignments across the Battle UI lock to this single group so Modern and Retro
 * silhouettes are never mixed on the same screen.
 */
export function getActiveSilhouetteGroup() {
  const codes = getTierDesignCodes();
  const res = decodeDesignCode(codes.Career);
  if (res.ok) {
    const silEntry = SILHOUETTE_BY_ID.get(res.statePatch.silhouette);
    if (silEntry?.type === "ret") return "ret";
    if (silEntry?.type === "mod") return "mod";
  }
  return "ret";
}

function hashPlayerKey(key) {
  const str = String(key || "player");
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministically assign a silhouette pose within the locked group:
 * - GKs (`card.isGK`) receive a GK pose from that group
 * - Duo cards receive the Duo pose from that group
 * - Outfielders receive a varied outfield pose hashed by `playerId`
 */
export function getSmartSilhouetteId(card, group = getActiveSilhouetteGroup()) {
  const safeGroup = group === "mod" ? "mod" : "ret";
  if (card?.isDuo) {
    return DUO_POSE[safeGroup];
  }
  const key = card?.playerId || card?.id || card?.name || "player";
  const hash = hashPlayerKey(key);
  if (card?.isGK) {
    const pool = GK_POSES[safeGroup];
    return pool[hash % pool.length];
  }
  const pool = OUTFIELD_POSES[safeGroup];
  return pool[hash % pool.length];
}

/**
 * Resolve complete card rendering options for any card using its tier's CL2 code
 * plus the locked single-group smart pose.
 */
export function getCardDesignOpts(card) {
  const codes = getTierDesignCodes();
  const tierKey = TIER_ORDER.includes(card?.tier) ? card.tier : "Career";
  let decoded = decodeDesignCode(codes[tierKey]);
  if (!decoded.ok) {
    decoded = decodeDesignCode(DEFAULT_TIER_CODES[tierKey] || DEFAULT_TIER_CODES.Career);
  }
  const basePatch = decoded.ok ? decoded.statePatch : decodeDesignCode(DEFAULT_TIER_CODES.Career).statePatch;
  const group = getActiveSilhouetteGroup();
  const smartSil = getSmartSilhouetteId(card, group);

  return {
    ...basePatch,
    silhouette: smartSil,
    customSilhouette: null,
  };
}

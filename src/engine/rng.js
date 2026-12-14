/**
 * Deterministic, JSON-serializable PRNG helpers (Mulberry32 + FNV-1a seed hash).
 * Every helper takes an explicit uint32 state and returns { ..., rngState }.
 */

/**
 * Normalize a number, string, or omitted seed into an unsigned 32-bit integer.
 */
export function normalizeSeed(seed) {
  if (typeof seed === "number" && Number.isFinite(seed)) {
    return (seed >>> 0) || 1;
  }
  if (typeof seed === "string" && seed.length > 0) {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0) || 1;
  }
  return (Date.now() >>> 0) || 1;
}

/**
 * Advance Mulberry32 state by one step and return float in [0, 1).
 */
export function nextRandom(rngState) {
  const nextState = (normalizeSeed(rngState) + 0x6d2b79f5) >>> 0;
  let t = nextState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const value = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return { value, rngState: nextState };
}

/**
 * Return a uniform integer in [0, maxExclusive).
 */
export function nextInt(rngState, maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error(`nextInt requires positive integer maxExclusive, got ${maxExclusive}`);
  }
  const { value, rngState: nextState } = nextRandom(rngState);
  return {
    value: Math.floor(value * maxExclusive),
    rngState: nextState,
  };
}

/**
 * Fisher-Yates shuffle returning a new array copy and updated rngState.
 */
export function shuffleArray(items, rngState) {
  const copy = [...items];
  let state = normalizeSeed(rngState);
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const step = nextInt(state, i + 1);
    state = step.rngState;
    const j = step.value;
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return { items: copy, rngState: state };
}

/**
 * Pick one random element from a non-empty array and return updated rngState.
 */
export function pickRandom(items, rngState) {
  if (!Array.isArray(items) || items.length === 0) {
    throw new Error("pickRandom requires a non-empty array");
  }
  const step = nextInt(rngState, items.length);
  return {
    item: items[step.value],
    rngState: step.rngState,
  };
}

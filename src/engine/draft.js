/**
 * Blind Draft (hidden stats), card sanitization, and Club Squad validation.
 */

import { mergeConfig } from "./config.js";
import { normalizeSeed, nextRandom, nextInt, pickRandom, shuffleArray } from "./rng.js";
import { getCardPlayerIds } from "./chemistry.js";

/**
 * Filter cards by pool ("Open", "Female", or "Mixed").
 */
export function filterPool(cards, pool = "Mixed") {
  if (!Array.isArray(cards)) return [];
  if (pool === "Open") return cards.filter((c) => c.gender === "Open");
  if (pool === "Female") return cards.filter((c) => c.gender === "Female");
  return [...cards];
}

/**
 * Return a card projection with stats stripped unless `revealStats` is true.
 */
export function sanitizeCard(card, { revealStats = false } = {}) {
  if (!card) return null;
  const base = {
    id: card.id,
    playerId: card.playerId,
    ...(Array.isArray(card.playerIds) ? { playerIds: [...card.playerIds] } : {}),
    ...(card.isDuo ? { isDuo: true } : {}),
    name: card.name,
    gender: card.gender,
    type: card.type,
    tier: card.tier,
    season: card.season,
    seasons: Array.isArray(card.seasons)
      ? [...card.seasons]
      : card.season && card.season !== "Career" && card.season !== "All"
        ? [card.season]
        : [],
    team: card.team,
    isGK: Boolean(card.isGK),
    isHybridGK: Boolean(card.isHybridGK),
    position: card.position || "",
    isCaptainCard: Boolean(card.isCaptainCard),
  };

  if (!revealStats) {
    return {
      ...base,
      apps: null,
      scorerApps: null,
      scorerCoverage: null,
      stats: null,
      statsHidden: true,
    };
  }

  return {
    ...base,
    apps: card.apps ?? null,
    scorerApps: card.scorerApps ?? null,
    scorerCoverage: card.scorerCoverage ?? null,
    stats: card.stats ? { ...card.stats } : null,
    statsHidden: false,
  };
}

function buildOffer(
  poolCards,
  pickedPlayerIds,
  excludePlayerIds,
  offerSize,
  forceGk,
  rngState,
  firstTeamWeight = null,
  playerTeamMap = null
) {
  const excluded = new Set([...(pickedPlayerIds || []), ...(excludePlayerIds || [])]);
  const available = poolCards.filter((c) => !getCardPlayerIds(c).some((pid) => excluded.has(pid)));

  // Group by playerId so one offer never shows two versions of the same player
  const byPlayer = new Map();
  for (const card of available) {
    if (!byPlayer.has(card.playerId)) {
      byPlayer.set(card.playerId, []);
    }
    byPlayer.get(card.playerId).push(card);
  }

  let state = normalizeSeed(rngState);
  const chosen = [];
  const chosenPlayers = new Set();

  if (forceGk) {
    const gkPlayers = [...byPlayer.entries()]
      .map(([pid, list]) => [pid, list.filter((c) => c.isGK)])
      .filter(([, list]) => list.length > 0);

    if (gkPlayers.length > 0) {
      const pPick = pickRandom(gkPlayers, state);
      state = pPick.rngState;
      const cPick = pickRandom(pPick.item[1], state);
      state = cPick.rngState;
      chosen.push(cPick.item.id);
      for (const pid of getCardPlayerIds(cPick.item)) chosenPlayers.add(pid);
    }
  }

  const remainingPlayers = [...byPlayer.keys()].filter((pid) => {
    const sample = byPlayer.get(pid)?.[0];
    return !getCardPlayerIds(sample).some((p) => chosenPlayers.has(p));
  });

  if (typeof firstTeamWeight === "number" && Number.isFinite(firstTeamWeight) && playerTeamMap) {
    const firstPids = [];
    const secondPids = [];
    for (const pid of remainingPlayers) {
      if (playerTeamMap[pid] === "1s") firstPids.push(pid);
      else secondPids.push(pid);
    }
    const shuf1 = shuffleArray(firstPids, state);
    const shuf2 = shuffleArray(secondPids, shuf1.rngState);
    state = shuf2.rngState;
    let i1 = 0;
    let i2 = 0;

    while (chosen.length < offerSize && (i1 < shuf1.items.length || i2 < shuf2.items.length)) {
      const r = nextRandom(state);
      state = r.rngState;
      const wantFirst = r.value < firstTeamWeight;
      let pid;
      if ((wantFirst && i1 < shuf1.items.length) || i2 >= shuf2.items.length) {
        pid = shuf1.items[i1++];
      } else {
        pid = shuf2.items[i2++];
      }
      const cPick = pickRandom(byPlayer.get(pid), state);
      state = cPick.rngState;
      chosen.push(cPick.item.id);
      chosenPlayers.add(pid);
    }
  } else {
    const shuffledPlayers = shuffleArray(remainingPlayers, state);
    state = shuffledPlayers.rngState;

    for (const pid of shuffledPlayers.items) {
      if (chosen.length >= offerSize) break;
      const candidates = byPlayer.get(pid);
      const cPick = pickRandom(candidates, state);
      state = cPick.rngState;
      chosen.push(cPick.item.id);
      chosenPlayers.add(pid);
    }
  }

  // Shuffle offer order so a forced GK isn't always slot 0
  const shuffledOffer = shuffleArray(chosen, state);
  return {
    offerIds: shuffledOffer.items,
    rngState: shuffledOffer.rngState,
  };
}

/**
 * Start a Blind Draft session for one player (3 hidden-stat candidates per pick by default).
 */
export function createBlindDraftState({
  cards,
  pool = "Mixed",
  deckSize = 5,
  excludePlayerIds = [],
  seed,
  config: rawConfig,
  offerSize,
  guaranteeGk = true,
  firstPickGkOfferSize = 0,
  excludePureGkAfterFirst = false,
  firstTeamWeight = null,
  playerTeamMap = null,
}) {
  if (deckSize !== 5 && deckSize !== 7) {
    throw new Error(`deckSize must be 5 or 7, got ${deckSize}`);
  }
  const config = mergeConfig(rawConfig);
  const resolvedOfferSize = offerSize ?? config.blindDraftOfferSize;
  const poolCards = filterPool(cards, pool);
  const excluded = new Set(excludePlayerIds || []);
  const uniquePlayers = new Set(
    poolCards.filter((c) => !excluded.has(c.playerId)).map((c) => c.playerId)
  );

  if (uniquePlayers.size < deckSize) {
    throw new Error(
      `Not enough unique players in ${pool} pool (${uniquePlayers.size}) for a ${deckSize}-card draft`
    );
  }

  let rngState = normalizeSeed(seed);
  const hasGk =
    !firstPickGkOfferSize &&
    guaranteeGk &&
    poolCards.some((c) => c.isGK && !excluded.has(c.playerId));
  let guaranteedGkSlot = -1;
  if (hasGk) {
    const slotPick = nextInt(rngState, deckSize);
    guaranteedGkSlot = slotPick.value;
    rngState = slotPick.rngState;
  }

  const pick1Cards =
    firstPickGkOfferSize > 0 ? poolCards.filter((c) => c.isGK) : poolCards;
  const pick1OfferSize =
    firstPickGkOfferSize > 0 ? firstPickGkOfferSize : resolvedOfferSize;

  const firstOffer = buildOffer(
    pick1Cards,
    [],
    excludePlayerIds,
    pick1OfferSize,
    guaranteedGkSlot === 0,
    rngState,
    firstTeamWeight,
    playerTeamMap
  );

  return {
    pool,
    deckSize,
    offerSize: resolvedOfferSize,
    guaranteeGk: Boolean(guaranteeGk),
    firstPickGkOfferSize: Number(firstPickGkOfferSize) || 0,
    excludePureGkAfterFirst: Boolean(excludePureGkAfterFirst),
    firstTeamWeight:
      typeof firstTeamWeight === "number" && Number.isFinite(firstTeamWeight)
        ? firstTeamWeight
        : null,
    playerTeamMap: playerTeamMap || null,
    excludePlayerIds: [...excluded],
    pickedIds: [],
    pickedPlayerIds: [],
    offeredGkAlready: false,
    guaranteedGkSlot,
    currentOffer: firstOffer.offerIds,
    complete: false,
    rngState: firstOffer.rngState,
  };
}

/**
 * Lock one candidate from `draftState.currentOffer` and advance to the next offer.
 */
export function pickDraftCandidate(draftState, cardId, cards, rawConfig) {
  if (draftState.complete) {
    throw new Error("Draft is already complete");
  }
  if (!draftState.currentOffer.includes(cardId)) {
    throw new Error(`Card ${cardId} is not in the current draft offer`);
  }

  const config = mergeConfig(rawConfig);
  const resolvedOfferSize = draftState.offerSize ?? config.blindDraftOfferSize;
  const poolCards = filterPool(cards, draftState.pool);
  const card = poolCards.find((c) => c.id === cardId);
  if (!card) {
    throw new Error(`Card ${cardId} not found in pool ${draftState.pool}`);
  }
  const cardPids = getCardPlayerIds(card);
  if (
    cardPids.some(
      (pid) =>
        draftState.pickedPlayerIds.includes(pid) ||
        (draftState.excludePlayerIds || []).includes(pid)
    )
  ) {
    throw new Error(`Max 1 copy per player allowed: ${card.name} (${card.playerId}) already drafted`);
  }

  const pickedIds = [...draftState.pickedIds, card.id];
  const pickedPlayerIds = [...draftState.pickedPlayerIds, ...cardPids];
  const offerHadGk = draftState.currentOffer.some((id) => {
    const c = poolCards.find((x) => x.id === id);
    return Boolean(c?.isGK);
  });
  const offeredGkAlready = draftState.offeredGkAlready || offerHadGk;

  if (pickedIds.length >= draftState.deckSize) {
    return {
      ...draftState,
      pickedIds,
      pickedPlayerIds,
      offeredGkAlready,
      currentOffer: [],
      complete: true,
    };
  }

  const nextPickIndex = pickedIds.length;
  const forceGk =
    !draftState.firstPickGkOfferSize &&
    draftState.guaranteeGk !== false &&
    !offeredGkAlready &&
    nextPickIndex === draftState.guaranteedGkSlot;
  const nextOfferCards = draftState.excludePureGkAfterFirst
    ? poolCards.filter((c) => !c.isGK || c.isHybridGK)
    : poolCards;
  const nextOffer = buildOffer(
    nextOfferCards,
    pickedPlayerIds,
    draftState.excludePlayerIds,
    resolvedOfferSize,
    forceGk,
    draftState.rngState,
    draftState.firstTeamWeight ?? null,
    draftState.playerTeamMap ?? null
  );

  return {
    ...draftState,
    pickedIds,
    pickedPlayerIds,
    offeredGkAlready,
    currentOffer: nextOffer.offerIds,
    complete: false,
    rngState: nextOffer.rngState,
  };
}

/**
 * Automatically draft a complete deck (used for AI opponents and test simulations).
 */
export function autoDraftDeck({
  cards,
  pool = "Mixed",
  deckSize = 5,
  excludePlayerIds = [],
  seed,
  config,
  offerSize,
  guaranteeGk = true,
}) {
  let state = createBlindDraftState({
    cards,
    pool,
    deckSize,
    excludePlayerIds,
    seed,
    config,
    offerSize,
    guaranteeGk,
  });

  while (!state.complete) {
    const pick = pickRandom(state.currentOffer, state.rngState);
    state = { ...state, rngState: pick.rngState };
    state = pickDraftCandidate(state, pick.item, cards, config);
  }

  return {
    deckIds: state.pickedIds,
    playerIds: state.pickedPlayerIds,
    rngState: state.rngState,
  };
}

/**
 * Validate a Club Squad deck against collection minimum (20), ownership, pool, and uniqueness.
 */
export function validateClubSquadDeck({
  deckCardIds,
  ownedCardIds,
  cardsById,
  pool = "Mixed",
  deckSize = 5,
  config: rawConfig,
}) {
  const config = mergeConfig(rawConfig);
  const errors = [];
  const ownedSet = new Set(ownedCardIds || []);

  if (ownedSet.size < config.minClubSquadCollection) {
    errors.push(
      `Club Squad requires at least ${config.minClubSquadCollection} owned cards (have ${ownedSet.size}).`
    );
  }

  if (!Array.isArray(deckCardIds) || deckCardIds.length !== deckSize) {
    errors.push(
      `Deck must contain exactly ${deckSize} cards (got ${Array.isArray(deckCardIds) ? deckCardIds.length : 0}).`
    );
  }

  const seenCardIds = new Set();
  const seenPlayerIds = new Set();

  for (const cid of deckCardIds || []) {
    if (seenCardIds.has(cid)) {
      errors.push(`Duplicate card in deck: ${cid}`);
      continue;
    }
    seenCardIds.add(cid);

    const card = cardsById instanceof Map ? cardsById.get(cid) : cardsById?.[cid];
    if (!card) {
      errors.push(`Unknown card ID: ${cid}`);
      continue;
    }
    if (!ownedSet.has(cid)) {
      errors.push(`Card not owned in collection: ${card.name} (${cid})`);
    }
    if (pool !== "Mixed" && card.gender !== pool) {
      errors.push(`Card ${card.name} (${card.gender}) is not eligible for ${pool} pool.`);
    }
    for (const pid of getCardPlayerIds(card)) {
      if (seenPlayerIds.has(pid)) {
        errors.push(`Duplicate player in deck: ${card.name} (${pid})`);
      }
      seenPlayerIds.add(pid);
    }
  }

  return {
    ok: errors.length === 0,
    errors,
  };
}

/**
 * Validate a 10-card Club Squad Comp Deck against collection minimum (20), ownership, pool, and uniqueness.
 */
export function validateClubSquadCompDeck({
  compDeckCardIds,
  ownedCardIds,
  cardsById,
  pool = "Mixed",
  config: rawConfig,
}) {
  const config = mergeConfig(rawConfig);
  return validateClubSquadDeck({
    deckCardIds: compDeckCardIds,
    ownedCardIds,
    cardsById,
    pool,
    deckSize: config.clubSquadCompDeckSize,
    config,
  });
}

/**
 * Deterministically draw `deckSize` (5 or 7) cards from a validated 10-card Comp Deck for a match.
 */
export function drawFromClubSquadCompDeck({ compDeckCardIds, deckSize = 5, seed = 1 }) {
  const { items, rngState } = shuffleArray(compDeckCardIds || [], normalizeSeed(seed));
  return {
    deckIds: items.slice(0, deckSize),
    rngState,
  };
}

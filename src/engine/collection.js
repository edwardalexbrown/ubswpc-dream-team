/**
 * Pure JS Collection Binder engine (zero DOM/network dependencies).
 * Shared by Dev Sandbox UI, future mobile app, and Cloudflare Worker.
 */

import { getCardPlayerIds } from "./chemistry.js";

export const CARD_DISPLAY_PRIORITY = [
  "Career",
  "Prime",
  "Talisman",
  "EUSA",
  "Immortal",
  "Debut",
  "Hattrick Hero",
  "Iron Man",
  "Fresher",
  "Anchor",
  "Wall",
];

export const SPECIAL_BINDER_TIERS = [
  "Talisman",
  "Immortal",
  "Debut",
  "Hattrick Hero",
  "Iron Man",
  "Fresher",
  "Anchor",
  "Wall",
];

const PRIORITY_RANK = new Map(
  CARD_DISPLAY_PRIORITY.map((tier, idx) => [tier, idx])
);

function tierRank(tier) {
  return PRIORITY_RANK.has(tier) ? PRIORITY_RANK.get(tier) : 999;
}

function teamOrder(team) {
  if (team === "1st" || team === "w1st") return 0;
  if (team === "2nd" || team === "w2nd") return 1;
  return 2;
}

function formatSeasonShort(season) {
  const m = /^(\d{2})-(\d{2})$/.exec(String(season || ""));
  return m ? `${m[1]}/${m[2]}` : String(season || "");
}

function toOwnedSet(ownedCardIds) {
  if (ownedCardIds instanceof Set) return ownedCardIds;
  return new Set(Array.isArray(ownedCardIds) ? ownedCardIds : []);
}

function groupCardsByPlayer(cards) {
  const byPlayer = new Map();
  for (const c of cards) {
    for (const pid of getCardPlayerIds(c)) {
      if (!byPlayer.has(pid)) byPlayer.set(pid, []);
      byPlayer.get(pid).push(c);
    }
  }
  for (const list of byPlayer.values()) {
    list.sort(
      (a, b) =>
        tierRank(a.tier) - tierRank(b.tier) ||
        String(a.season || "").localeCompare(String(b.season || "")) ||
        String(a.id || "").localeCompare(String(b.id || ""))
    );
  }
  return byPlayer;
}

/**
 * Return all cards for a given playerId sorted by CARD_DISPLAY_PRIORITY, season, id.
 */
export function getPlayerCards(playerId, cardsData) {
  const cards = cardsData?.cards || [];
  return cards
    .filter((c) => getCardPlayerIds(c).includes(playerId))
    .sort(
      (a, b) =>
        tierRank(a.tier) - tierRank(b.tier) ||
        String(a.season || "").localeCompare(String(b.season || "")) ||
        String(a.id || "").localeCompare(String(b.id || ""))
    );
}

/**
 * Resolve unlock state & which card should render on a regular season binder slot.
 * - Any owned card of the player unlocks the slot.
 * - Career takes display priority if owned; otherwise highest-priority owned card.
 * - If no card is owned, Career card is returned (rendered greyed out).
 */
export function resolveSeasonSlotCard(playerCards, ownedCardIds) {
  const ownedSet = toOwnedSet(ownedCardIds);
  const sorted = [...(playerCards || [])].sort(
    (a, b) =>
      tierRank(a.tier) - tierRank(b.tier) ||
      String(a.season || "").localeCompare(String(b.season || "")) ||
      String(a.id || "").localeCompare(String(b.id || ""))
  );
  const ownedCards = sorted.filter((c) => ownedSet.has(c.id));
  const unlocked = ownedCards.length > 0;
  const careerCard = sorted.find((c) => c.tier === "Career") || sorted[0] || null;
  const ownedCareer = ownedCards.find((c) => c.tier === "Career") || null;
  const displayCard = ownedCareer || ownedCards[0] || careerCard;

  return {
    unlocked,
    displayCard,
    ownedCount: ownedCards.length,
    totalCount: sorted.length,
  };
}

/**
 * Sort roster entries strictly by:
 * 1. Captain first
 * 2. Goalkeeper (isGK) second
 * 3. Team-season appearances descending
 * 4. Career appearances descending
 * 5. Name ascending
 */
function compareRosterEntries(a, b) {
  if (a.isCaptain !== b.isCaptain) return a.isCaptain ? -1 : 1;
  if (a.isGK !== b.isGK) return a.isGK ? -1 : 1;
  if (a.teamSeasonApps !== b.teamSeasonApps) return b.teamSeasonApps - a.teamSeasonApps;
  if (a.careerApps !== b.careerApps) return b.careerApps - a.careerApps;
  return String(a.name || "").localeCompare(String(b.name || ""));
}

/**
 * Build the complete ordered Collection Binder structure from cardsData and ownedCardIds.
 */
export function buildCollectionBinder(cardsData, ownedCardIds = []) {
  const cards = cardsData?.cards || [];
  const rosters = cardsData?.binderRosters || [];
  const ownedSet = toOwnedSet(ownedCardIds);
  const byPlayer = groupCardsByPlayer(cards);
  const pages = [];

  const buildSeasonPage = (roster, section) => {
    const capSet = new Set(roster.captainIds || []);
    const slots = (roster.players || [])
      .map((entry) => {
        const pCards = byPlayer.get(entry.playerId) || [];
        if (pCards.length === 0) return null;
        const careerCard = pCards.find((c) => c.tier === "Career") || pCards[0];
        const resolved = resolveSeasonSlotCard(pCards, ownedSet);
        return {
          slotType: "season",
          playerId: entry.playerId,
          name: careerCard.name,
          isCaptain: capSet.has(entry.playerId),
          isGK: Boolean(entry.isGK),
          isHybridGK: Boolean(entry.isHybridGK),
          teamSeasonApps: Number(entry.apps || 0),
          careerApps: Number(careerCard.apps || 0),
          unlocked: resolved.unlocked,
          displayCard: resolved.displayCard,
          ownedEditionsCount: resolved.ownedCount,
          totalEditionsCount: resolved.totalCount,
        };
      })
      .filter(Boolean)
      .sort(compareRosterEntries);

    const unlockedCount = slots.filter((s) => s.unlocked).length;
    const seasonLabel = formatSeasonShort(roster.season);
    return {
      id: `season|${roster.season}|${roster.team}`,
      section,
      kind: "season",
      season: roster.season,
      team: roster.team,
      teamLabel: roster.teamLabel,
      gender: roster.gender,
      title: `${roster.teamLabel} — ${seasonLabel}`,
      shortTitle: `${roster.teamLabel} ${seasonLabel}`,
      subtitle: `${roster.season === "26-27" ? "In-Progress Season Roster" : "Season Roster"} · Any card of a player unlocks their slot`,
      unlockedCount,
      totalCount: slots.length,
      slots,
    };
  };

  // 1. Men's regular seasons (21-22 -> 26-27, 1st then 2nd)
  const mensRosters = rosters
    .filter((r) => !r.isEusa && r.gender === "Open")
    .sort(
      (a, b) =>
        String(a.season).localeCompare(String(b.season)) ||
        teamOrder(a.team) - teamOrder(b.team)
    );
  for (const r of mensRosters) {
    pages.push(buildSeasonPage(r, "mens"));
  }

  // 2. Women's regular seasons (21-22 -> 26-27, w1st then w2nd)
  const womensRosters = rosters
    .filter((r) => !r.isEusa && r.gender === "Female")
    .sort(
      (a, b) =>
        String(a.season).localeCompare(String(b.season)) ||
        teamOrder(a.team) - teamOrder(b.team)
    );
  for (const r of womensRosters) {
    pages.push(buildSeasonPage(r, "womens"));
  }

  // 3. EUSA page (ordered via EUSA roster, strict per-card unlock)
  const eusaCards = cards.filter((c) => c.tier === "EUSA");
  if (eusaCards.length > 0) {
    const eusaRoster = rosters.find((r) => r.isEusa) || { captainIds: [], players: [] };
    const capSet = new Set(eusaRoster.captainIds || []);
    const eusaAppsByPid = new Map(
      (eusaRoster.players || []).map((p) => [p.playerId, p])
    );
    const slots = eusaCards
      .map((card) => {
        const pCards = byPlayer.get(card.playerId) || [card];
        const careerCard = pCards.find((c) => c.tier === "Career") || card;
        const rEntry = eusaAppsByPid.get(card.playerId);
        return {
          slotType: "card",
          playerId: card.playerId,
          name: card.name,
          isCaptain: capSet.has(card.playerId),
          isGK: Boolean(rEntry ? rEntry.isGK : card.isGK),
          isHybridGK: Boolean(rEntry ? rEntry.isHybridGK : card.isHybridGK),
          teamSeasonApps: Number(rEntry ? rEntry.apps : card.apps || 0),
          careerApps: Number(careerCard.apps || 0),
          unlocked: ownedSet.has(card.id),
          displayCard: card,
          ownedEditionsCount: pCards.filter((c) => ownedSet.has(c.id)).length,
          totalEditionsCount: pCards.length,
        };
      })
      .sort(compareRosterEntries);

    pages.push({
      id: "eusa|2023",
      section: "eusa",
      kind: "eusa",
      season: "EUSA 2023",
      team: "1st",
      teamLabel: "EUSA 2023",
      gender: "Open",
      title: "EUSA 2023",
      shortTitle: "EUSA 2023",
      subtitle: "Exact EUSA card unlocks each slot",
      unlockedCount: slots.filter((s) => s.unlocked).length,
      totalCount: slots.length,
      slots,
    });
  }

  // 4. Special card pages (one per non-empty tier in SPECIAL_BINDER_TIERS; excludes Prime)
  for (const tier of SPECIAL_BINDER_TIERS) {
    const tierCards = cards
      .filter((c) => c.tier === tier)
      .sort(
        (a, b) =>
          String(a.season || "").localeCompare(String(b.season || "")) ||
          (a.gender === b.gender ? 0 : a.gender === "Open" ? -1 : 1) ||
          String(a.team || "").localeCompare(String(b.team || "")) ||
          String(a.name || "").localeCompare(String(b.name || ""))
      );
    if (tierCards.length === 0) continue;

    const slots = tierCards.map((card) => {
      const pCards = byPlayer.get(card.playerId) || [card];
      const careerCard = pCards.find((c) => c.tier === "Career") || card;
      return {
        slotType: "card",
        playerId: card.playerId,
        name: card.name,
        isCaptain: false,
        isGK: Boolean(card.isGK),
        isHybridGK: Boolean(card.isHybridGK),
        teamSeasonApps: Number(card.apps || 0),
        careerApps: Number(careerCard.apps || 0),
        unlocked: ownedSet.has(card.id),
        displayCard: card,
        ownedEditionsCount: pCards.filter((c) => ownedSet.has(c.id)).length,
        totalEditionsCount: pCards.length,
      };
    });

    pages.push({
      id: `special|${tier}`,
      section: "specials",
      kind: "special",
      tier,
      title: `${tier} Cards`,
      shortTitle: tier,
      subtitle: `Exact ${tier} card unlocks each slot`,
      unlockedCount: slots.filter((s) => s.unlocked).length,
      totalCount: slots.length,
      slots,
    });
  }

  let ownedCards = 0;
  for (const c of cards) {
    if (ownedSet.has(c.id)) ownedCards += 1;
  }

  let unlockedPlayers = 0;
  for (const pCards of byPlayer.values()) {
    if (pCards.some((c) => ownedSet.has(c.id))) unlockedPlayers += 1;
  }

  return {
    pages,
    summary: {
      totalCards: cards.length,
      ownedCards,
      totalPlayers: byPlayer.size,
      unlockedPlayers,
      totalPages: pages.length,
    },
  };
}

/**
 * Return a player's full collection profile for the Player Detail Modal.
 */
export function getPlayerCollectionProfile(playerId, cardsData, ownedCardIds = []) {
  const ownedSet = toOwnedSet(ownedCardIds);
  const pCards = getPlayerCards(playerId, cardsData);
  if (pCards.length === 0) return null;

  const careerCard = pCards.find((c) => c.tier === "Career") || pCards[0];
  const entries = pCards.map((card) => ({
    card,
    owned: ownedSet.has(card.id),
  }));
  const seasonSet = new Set();
  for (const c of pCards) {
    const ss = Array.isArray(c.seasons) && c.seasons.length > 0 ? c.seasons : [c.season];
    for (const s of ss) {
      if (s && s !== "Career" && s !== "All") seasonSet.add(s);
    }
  }

  return {
    playerId,
    name: careerCard.name,
    gender: careerCard.gender,
    isGK: Boolean(careerCard.isGK),
    isHybridGK: Boolean(careerCard.isHybridGK),
    careerCard,
    cards: entries,
    ownedCount: entries.filter((e) => e.owned).length,
    totalCount: entries.length,
    seasons: [...seasonSet].sort(),
  };
}

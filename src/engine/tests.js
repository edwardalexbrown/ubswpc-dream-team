/**
 * Pure JS self-test suite for the Head-to-Head engine.
 * Zero DOM or network dependencies; runs directly in browser or any JS runtime.
 */

import {
  DEFAULT_CONFIG,
  SNAKE_SCHEDULES,
  evaluatePairLink,
  evaluateStarting7,
  computeStarting7SquadStats,
  getBestCardChemistry,
  computeBattleScore,
  evaluateCategoryMatchup,
  drawCrossBucketOptions,
  sanitizeCard,
  createBlindDraftState,
  pickDraftCandidate,
  autoDraftDeck,
  validateClubSquadDeck,
  validateClubSquadCompDeck,
  drawFromClubSquadCompDeck,
  indexCards,
  createMatch,
  chooseCategory,
  playCard,
  chooseCategoryAndPlayCard,
  getPublicMatchView,
  getDeckSpinCandidates,
  spinDeckReward,
  stepAiTurn,
} from "./index.js";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || "Assertion failed");
  }
}

function assertClose(actual, expected, message, tol = 1e-6) {
  if (Math.abs(actual - expected) > tol) {
    throw new Error(`${message}: expected ${expected}, got ${actual}`);
  }
}

function runTestCase(name, fn) {
  try {
    const details = fn();
    return { name, pass: true, details: details || "OK" };
  } catch (err) {
    return { name, pass: false, details: err?.message || String(err) };
  }
}

function pairLookup(chemistryData, pidA, pidB) {
  const key = pidA < pidB ? `${pidA}|${pidB}` : `${pidB}|${pidA}`;
  return chemistryData.pairs[key] || null;
}

/**
 * Run all Head-to-Head engine tests against loaded cardsData and chemistryData.
 */
export function runEngineTests(cardsData, chemistryData) {
  const { cardsById, statMeta, cards } = indexCards(cardsData);
  const results = [];

  // 1. Season-first + Veteran/Legacy card model & bySeason chemistry integrity
  results.push(
    runTestCase("Season-first + Veteran/Legacy dataset & bySeason integrity", () => {
      const legacyCareerCards = cards.filter((c) => c.type === "career" || c.tier === "Career");
      assert(legacyCareerCards.length === 0, `Expected 0 career cards, got ${legacyCareerCards.length}`);

      const veterans = cards.filter((c) => c.tier === "Veteran");
      const vetOpen = veterans.filter((c) => c.gender === "Open");
      const vetFem = veterans.filter((c) => c.gender === "Female");
      assert(veterans.length === 58, `Expected 58 Veteran cards, got ${veterans.length}`);
      assert(vetOpen.length === 34 && vetFem.length === 24, `Expected 34 Open / 24 Female Veterans, got ${vetOpen.length}/${vetFem.length}`);
      for (const v of veterans) {
        assert(v.type === "veteran" && Array.isArray(v.seasons) && v.seasons.length >= 3, `Veteran ${v.id} must have >= 3 seasons`);
      }

      const legacies = cards.filter((c) => c.tier === "Legacy");
      const legOpen = legacies.filter((c) => c.gender === "Open");
      const legFem = legacies.filter((c) => c.gender === "Female");
      assert(legacies.length === 63, `Expected 63 Legacy cards, got ${legacies.length}`);
      assert(legOpen.length === 14 && legFem.length === 49, `Expected 14 Open / 49 Female Legacy cards, got ${legOpen.length}/${legFem.length}`);
      const seasonOrEusaPlayerIds = new Set(
        cards.filter((c) => c.type === "season" || c.type === "eusa").map((c) => c.playerId)
      );
      for (const l of legacies) {
        assert(l.type === "legacy" && Array.isArray(l.seasons) && l.seasons.length >= 1, `Legacy ${l.id} must have seasons`);
        assert(!seasonOrEusaPlayerIds.has(l.playerId), `Legacy player ${l.playerId} should have 0 Season/EUSA cards`);
      }

      for (const c of cards) {
        assert(Array.isArray(c.seasons) && c.seasons.length >= 1, `Card ${c.id} missing seasons array`);
        if (c.type === "season" || c.type === "eusa" || c.type === "captain") {
          assert(c.seasons.length === 1 && c.seasons[0] === c.season, `Single-season card ${c.id} seasons mismatch`);
        }
      }

      const uniquePlayers = new Set(cards.map((c) => c.playerId));
      assert(uniquePlayers.size === cardsData.meta.eligiblePlayers, `Expected ${cardsData.meta.eligiblePlayers} unique players, got ${uniquePlayers.size}`);

      const sampleKeys = Object.keys(chemistryData.pairs).slice(0, 100);
      for (const k of sampleKeys) {
        const p = chemistryData.pairs[k];
        assert(p.bySeason && typeof p.bySeason === "object", `Pair ${k} missing bySeason`);
        const sumM = Object.values(p.bySeason).reduce((acc, s) => acc + (s.m || 0), 0);
        assert(sumM === p.m, `Pair ${k} bySeason sum ${sumM} != pair.m ${p.m}`);
      }

      return `${cards.length} cards (${uniquePlayers.size} players): 58 Veteran (34M/24F), 63 Legacy (14M/49F), 0 Career, bySeason verified`;
    })
  );

  // 2. Era-aware chemistry: Same-season thresholds (1/4/8), cross-era 0, and Veteran multi-era bridging
  results.push(
    runTestCase("Era-aware chemistry (same-season 1/4/8, cross-era 0, Veteran bridge)", () => {
      const benVet = cardsById.get("veteran|ben-barnish");
      const charlieVet = cardsById.get("veteran|charlie-shay");
      const ben22 = cardsById.get("season|22-23|1st|ben-barnish");
      const charlie22 = cardsById.get("season|22-23|1st|charlie-shay");
      const charlie25 = cardsById.get("season|25-26|1st|charlie-shay");
      assert(benVet && charlieVet && ben22 && charlie22 && charlie25, "Expected Charlie/Ben cards missing");

      // Self-playerId guard across different card editions
      const selfLink = evaluatePairLink(charlieVet, charlie25, "attack", chemistryData);
      assert(selfLink.tier === 0, `Same playerId across editions must stay Tier 0 (got T${selfLink.tier})`);

      // Cross-era isolation: Ben 22-23 + Charlie 25-26 have 0 overlapping seasons
      const crossEra = evaluatePairLink(ben22, charlie25, "attack", chemistryData);
      assert(crossEra.tier === 0 && crossEra.sharedMatches === 0, `Cross-era Season cards must be Tier 0 / 0m (got T${crossEra.tier}, ${crossEra.sharedMatches}m)`);

      // Same-season Tier 3 (9 matches in 22-23 >= 8)
      const sameT3 = evaluatePairLink(ben22, charlie22, "attack", chemistryData);
      assert(sameT3.tier === 3 && sameT3.sharedMatches === 9, `Same-season 9m must be Tier 3 (got T${sameT3.tier}, ${sameT3.sharedMatches}m)`);

      // Veteran bridging to a single-season card (Ben Veteran + Charlie 25-26 -> 8 matches in 25-26 -> Tier 3)
      const vetBridge = evaluatePairLink(benVet, charlie25, "attack", chemistryData);
      assert(vetBridge.tier === 3 && vetBridge.sharedMatches === 8, `Veteran bridging to 25-26 must use 8m in 25-26 -> Tier 3 (got T${vetBridge.tier}, ${vetBridge.sharedMatches}m)`);

      // Multi-season Veteran + Veteran (39 matches across 4 overlapping seasons -> Tier 3)
      const vetVet = evaluatePairLink(benVet, charlieVet, "attack", chemistryData);
      assert(vetVet.tier === 3 && vetVet.sharedMatches === 39 && vetVet.sharedSeasons === 4, `Veteran+Veteran expected 39m/4s Tier 3 (got T${vetVet.tier}, ${vetVet.sharedMatches}m/${vetVet.sharedSeasons}s)`);

      // Find real same-season Tier 1 (1..3 matches) and Tier 2 (4..7 matches) Season pairs
      const findSeasonPair = (minM, maxM) => {
        for (const a of cards) {
          if (a.type !== "season" || a.isCaptainCard) continue;
          for (const b of cards) {
            if (b.type !== "season" || b.isCaptainCard || b.playerId === a.playerId || b.season !== a.season) continue;
            const m = pairLookup(chemistryData, a.playerId, b.playerId)?.bySeason?.[a.season]?.m || 0;
            if (m >= minM && m <= maxM) return { a, b, m };
          }
        }
        return null;
      };

      const sT1 = findSeasonPair(1, 3);
      const sT2 = findSeasonPair(4, 7);
      assert(sT1 && sT2, "Expected real same-season Tier 1 (1-3m) and Tier 2 (4-7m) pairs");
      const linkT1 = evaluatePairLink(sT1.a, sT1.b, "attack", chemistryData);
      const linkT2 = evaluatePairLink(sT2.a, sT2.b, "attack", chemistryData);
      assert(linkT1.tier === 1 && linkT1.sharedMatches === sT1.m, `Same-season ${sT1.m}m must be Tier 1 (got T${linkT1.tier})`);
      assert(linkT2.tier === 2 && linkT2.sharedMatches === sT2.m, `Same-season ${sT2.m}m must be Tier 2 (got T${linkT2.tier})`);

      return `Cross-era=T0, Same-season ${sT1.m}m=T1 / ${sT2.m}m=T2 / 9m=T3, VetBridge=8m->T3, Vet+Vet=39m/4s->T3`;
    })
  );

  // 3. GK Perfect Link (5+ overlapping-season matches on Defence) & era-scoped GK baseline
  results.push(
    runTestCase("GK Perfect Link (5+ matches Defence) & era-scoped GK baseline", () => {
      const gkVet = cardsById.get("veteran|edward-handley");
      const gk23 = cardsById.get("season|23-24|1st|edward-handley");
      const aaron22 = cardsById.get("season|22-23|2nd|aaron-stevens"); // 8m in 22-23 with Handley
      assert(gkVet?.isGK && gk23?.isGK && aaron22, "Expected GK test cards missing");

      const gkPerfect = evaluatePairLink(aaron22, gkVet, "defence", chemistryData);
      assert(gkPerfect.tier === 3 && gkPerfect.roleBonus?.includes("gk_perfect"), `Expected GK Perfect Link Tier 3, got T${gkPerfect.tier} (${gkPerfect.roleBonus})`);

      // Cross-era GK isolation: 0 overlapping seasons -> Tier 0 even on Defence
      const crossEraOpen = cards.find(
        (c) => c.type === "season" && c.gender === "Open" && c.season === "25-26" && !c.isGK && !c.isCaptainCard
      );
      assert(crossEraOpen, "Expected 25-26 Open card missing");
      const crossEraGk = evaluatePairLink(crossEraOpen, gk23, "defence", chemistryData);
      assert(crossEraGk.tier === 0, `Cross-era GK card must give Tier 0 (got T${crossEraGk.tier})`);

      // Same-season 1-4m GK synergy & 0m GK Defence baseline
      const lowMatch23 = cards.find((c) => {
        if (c.type !== "season" || c.season !== "23-24" || c.gender !== "Open" || c.playerId === gk23.playerId || c.isCaptainCard) return false;
        const m = pairLookup(chemistryData, c.playerId, gk23.playerId)?.bySeason?.["23-24"]?.m || 0;
        return m >= 1 && m < 5;
      });
      const zeroMatch23 = cards.find((c) => {
        if (c.type !== "season" || c.season !== "23-24" || c.gender !== "Open" || c.playerId === gk23.playerId || c.isCaptainCard) return false;
        const m = pairLookup(chemistryData, c.playerId, gk23.playerId)?.bySeason?.["23-24"]?.m || 0;
        return m === 0;
      });
      assert(lowMatch23 && zeroMatch23, "Expected 23-24 1-4m and 0m GK test partners");

      const gkSynergy = evaluatePairLink(lowMatch23, gk23, "defence", chemistryData);
      assert(gkSynergy.tier >= 2 && gkSynergy.roleBonus?.includes("gk_synergy"), `Expected GK 1-4m synergy >= Tier 2, got T${gkSynergy.tier}`);

      const gkUnit = evaluatePairLink(zeroMatch23, gk23, "defence", chemistryData);
      assert(gkUnit.tier === 1 && gkUnit.roleBonus?.includes("gk_unit"), `Expected same-season 0m GK unit Tier 1, got T${gkUnit.tier}`);

      return `Perfect=T${gkPerfect.tier}, Synergy=T${gkSynergy.tier}, SameEraUnit=T${gkUnit.tier}, CrossEra=T${crossEraGk.tier}`;
    })
  );

  // 4. Talisman global Captain Aura (+1 tier across eras) vs same-season captain_squadmate
  results.push(
    runTestCase("Talisman global Aura (+1 tier) vs same-season captain_squadmate", () => {
      const cap = cardsById.get("captain|24-25|1st|ben-barnish");
      const charlie24 = cardsById.get("season|24-25|1st|charlie-shay"); // 10m with Ben in 24-25 1st -> squadmate
      const charlie22 = cardsById.get("season|22-23|1st|charlie-shay"); // played together in 22-23, NOT overlapping 24-25!
      assert(cap && charlie24 && charlie22, "Captain test cards missing");

      const crossEraAuraAtk = evaluatePairLink(charlie22, cap, "attack", chemistryData);
      const crossEraAuraDef = evaluatePairLink(charlie22, cap, "defence", chemistryData);
      assert(crossEraAuraAtk.tier === 1 && crossEraAuraDef.tier === 1, `Cross-era Talisman Aura must be Tier 1 (got ATK T${crossEraAuraAtk.tier}/DEF T${crossEraAuraDef.tier})`);
      assert(crossEraAuraAtk.roleBonus === "captain_aura", `Cross-era link must only have captain_aura, got ${crossEraAuraAtk.roleBonus}`);

      const sameSeasonSquad = evaluatePairLink(charlie24, cap, "attack", chemistryData);
      assert(sameSeasonSquad.tier === 3, `Same-season squadmate must be Tier 3 (got T${sameSeasonSquad.tier})`);
      assert(sameSeasonSquad.roleBonus?.includes("captain_squadmate"), `Expected captain_squadmate tag, got ${sameSeasonSquad.roleBonus}`);

      return `Cross-era ${charlie22.season}->T${crossEraAuraAtk.tier} (aura only); Same-season ${charlie24.season}->T${sameSeasonSquad.tier} (squadmate)`;
    })
  );

  // 5. Boost formula accuracy (higher, lower, signed +/-, % cap, zero stays zero)
  results.push(
    runTestCase("Chemistry boost math (higher/lower/signed/cap/zero)", () => {
      const zeroGpg = computeBattleScore(0, "gpg", statMeta, 0.15);
      assertClose(zeroGpg.battleScore, 0, "Zero goals must stay zero");

      const highGpg = computeBattleScore(2.0, "gpg", statMeta, 0.1, DEFAULT_CONFIG);
      assertClose(highGpg.battleScore, 2.2, "Higher stat +10%");

      const lowConc = computeBattleScore(10.0, "concededPerGame", statMeta, 0.15, DEFAULT_CONFIG);
      assertClose(lowConc.battleScore, 8.5, "Lower stat -15%");

      const posGd = computeBattleScore(4.0, "goalDiffPerGame", statMeta, 0.1, DEFAULT_CONFIG);
      assertClose(posGd.battleScore, 4.4, "Positive GD +10%");

      const negGd = computeBattleScore(-10.0, "goalDiffPerGame", statMeta, 0.1, DEFAULT_CONFIG);
      assertClose(negGd.battleScore, -9.0, "Negative GD +10% of |base| -> -9.0");

      const cappedWr = computeBattleScore(95.0, "winRate", statMeta, 0.15, DEFAULT_CONFIG);
      assertClose(cappedWr.battleScore, 100.0, "Win Rate capped at 100%");

      return "0->0, 2.0->2.2, 10.0(low)->8.5, -10.0(GD)->-9.0, 95%(WR)->100%";
    })
  );

  // 6. Hand depletion re-calculates live chemistry
  results.push(
    runTestCase("Hand depletion re-selects remaining chemistry", () => {
      const ben = cardsById.get("veteran|ben-barnish");
      const charlie = cardsById.get("veteran|charlie-shay");
      const unlinked = cards.find((c) => {
        if (c.gender !== "Female" || c.isGK || c.isCaptainCard) return false;
        return !pairLookup(chemistryData, c.playerId, ben.playerId);
      });
      assert(ben && charlie && unlinked, "Depletion test cards missing");

      const fullHand = [ben, charlie, unlinked];
      const before = getBestCardChemistry(ben, fullHand, "gpg", statMeta, chemistryData);
      assert(before.tier === 3 && before.partnerId === charlie.id, "Expected Tier 3 via Charlie");

      const depletedHand = [ben, unlinked];
      const after = getBestCardChemistry(ben, depletedHand, "gpg", statMeta, chemistryData);
      assert(after.tier === 0 && after.partnerId === null, `Expected Tier 0 after Charlie left, got T${after.tier}`);

      return `Full hand: T${before.tier} (${before.partnerName}) -> After play: T${after.tier}`;
    })
  );

  // 7. Hidden-stat sanitization (incl. seasons) & global Max 1 copy per playerId
  results.push(
    runTestCase("Sanitization (seasons preserved) & global Max 1 copy/playerId", () => {
      const sampleVet = cards.find((c) => c.tier === "Veteran") || cards[0];
      const hidden = sanitizeCard(sampleVet, { revealStats: false });
      assert(hidden.stats === null && hidden.statsHidden === true, "stats should be null");
      assert(hidden.apps === null && hidden.scorerApps === null && hidden.scorerCoverage === null, "apps should be stripped");
      assert(
        Array.isArray(hidden.seasons) && JSON.stringify(hidden.seasons) === JSON.stringify(sampleVet.seasons),
        "sanitizeCard must preserve seasons array"
      );

      // Blind Draft offer uniqueness & drafted deck uniqueness
      let draft = createBlindDraftState({ cards, pool: "Mixed", deckSize: 7, seed: 101 });
      while (!draft.complete) {
        const offerPlayers = draft.currentOffer.map((id) => cardsById.get(id).playerId);
        assert(new Set(offerPlayers).size === draft.currentOffer.length, "Blind Draft offer repeated a playerId");
        for (const pid of offerPlayers) {
          assert(!draft.pickedPlayerIds.includes(pid), `Offer included already-drafted player ${pid}`);
        }
        draft = pickDraftCandidate(draft, draft.currentOffer[0], cards);
      }
      assert(new Set(draft.pickedPlayerIds).size === 7, "Blind Draft deck must contain 7 unique playerIds");

      // Explicit pickDraftCandidate rejection if a second edition of an already-drafted playerId is passed
      const dupEdition = cards.find((c) => c.playerId === draft.pickedPlayerIds[0] && c.id !== draft.pickedIds[0]);
      assert(dupEdition, "Expected multi-card player for duplicate-pick guard test");
      let threwOnDup = false;
      try {
        pickDraftCandidate({ ...draft, complete: false, currentOffer: [dupEdition.id] }, dupEdition.id, cards);
      } catch (_err) {
        threwOnDup = true;
      }
      assert(threwOnDup, "pickDraftCandidate must reject duplicate playerId");

      return `Sanitized seasons=[${hidden.seasons.join(",")}], 7/7 unique Blind Draft players, dup pick blocked`;
    })
  );

  // 8. Snake schedules (Bo5 & Bo7) & cross-bucket anti-dud (gpgVsTop3 excluded)
  results.push(
    runTestCase("Snake schedules (Bo5/Bo7) & cross-bucket anti-dud", () => {
      assert(
        JSON.stringify(SNAKE_SCHEDULES[5]) === JSON.stringify(["A", "B", "B", "A", "auto"]),
        "Bo5 Snake mismatch"
      );
      assert(
        JSON.stringify(SNAKE_SCHEDULES[7]) === JSON.stringify(["A", "B", "B", "A", "B", "A", "auto"]),
        "Bo7 Snake mismatch"
      );

      const dA = autoDraftDeck({ cards, pool: "Open", deckSize: 5, seed: 11 });
      const dB = autoDraftDeck({
        cards,
        pool: "Open",
        deckSize: 5,
        excludePlayerIds: dA.playerIds,
        seed: 22,
      });
      const handA = dA.deckIds.map((id) => cardsById.get(id));
      const handB = dB.deckIds.map((id) => cardsById.get(id));

      const top3Eval = evaluateCategoryMatchup("gpgVsTop3", handA, handB, statMeta, chemistryData);
      assert(!top3Eval.eligible, "gpgVsTop3 (all null) must fail anti-dud check");

      for (let s = 1; s <= 15; s += 1) {
        const drawn = drawCrossBucketOptions(handA, handB, statMeta, chemistryData, [], null, s);
        assert(drawn.options.length === 2, "Must offer 2 categories");
        assert(!drawn.options.includes("gpgVsTop3"), "gpgVsTop3 must never be offered");
        const b0 = statMeta[drawn.options[0]].bucket;
        const b1 = statMeta[drawn.options[1]].bucket;
        assert(b0 !== b1, `Expected cross-bucket options, got ${b0}/${b1}`);
      }

      return "Bo5/Bo7 schedules exact; 15 draws 100% cross-bucket & anti-dud clean";
    })
  );

  // 9. Tiebreaker deck-return + 2-draw anti-stall guarantee
  results.push(
    runTestCase("Tiebreaker deck-return & 2-draw guaranteed winner", () => {
      const synthCards = [
        ...cards,
        {
          id: "test|twin-a1",
          playerId: "test-twin-a1",
          name: "Twin A1",
          gender: "Open",
          type: "season",
          tier: "Season",
          season: "24-25",
          seasons: ["24-25"],
          team: "1st",
          isGK: false,
          isHybridGK: false,
          position: "",
          isCaptainCard: false,
          apps: 10,
          scorerApps: 10,
          scorerCoverage: 1,
          stats: {
            gpg: 2.0, bestGameGoals: 5, bestSeasonGpg: 2.0, scoringStreak: 3, gpgVsWelsh: 1.0, gpgVsTop3: null,
            winRate: 50, awayWinRate: 50, concededPerGame: 10, cleanestGame: 4, goalDiffPerGame: 1,
            biggestWinMargin: 10, appearances: 10, appsPerSeason: 5, cupApps: 2, teammatesCount: 20,
          },
        },
        {
          id: "test|twin-b1",
          playerId: "test-twin-b1",
          name: "Twin B1",
          gender: "Open",
          type: "season",
          tier: "Season",
          season: "24-25",
          seasons: ["24-25"],
          team: "1st",
          isGK: false,
          isHybridGK: false,
          position: "",
          isCaptainCard: false,
          apps: 10,
          scorerApps: 10,
          scorerCoverage: 1,
          stats: {
            gpg: 2.0, bestGameGoals: 5, bestSeasonGpg: 2.0, scoringStreak: 3, gpgVsWelsh: 1.0, gpgVsTop3: null,
            winRate: 50, awayWinRate: 50, concededPerGame: 10, cleanestGame: 4, goalDiffPerGame: 1,
            biggestWinMargin: 10, appearances: 10, appsPerSeason: 5, cupApps: 2, teammatesCount: 20,
          },
        },
      ];
      const synthData = { statMeta, cards: synthCards };
      const pickUnique = (gender, count) => {
        const picked = [];
        const seen = new Set();
        for (const c of cards) {
          if (c.gender !== gender || c.isGK || c.isCaptainCard || seen.has(c.playerId)) continue;
          picked.push(c.id);
          seen.add(c.playerId);
          if (picked.length === count) break;
        }
        return picked;
      };
      const fillersA = pickUnique("Female", 4);
      const fillersB = pickUnique("Open", 4);

      let state = createMatch({
        mode: "blind_draft",
        deckSize: 5,
        pool: "Mixed",
        deckA: ["test|twin-a1", ...fillersA],
        deckB: ["test|twin-b1", ...fillersB],
        cardsData: synthData,
        chemistry: chemistryData,
        seed: 77,
      });

      const cat1 = state.currentRound.categoryOptions[0];
      state = chooseCategory(state, "A", cat1);
      state = playCard(state, "A", "test|twin-a1", synthData, chemistryData);
      state = playCard(state, "B", "test|twin-b1", synthData, chemistryData);

      assert(state.totalTies === 1 && state.consecutiveDraws === 1, "Expected 1 consecutive draw");
      assert(state.handA.length === 5 && state.handB.length === 5, "Tied cards must return to hands");
      assert(state.currentRound.isAutoDraw && state.currentRound.isTiebreaker, "Tie must auto-draw next category");
      assert(state.currentRound.category !== cat1, "Tiebreaker must draw a different category");

      const cat2 = state.currentRound.category;
      synthCards[synthCards.length - 1].stats[cat2] = synthCards[synthCards.length - 2].stats[cat2];
      state = playCard(state, "A", "test|twin-a1", synthData, chemistryData);
      state = playCard(state, "B", "test|twin-b1", synthData, chemistryData);

      assert(state.consecutiveDraws === 2, `Expected consecutiveDraws === 2, got ${state.consecutiveDraws}`);
      assert(state.currentRound.guaranteedWinnerMode === true, "2nd draw must trigger guaranteedWinnerMode");

      const cat3 = state.currentRound.category;
      const aWinsCard = state.handA.find((id) => id !== "test|twin-a1") || state.handA[0];
      const bCard = state.handB.find((id) => id !== "test|twin-b1") || state.handB[0];
      state = playCard(state, "A", aWinsCard, synthData, chemistryData);
      state = playCard(state, "B", bCard, synthData, chemistryData);

      assert(state.consecutiveDraws === 0, "Decisive win resets consecutiveDraws");
      assert(state.history[2].winner === "A" || state.history[2].winner === "B", `Attempt 3 must have definite winner on ${cat3}`);
      assert(state.handA.length === 4 && state.handB.length === 4, "Hands shrink after decisive round");

      return `Tie1 (${cat1}) & Tie2 (${cat2}) returned cards -> Attempt 3 (${cat3}) resolved ${state.history[2].winner}`;
    })
  );

  // 10. Club Squad validation rules (incl. Veteran + Season same-playerId rejection)
  results.push(
    runTestCase("Club Squad validation (min 20, pool, max 1 playerId)", () => {
      const smallOwned = cards.slice(0, 15).map((c) => c.id);
      const smallCheck = validateClubSquadDeck({
        deckCardIds: smallOwned.slice(0, 5),
        ownedCardIds: smallOwned,
        cardsById,
        pool: "Mixed",
        deckSize: 5,
      });
      assert(!smallCheck.ok, "15-card collection must fail >= 20 requirement");

      const openCards = cards.filter((c) => c.gender === "Open");
      const ownedOpen = [];
      const uniqueFive = [];
      const seenP = new Set();
      for (const c of openCards) {
        if (ownedOpen.length < 40) ownedOpen.push(c.id);
        if (!seenP.has(c.playerId) && uniqueFive.length < 5) {
          uniqueFive.push(c.id);
          seenP.add(c.playerId);
        }
      }

      const validCheck = validateClubSquadDeck({
        deckCardIds: uniqueFive,
        ownedCardIds: ownedOpen,
        cardsById,
        pool: "Open",
        deckSize: 5,
      });
      assert(validCheck.ok, `Valid 5-card Club Squad failed: ${validCheck.errors.join("; ")}`);

      const dupPlayerCard = cards.find(
        (c) => c.playerId === cardsById.get(uniqueFive[0]).playerId && c.id !== uniqueFive[0]
      );
      assert(dupPlayerCard, "Expected player with multiple editions (e.g. Season + Veteran)");
      const dupCheck = validateClubSquadDeck({
        deckCardIds: [uniqueFive[0], dupPlayerCard.id, ...uniqueFive.slice(2)],
        ownedCardIds: [...ownedOpen, dupPlayerCard.id],
        cardsById,
        pool: "Mixed",
        deckSize: 5,
      });
      assert(!dupCheck.ok, "Duplicate playerId in same deck must fail");

      const femCard = cards.find((c) => c.gender === "Female");
      const crossPoolCheck = validateClubSquadDeck({
        deckCardIds: [femCard.id, ...uniqueFive.slice(1)],
        ownedCardIds: [...ownedOpen, femCard.id],
        cardsById,
        pool: "Open",
        deckSize: 5,
      });
      assert(!crossPoolCheck.ok, "Female card in Open Club Squad must fail");

      return "Rejected <20 owned, duplicate playerId (Season+Veteran), cross-pool; accepted valid 5-card squad";
    })
  );

  // 11. 50-match AI-vs-AI stress simulation (Bo5/Bo7, Open/Female/Mixed, Blind Draft & Club Squad)
  results.push(
    runTestCase("50-match AI-vs-AI stress simulation", () => {
      const pools = ["Mixed", "Open", "Female"];
      const sizes = [5, 7];
      const modes = ["blind_draft", "club_squad"];
      let aWins = 0;
      let bWins = 0;
      let totalTies = 0;
      let totalRounds = 0;
      let maxAttemptsInMatch = 0;

      for (let i = 0; i < 50; i += 1) {
        const pool = pools[i % pools.length];
        const deckSize = sizes[i % sizes.length];
        const mode = modes[i % modes.length];
        const seedA = 1000 + i * 17;
        const seedB = 5000 + i * 29;

        const dA = autoDraftDeck({ cards, pool, deckSize, seed: seedA });
        const dB = autoDraftDeck({
          cards,
          pool,
          deckSize,
          excludePlayerIds: [],
          seed: seedB,
        });
        assert(new Set(dA.playerIds).size === deckSize, `Match ${i} deckA repeated playerId`);
        assert(new Set(dB.playerIds).size === deckSize, `Match ${i} deckB repeated playerId`);

        let match = createMatch({
          mode,
          deckSize,
          pool,
          deckA: dA.deckIds,
          deckB: dB.deckIds,
          cardsData,
          chemistry: chemistryData,
          seed: 9000 + i * 31,
        });

        const viewA = getPublicMatchView(match, "A", cardsData, chemistryData);
        assert(viewA.ownHand[0].stats === null && viewA.opponentHand === null, "View must hide hidden info");

        let guard = 0;
        while (match.phase !== "finished") {
          guard += 1;
          assert(guard <= 60, `Match ${i} exceeded 60 steps without finishing`);

          if (match.phase === "choose_category") {
            const picker = match.currentRound.picker;
            match = stepAiTurn(match, picker, cardsData, chemistryData, "club_knowledge");
          } else if (match.phase === "select_cards") {
            if (match.currentRound.picks.A === null) {
              match = stepAiTurn(match, "A", cardsData, chemistryData, "club_knowledge");
            }
            if (match.phase === "select_cards" && match.currentRound.picks.B === null) {
              match = stepAiTurn(match, "B", cardsData, chemistryData, "random");
            }
          }
        }

        assert(match.winner === "A" || match.winner === "B", `Match ${i} ended without winner: ${match.winner}`);
        if (match.winner === "A") aWins += 1;
        else bWins += 1;
        totalTies += match.totalTies;
        totalRounds += match.history.length;
        if (match.history.length > maxAttemptsInMatch) {
          maxAttemptsInMatch = match.history.length;
        }

        if (mode === "blind_draft") {
          const spinPool = getDeckSpinCandidates(match, "A", cardsData);
          assert(spinPool.length === deckSize, "Blind Draft must expose Deck Spin candidates");
          const spun = spinDeckReward(match, "A", cardsData, i + 1);
          assert(dA.deckIds.includes(spun.rewardCard.id), "Deck Spin must return card from drafted deck");
        }
      }

      return `50/50 finished cleanly · AI(ClubKnowledge) ${aWins}W vs AI(Random) ${bWins}W · avg ties=${(totalTies / 50).toFixed(2)} · avg attempts=${(totalRounds / 50).toFixed(2)} · max attempts=${maxAttemptsInMatch}`;
    })
  );

  // 12. WhatsApp 1-visit async turn
  results.push(
    runTestCase("WhatsApp 1-visit async turn (chooseCategoryAndPlayCard)", () => {
      const dA = autoDraftDeck({ cards, pool: "Mixed", deckSize: 5, seed: 301 });
      const dB = autoDraftDeck({ cards, pool: "Mixed", deckSize: 5, seed: 302 });
      let m = createMatch({
        mode: "blind_draft",
        deckSize: 5,
        pool: "Mixed",
        deckA: dA.deckIds,
        deckB: dB.deckIds,
        cardsData,
        chemistry: chemistryData,
        seed: 303,
      });
      const opt = m.currentRound.categoryOptions[0];
      m = chooseCategoryAndPlayCard(m, "A", opt, dA.deckIds[0], cardsData, chemistryData);
      assert(m.phase === "select_cards", "After A picks category & card, phase is select_cards");
      assert(m.currentRound.picks.A === dA.deckIds[0] && m.currentRound.picks.B === null, "A locked, waiting for B");
      const viewB = getPublicMatchView(m, "B", cardsData, chemistryData);
      assert(viewB.currentRound.picks.A === "LOCKED", "Opponent pick must stay hidden as LOCKED");
      return `Category=${opt}, A=LOCKED for B until B plays`;
    })
  );

  // 13. Starting 7 chemistry scoring (0/1/2/3, Veteran bridge, GK Perfect Link, caps)
  results.push(
    runTestCase("Starting 7 chemistry scoring & Veteran bridge", () => {
      const synthChem = {
        pairs: {
          "p_cb|p_gk": { bySeason: { "23-24": { m: 4, g: 0, aScored: 1, bScored: 0 } } }, // GK + CB outfielder scored -> Perfect (3)
          "p_cb|p_ld": { bySeason: { "23-24": { m: 2, g: 1, aScored: 1, bScored: 1 } } }, // Both scored -> Perfect (3)
          "p_ld|p_lw": { bySeason: { "23-24": { m: 3, g: 0, aScored: 1, bScored: 0 } } }, // Shared match, only 1 scored -> Green (2)
        },
      };
      const slots = {
        gk: { id: "c_gk", playerId: "p_gk", name: "GK", isGK: true, season: "23-24", seasons: ["23-24"] },
        cb: { id: "c_cb", playerId: "p_cb", name: "CB", isGK: false, season: "23-24", seasons: ["23-24"] },
        lw: { id: "c_lw", playerId: "p_lw", name: "LW", isGK: false, season: "Career", seasons: ["21-22", "23-24"] }, // Veteran bridge
        rw: { id: "c_rw", playerId: "p_rw", name: "RW", isGK: false, season: "23-24", seasons: ["23-24"] }, // Orange (1) with GK
        ld: { id: "c_ld", playerId: "p_ld", name: "LD", isGK: false, season: "23-24", seasons: ["23-24"] },
        rd: { id: "c_rd", playerId: "p_rd", name: "RD", isGK: false, season: "20-21", seasons: ["20-21"] }, // Dead (0) with 23-24
        pit: { id: "c_pit", playerId: "p_pit", name: "Pit", isGK: false, season: "23-24", seasons: ["23-24"] },
      };
      const res = evaluateStarting7(slots, synthChem);
      assert(res.valid, "Valid Starting 7 should pass validation");
      assert(res.edges["cb|gk"].pts === 3, `GK+CB should be Perfect (3), got ${res.edges["cb|gk"].pts}`);
      assert(res.edges["cb|ld"].pts === 3, `CB+LD should be Perfect (3), got ${res.edges["cb|ld"].pts}`);
      assert(res.edges["ld|lw"].pts === 2, `LD+LW (Veteran) should be Green (2), got ${res.edges["ld|lw"].pts}`);
      assert(res.edges["gk|rw"].pts === 1, `GK+RW should be Orange (1), got ${res.edges["gk|rw"].pts}`);
      assert(res.edges["ld|rd"].pts === 0, `LD+RD different era should be Dead (0), got ${res.edges["ld|rd"].pts}`);
      assert(res.slotScores.gk.chem === 3, `GK chem capped at 3, got ${res.slotScores.gk.chem}`);
      assert(res.slotScores.cb.chem === 3, `CB chem capped at 3 (raw 6), got ${res.slotScores.cb.chem}`);
      return `Total=${res.totalChemistry}/24, GK=${res.slotScores.gk.chem}/3, CB=${res.slotScores.cb.chem}/3`;
    })
  );

  // 14. Starting 7 GK out-of-position & duplicate playerId
  results.push(
    runTestCase("Starting 7 GK out-of-position & duplicate playerId", () => {
      const dupSlots = {
        gk: { id: "c1", playerId: "p1", name: "Outfield", isGK: false, season: "23-24", seasons: ["23-24"] },
        cb: { id: "c2", playerId: "p1", name: "Outfield Dup", isGK: false, season: "23-24", seasons: ["23-24"] },
        lw: null,
        rw: null,
        ld: null,
        rd: null,
        pit: null,
      };
      const dupRes = evaluateStarting7(dupSlots, { pairs: {} });
      assert(dupRes.gkOutOfPosition === true, "Outfielder in GK must set gkOutOfPosition");
      assert(dupRes.slotScores.gk.chem === 0, "Outfielder in GK must have 0 chem");
      assert(dupRes.duplicatePlayerIds.includes("p1"), "Duplicate playerId must be flagged");
      assert(dupRes.valid === false, "Lineup with duplicate playerId must be invalid");

      const oopOnlySlots = {
        gk: { id: "c1", playerId: "p1", name: "Outfield", isGK: false, season: "23-24", seasons: ["23-24"] },
        cb: { id: "c2", playerId: "p2", name: "CB", isGK: false, season: "23-24", seasons: ["23-24"] },
        lw: null,
        rw: null,
        ld: null,
        rd: null,
        pit: null,
      };
      const oopRes = evaluateStarting7(oopOnlySlots, { pairs: {} });
      assert(oopRes.gkOutOfPosition === true, "OOP GK must be flagged");
      assert(oopRes.slotScores.gk.chem === 0, "OOP GK must have 0 chem");
      assert(oopRes.valid === true, "Outfielder in GK without duplicates is allowed (with penalty)");
      return "OOP GK=0 chem (allowed), duplicate playerId invalid";
    })
  );

  // 15. Starting 7 chemistry-scaled squad stats & OOP GK penalty
  results.push(
    runTestCase("Starting 7 chemistry-scaled squad stats", () => {
      const synthChem = {
        pairs: {
          "p_cb|p_ld": { bySeason: { "23-24": { m: 2, g: 1, aScored: 1, bScored: 1 } } }, // Perfect (3)
          "p_ld|p_pit": { bySeason: { "23-24": { m: 1, g: 0, aScored: 0, bScored: 0 } } }, // Green (2) -> LD has 3+2=5 capped at 4 (100%), Pit has 2/4 (50%)
        },
      };
      const slots = {
        gk: { id: "c_gk", playerId: "p_gk", name: "OutfieldInGK", isGK: false, season: "23-24", seasons: ["23-24"], stats: { gpg: 4.0, winRate: 80, concededPerGame: 10 } },
        cb: { id: "c_cb", playerId: "p_cb", name: "CB", isGK: false, season: "23-24", seasons: ["23-24"], stats: { gpg: 2.0, winRate: 60, concededPerGame: 8 } },
        ld: { id: "c_ld", playerId: "p_ld", name: "LD", isGK: false, season: "23-24", seasons: ["23-24"], stats: { gpg: 3.0, winRate: 80, concededPerGame: 8 } },
        pit: { id: "c_pit", playerId: "p_pit", name: "Pit", isGK: false, season: "23-24", seasons: ["23-24"], stats: { gpg: 5.0, winRate: 100, concededPerGame: 10 } },
        lw: null,
        rw: null,
        rd: null,
      };
      const evalRes = evaluateStarting7(slots, synthChem);
      assert(evalRes.slotScores.gk.chem === 0, "OOP GK has 0/3 chem");
      assert(evalRes.slotScores.cb.chem === 3, `CB has 3/3 chem, got ${evalRes.slotScores.cb.chem}`);
      assert(evalRes.slotScores.ld.chem === 4, `LD has 4/4 chem, got ${evalRes.slotScores.ld.chem}`);
      assert(evalRes.slotScores.pit.chem === 2, `Pit has 2/4 chem, got ${evalRes.slotScores.pit.chem}`);

      const squadStats = computeStarting7SquadStats(slots, evalRes);
      // GK (0/3): gpg 0, wr 0, conc 20
      // CB (3/3): gpg 2, wr 60, conc 8
      // LD (4/4): gpg 3, wr 80, conc 8
      // Pit (2/4=0.5): gpg 2.5, wr 50, conc 15
      assertClose(squadStats.scaled.goalsPerGame, 7.5, "Scaled GPG");
      assert(squadStats.scaled.goalsPerGameRounded === 8, `Rounded GPG should be 8, got ${squadStats.scaled.goalsPerGameRounded}`);
      assertClose(squadStats.scaled.winRate, 47.5, "Scaled Win Rate");
      assertClose(squadStats.scaled.concededPerGame, 12.75, "Scaled Conceded/game");
      return `Scaled GPG=${squadStats.scaled.goalsPerGame} (raw ${squadStats.raw.goalsPerGame}), WR=${squadStats.scaled.winRate}%, Conc=${squadStats.scaled.concededPerGame}`;
    })
  );

  // 16. Club Squad 10-card Comp Deck & random 5/7 draw
  results.push(
    runTestCase("Club Squad 10-card Comp Deck & 5/7 draw", () => {
      const owned = [];
      const uniqueTen = [];
      const seenP = new Set();
      for (const c of cards) {
        if (owned.length < 25) owned.push(c.id);
        if (!seenP.has(c.playerId) && uniqueTen.length < 10) {
          uniqueTen.push(c.id);
          seenP.add(c.playerId);
        }
      }
      assert(uniqueTen.length === 10, "Need 10 unique players");

      const tooSmall = validateClubSquadCompDeck({
        compDeckCardIds: uniqueTen.slice(0, 5),
        ownedCardIds: owned,
        cardsById,
        pool: "Mixed",
      });
      assert(!tooSmall.ok, "5-card Comp Deck must fail (requires 10)");

      const validTen = validateClubSquadCompDeck({
        compDeckCardIds: uniqueTen,
        ownedCardIds: owned,
        cardsById,
        pool: "Mixed",
      });
      assert(validTen.ok, `10-card Comp Deck failed: ${validTen.errors.join("; ")}`);

      const draw5 = drawFromClubSquadCompDeck({ compDeckCardIds: uniqueTen, deckSize: 5, seed: 42 });
      const draw5Repeat = drawFromClubSquadCompDeck({ compDeckCardIds: uniqueTen, deckSize: 5, seed: 42 });
      const draw7 = drawFromClubSquadCompDeck({ compDeckCardIds: uniqueTen, deckSize: 7, seed: 42 });
      assert(draw5.deckIds.length === 5 && new Set(draw5.deckIds).size === 5, "Draw 5 must be 5 unique cards");
      assert(draw7.deckIds.length === 7 && new Set(draw7.deckIds).size === 7, "Draw 7 must be 7 unique cards");
      assert(draw5.deckIds.every((id) => uniqueTen.includes(id)), "Drawn 5 must come from Comp Deck");
      assert(JSON.stringify(draw5.deckIds) === JSON.stringify(draw5Repeat.deckIds), "Same seed must draw deterministically");

      return "Validated 10-card Comp Deck; deterministic 5- and 7-card draws verified";
    })
  );

  const passed = results.filter((r) => r.pass).length;
  return {
    passed,
    failed: results.length - passed,
    total: results.length,
    results,
  };
}

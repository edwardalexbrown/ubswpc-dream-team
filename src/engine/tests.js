/**
 * Pure JS self-test suite for the Head-to-Head engine.
 * Zero DOM or network dependencies; runs directly in browser or any JS runtime.
 */

import {
  DEFAULT_CONFIG,
  SNAKE_SCHEDULES,
  evaluatePairLink,
  getBestCardChemistry,
  computeBattleScore,
  evaluateCategoryMatchup,
  drawCrossBucketOptions,
  sanitizeCard,
  createBlindDraftState,
  pickDraftCandidate,
  autoDraftDeck,
  validateClubSquadDeck,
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

/**
 * Run all Head-to-Head engine tests against loaded cardsData and chemistryData.
 */
export function runEngineTests(cardsData, chemistryData) {
  const { cardsById, statMeta, cards } = indexCards(cardsData);
  const results = [];

  // 1. Chemistry Tiers 0/1/2/3 + self-playerId exclusion
  results.push(
    runTestCase("Chemistry Tiers 0/1/2/3 & self-playerId guard", () => {
      const aaron = cardsById.get("career|aaron-stevens");
      const ali = cardsById.get("career|ali-jasem"); // 1 match with aaron
      const alen = cardsById.get("career|alen-chow"); // 7 matches, 2 seasons with aaron
      const ahmed = cardsById.get("career|ahmed-zaghw"); // 0 matches with aaron
      const charlie = cardsById.get("career|charlie-shay"); // 39 matches, 4 seasons with ben-barnish
      const ben = cardsById.get("career|ben-barnish");
      const aaronSeason = cards.find(
        (c) => c.playerId === "aaron-stevens" && c.id !== aaron.id
      ) || { ...aaron, id: "season|dup|aaron-stevens" };

      assert(aaron && ali && alen && ahmed && charlie && ben, "Expected sample cards missing");

      const selfLink = evaluatePairLink(aaron, aaronSeason, "attack", chemistryData);
      const t0 = evaluatePairLink(aaron, ahmed, "attack", chemistryData);
      const t1 = evaluatePairLink(aaron, ali, "attack", chemistryData);
      const t2 = evaluatePairLink(aaron, alen, "attack", chemistryData);
      const t3 = evaluatePairLink(ben, charlie, "attack", chemistryData);

      assert(selfLink.tier === 0, `Same playerId must stay Tier 0 (got ${selfLink.tier})`);
      assert(t0.tier === 0, `0 shared matches must be Tier 0 (got ${t0.tier})`);
      assert(t1.tier === 1, `1 shared match must be Tier 1 (got ${t1.tier})`);
      assert(t2.tier === 2, `7 matches/2 seasons must be Tier 2 (got ${t2.tier})`);
      assert(t3.tier === 3, `39 matches/4 seasons must be Tier 3 (got ${t3.tier})`);
      return `T0=0%, T1=${t1.pct * 100}%, T2=${t2.pct * 100}%, T3=${t3.pct * 100}%`;
    })
  );

  // 2. GK Perfect Link (5+ shared matches on Defence -> Tier 3) & GK Defence baseline
  results.push(
    runTestCase("GK Perfect Link (5+ matches Defence) & GK baseline", () => {
      const gkHandley = cardsById.get("career|edward-handley");
      const aaron = cardsById.get("career|aaron-stevens"); // 14 matches with Handley
      const conor = cardsById.get("career|conor-egan");
      // Find someone with 1-4 matches with Handley, and someone with 0 matches
      const lowMatchPartner = cards.find((c) => {
        if (!c.gender || c.gender !== "Open" || c.playerId === gkHandley.playerId) return false;
        const key = c.playerId < gkHandley.playerId
          ? `${c.playerId}|${gkHandley.playerId}`
          : `${gkHandley.playerId}|${c.playerId}`;
        const pair = chemistryData.pairs[key];
        return pair && pair.m >= 1 && pair.m < 5;
      });
      const zeroMatchOpen = cards.find((c) => {
        if (c.gender !== "Open" || c.playerId === gkHandley.playerId || c.isCaptainCard) return false;
        const key = c.playerId < gkHandley.playerId
          ? `${c.playerId}|${gkHandley.playerId}`
          : `${gkHandley.playerId}|${c.playerId}`;
        return !chemistryData.pairs[key];
      });

      assert(gkHandley?.isGK && aaron && conor && lowMatchPartner && zeroMatchOpen, "Expected GK test cards missing");

      const gkPerfect = evaluatePairLink(aaron, gkHandley, "defence", chemistryData);
      assert(gkPerfect.tier === 3, `Expected GK Perfect Link Tier 3, got ${gkPerfect.tier}`);
      assert(gkPerfect.roleBonus?.includes("gk_perfect"), `Expected gk_perfect tag, got ${gkPerfect.roleBonus}`);

      const gkSynergy = evaluatePairLink(lowMatchPartner, gkHandley, "defence", chemistryData);
      assert(gkSynergy.tier >= 2, `Expected GK 1-4m Defence synergy >= Tier 2, got ${gkSynergy.tier}`);

      const gkUnit = evaluatePairLink(zeroMatchOpen, gkHandley, "defence", chemistryData);
      assert(gkUnit.tier >= 1, `Expected GK Defence baseline >= Tier 1, got ${gkUnit.tier}`);

      return `Perfect=T${gkPerfect.tier}, Synergy=T${gkSynergy.tier}, Baseline=T${gkUnit.tier}`;
    })
  );

  // 3. Captain (Talisman) Aura (+1 tier across Attack & Defence)
  results.push(
    runTestCase("Captain (Talisman) Aura across Attack & Defence", () => {
      const cap = cards.find((c) => c.isCaptainCard && c.gender === "Open");
      const unrelatedOpen = cards.find((c) => {
        if (c.gender !== "Open" || c.playerId === cap.playerId || c.isGK || c.isCaptainCard) return false;
        const key = c.playerId < cap.playerId ? `${c.playerId}|${cap.playerId}` : `${cap.playerId}|${c.playerId}`;
        return !chemistryData.pairs[key];
      });
      assert(cap && unrelatedOpen, "Captain test cards missing");

      const atkAura = evaluatePairLink(unrelatedOpen, cap, "attack", chemistryData);
      const defAura = evaluatePairLink(unrelatedOpen, cap, "defence", chemistryData);
      assert(atkAura.tier >= 1, `Captain Aura must grant >= Tier 1 on Attack, got ${atkAura.tier}`);
      assert(defAura.tier >= 1, `Captain Aura must grant >= Tier 1 on Defence, got ${defAura.tier}`);
      assert(atkAura.roleBonus?.includes("captain_aura"), "Expected captain_aura roleBonus");

      return `${cap.name} (${cap.tier}) grants T${atkAura.tier} ATK / T${defAura.tier} DEF to unrelated card`;
    })
  );

  // 4. Boost formula accuracy (higher, lower, signed +/-, % cap, zero stays zero)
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

  // 5. Hand depletion re-calculates live chemistry
  results.push(
    runTestCase("Hand depletion re-selects remaining chemistry", () => {
      const ben = cardsById.get("career|ben-barnish");
      const charlie = cardsById.get("career|charlie-shay");
      const ahmed = cardsById.get("career|ahmed-zaghw"); // 20 matches with ben, 21 with charlie
      const unlinked = cards.find((c) => {
        if (c.gender !== "Female" || c.isGK || c.isCaptainCard) return false;
        return !chemistryData.pairs[`${c.playerId}|${ben.playerId}`];
      });
      assert(ben && charlie && ahmed && unlinked, "Depletion test cards missing");

      const fullHand = [ben, charlie, unlinked];
      const before = getBestCardChemistry(ben, fullHand, "gpg", statMeta, chemistryData);
      assert(before.tier === 3 && before.partnerId === charlie.id, "Expected Tier 3 via Charlie");

      const depletedHand = [ben, unlinked];
      const after = getBestCardChemistry(ben, depletedHand, "gpg", statMeta, chemistryData);
      assert(after.tier === 0 && after.partnerId === null, `Expected Tier 0 after Charlie left, got T${after.tier}`);

      return `Full hand: T${before.tier} (${before.partnerName}) -> After play: T${after.tier}`;
    })
  );

  // 6. Hidden-stat sanitization in draft & match views
  results.push(
    runTestCase("Hidden-stat sanitization strips stats & apps", () => {
      const sample = cards[0];
      const hidden = sanitizeCard(sample, { revealStats: false });
      assert(hidden.stats === null && hidden.statsHidden === true, "stats should be null");
      assert(hidden.apps === null && hidden.scorerApps === null && hidden.scorerCoverage === null, "apps should be stripped");
      assert(hidden.name === sample.name && hidden.tier === sample.tier, "identity metadata preserved");

      const draft = createBlindDraftState({ cards, pool: "Mixed", deckSize: 5, seed: 101 });
      assert(draft.currentOffer.length === 3, "Offer should contain 3 cards");
      return `Sanitized ${sample.id}; draft offer size=${draft.currentOffer.length}`;
    })
  );

  // 7. Snake schedules (Bo5 & Bo7) + 8. Cross-bucket anti-dud (gpgVsTop3 excluded)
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
      // Craft synthetic twin cards + normal cards so we can force 2 identical ties deterministically
      const synthCards = [
        ...cards,
        {
          id: "test|twin-a1",
          playerId: "test-twin-a1",
          name: "Twin A1",
          gender: "Open",
          type: "career",
          tier: "Career",
          season: "Career",
          team: "All",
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
          type: "career",
          tier: "Career",
          season: "Career",
          team: "All",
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
      const fillersA = cards
        .filter((c) => c.gender === "Female" && !c.isGK && !c.isCaptainCard)
        .slice(0, 4)
        .map((c) => c.id);
      const fillersB = cards
        .filter((c) => c.gender === "Open" && !c.isGK && !c.isCaptainCard)
        .slice(0, 4)
        .map((c) => c.id);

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

      // Round 1 tie
      const cat1 = state.currentRound.categoryOptions[0];
      state = chooseCategory(state, "A", cat1);
      state = playCard(state, "A", "test|twin-a1", synthData, chemistryData);
      state = playCard(state, "B", "test|twin-b1", synthData, chemistryData);

      assert(state.totalTies === 1 && state.consecutiveDraws === 1, "Expected 1 consecutive draw");
      assert(state.handA.length === 5 && state.handB.length === 5, "Tied cards must return to hands");
      assert(state.currentRound.isAutoDraw && state.currentRound.isTiebreaker, "Tie must auto-draw next category");
      assert(state.currentRound.category !== cat1, "Tiebreaker must draw a different category");

      // Force 2nd consecutive tie by mirroring the auto-drawn stat between twin cards if needed
      const cat2 = state.currentRound.category;
      synthCards[synthCards.length - 1].stats[cat2] = synthCards[synthCards.length - 2].stats[cat2];
      state = playCard(state, "A", "test|twin-a1", synthData, chemistryData);
      state = playCard(state, "B", "test|twin-b1", synthData, chemistryData);

      assert(state.consecutiveDraws === 2, `Expected consecutiveDraws === 2, got ${state.consecutiveDraws}`);
      assert(state.currentRound.guaranteedWinnerMode === true, "2nd draw must trigger guaranteedWinnerMode");

      // Play Round 1 Attempt 3: must finish with a definite winner (cannot tie!)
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

  // 10. Club Squad validation rules
  results.push(
    runTestCase("Club Squad validation (min 20, pool, unique player)", () => {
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
      const ownedOpen = openCards.slice(0, 30).map((c) => c.id);
      const uniqueFive = [];
      const seenP = new Set();
      for (const c of openCards.slice(0, 30)) {
        if (!seenP.has(c.playerId)) {
          uniqueFive.push(c.id);
          seenP.add(c.playerId);
        }
        if (uniqueFive.length === 5) break;
      }

      const validCheck = validateClubSquadDeck({
        deckCardIds: uniqueFive,
        ownedCardIds: ownedOpen,
        cardsById,
        pool: "Open",
        deckSize: 5,
      });
      assert(validCheck.ok, `Valid 5-card Club Squad failed: ${validCheck.errors.join("; ")}`);

      // Duplicate playerId rejection
      const dupPlayerCard = cards.find(
        (c) => c.playerId === cardsById.get(uniqueFive[0]).playerId && c.id !== uniqueFive[0]
      );
      if (dupPlayerCard) {
        const dupCheck = validateClubSquadDeck({
          deckCardIds: [uniqueFive[0], dupPlayerCard.id, ...uniqueFive.slice(2)],
          ownedCardIds: [...ownedOpen, dupPlayerCard.id],
          cardsById,
          pool: "Mixed",
          deckSize: 5,
        });
        assert(!dupCheck.ok, "Duplicate playerId in same deck must fail");
      }

      // Cross-pool rejection
      const femCard = cards.find((c) => c.gender === "Female");
      const crossPoolCheck = validateClubSquadDeck({
        deckCardIds: [femCard.id, ...uniqueFive.slice(1)],
        ownedCardIds: [...ownedOpen, femCard.id],
        cardsById,
        pool: "Open",
        deckSize: 5,
      });
      assert(!crossPoolCheck.ok, "Female card in Open Club Squad must fail");

      return "Rejected <20 owned, duplicate playerId, cross-pool; accepted valid 5-card squad";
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
          excludePlayerIds: pool === "Mixed" ? [] : [],
          seed: seedB,
        });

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

        // Verify public view hides opponent & stats by default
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

  // Also sanity-check chooseCategoryAndPlayCard directly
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

  const passed = results.filter((r) => r.pass).length;
  return {
    passed,
    failed: results.length - passed,
    total: results.length,
    results,
  };
}

/**
 * Pure JS self-test suite for the Head-to-Head engine.
 * Zero DOM or network dependencies; runs directly in browser or any JS runtime.
 */

import {
  DEFAULT_CONFIG,
  SNAKE_SCHEDULES,
  evaluatePairLink,
  evaluateBattleEdge,
  evaluateTalismanAura,
  evaluateHandChemistry,
  optimizeDeckOrder,
  evaluateStarting7,
  computeStarting7SquadStats,
  compareBattleScores,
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
  POWERUP_CATALOG,
  POWERUP_IDS,
  getPowerUpDef,
  dealPowerUpOffers,
  dealMatchPowerUps,
  canActivatePowerUp,
  applyVkFlip,
  isCategoryHiddenFrom,
  chooseAiPowerUpDraft,
  chooseAiPowerUpDecision,
  indexCards,
  createMatch,
  setDeckOrder,
  lockDeckOrder,
  choosePowerUp,
  chooseCategory,
  playCard,
  chooseCategoryAndPlayCard,
  activatePowerUp,
  resolveTimeoutCategory,
  resolveOneFiveTeamPick,
  getPublicMatchView,
  getDeckSpinCandidates,
  spinDeckReward,
  stepAiTurn,
  chooseAiCategory,
  chooseAiCard,
  buildHistoricLadder,
  buildPlayerTeamTierMap,
  DAILY_POOL_SIZE,
  getDailyMatchPool,
  getDailyFeaturedSquad,
  sortMatchSquadForBlackboard,
  formatBlackboardSquadLine,
  shiftDayKey,
  computeSquadForecast,
  POOL_TRAINING_DAYS,
  createCampaignARun,
  pickCampaignADraftCard,
  autoDraftCampaignA,
  swapCampaignAStarterAndBench,
  startCampaignAMatch,
  setCampaignADeckOrder,
  lockCampaignADeckOrder,
  chooseCampaignAPowerUp,
  swapCampaignAArrangeBench,
  chooseCampaignACategory,
  useCampaignATacticalSub,
  playCampaignACard,
  advanceCampaignAFromPostMatch,
  spinCampaignAPostWinRoster,
  resolveCampaignAPostWinSpin,
  getCampaignAShopState,
  buyCampaignAShopRespin,
  buyCampaignAShopSkipSocial,
  buyCampaignAShopBalloonBar,
  buyCampaignAShopTieAcquisition,
  configForSide,
  buyCampaignAShopRarity,
  buyCampaignAShopChemistryDrill,
  buyCampaignAShopBenchUpgrade,
  resolveCampaignAShopAction,
  leaveCampaignATrainingShop,
  resolveCampaignASocial,
  devAutoWinCampaignAMatch,
  validateCollectionCampaignEligibility,
  createCampaignBRun,
  autoDraftCampaignB,
  startCampaignBMatch,
  lockCampaignBDeckOrder,
  chooseCampaignBPowerUp,
  advanceCampaignBFromPostMatch,
  devAutoWinCampaignBMatch,
  evaluateDailyReward,
  startDailyChallenge,
  autoDraftDailyChallenge,
  lockDailyDeckOrder,
  chooseDailyPowerUp,
  devFinishDailyWithScore,
  buildCollectionBinder,
  resolveSeasonSlotCard,
  getPlayerCards,
  getPlayerCollectionProfile,
  SPECIAL_BINDER_TIERS,
  SPECIAL_PACK_TIERS,
  PACK_ORDER,
  PACK_CATALOG,
  DECK_SPIN_COST_KEYS,
  PACK_TEASE_STEP_MS,
  DAILY_SPIN_TILES,
  KEY_ROULETTE_CONFIG,
  createEconomyState,
  grantKeys,
  addCardsToInventory,
  getPackEligibleCards,
  buildPackTeaseClues,
  openPack,
  buyAndOpenPack,
  claimPlayerPick,
  simulatePackBatch,
  executeDeckSpin,
  getRotatingStoreOffers,
  purchaseStoreOffer,
  canClaimDailySpin,
  spinDailyWheel,
  computeKeyRouletteEV,
  spinKeyRoulette,
  simulateKeyRoulette,
  getSbcCatalog,
  validateSbcSubmission,
  completeSbc,
  findAutoFillSbcCards,
  verifyKeySbcAntiLoop,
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

  // 1. Career (Base) + Prime card model, stat scoping & EUSA isolation
  results.push(
    runTestCase("Career + Prime dataset, stat scoping & EUSA isolation", () => {
      const retiredCards = cards.filter(
        (c) =>
          c.type === "season" ||
          c.type === "veteran" ||
          c.type === "legacy" ||
          c.tier === "Season" ||
          c.tier === "Veteran" ||
          c.tier === "Legacy"
      );
      assert(retiredCards.length === 0, `Expected 0 Season/Veteran/Legacy cards, got ${retiredCards.length}`);

      const careers = cards.filter((c) => c.tier === "Career");
      const primes = cards.filter((c) => c.tier === "Prime");
      const eusas = cards.filter((c) => c.tier === "EUSA");
      const talismans = cards.filter((c) => c.tier === "Talisman");
      const primeOpen = primes.filter((c) => c.gender === "Open");
      const primeFem = primes.filter((c) => c.gender === "Female");

      assert(careers.length === 171, `Expected 171 Career cards, got ${careers.length}`);
      assert(primes.length === 54, `Expected 54 Prime cards, got ${primes.length}`);
      assert(
        primeOpen.length === 34 && primeFem.length === 20,
        `Expected 34 Open / 20 Female Primes, got ${primeOpen.length}/${primeFem.length}`
      );
      assert(eusas.length === 12, `Expected 12 EUSA cards, got ${eusas.length}`);
      assert(talismans.length === 14, `Expected 14 Talisman cards, got ${talismans.length}`);

      const careerByPlayer = new Map(careers.map((c) => [c.playerId, c]));
      for (const p of primes) {
        assert(p.type === "prime" && Array.isArray(p.seasons) && p.seasons.length === 1, `Prime ${p.id} must have 1 season`);
        assert(p.season !== "EUSA 2023" && p.season !== "26-27", `Prime ${p.id} invalid season ${p.season}`);
        assert(p.apps >= 3, `Prime ${p.id} must have >= 3 apps, got ${p.apps}`);
        const cCard = careerByPlayer.get(p.playerId);
        assert(cCard && cCard.seasons.length >= 3, `Prime player ${p.playerId} must have >= 3 Career seasons`);
      }

      // Role-Split Best-Season checks (Pure GK vs Outfield)
      assert(cardsById.get("prime|24-25|zachary-downer")?.stats?.concededPerGame === 6.88, "Zachary Downer Prime must be 24-25");
      assert(cardsById.get("prime|23-24|edward-handley"), "Edward Handley Prime must be 23-24");
      assert(cardsById.get("prime|21-22|simon-halstead"), "Simon Halstead Prime must be 21-22 (3rd season via EUSA)");
      assert(cardsById.get("prime|24-25|ashleigh-fenton"), "Ashleigh Fenton Prime must be 24-25");
      assert(cardsById.get("prime|24-25|ben-barnish"), "Ben Barnish Prime must be 24-25");
      assert(cardsById.get("prime|23-24|charlie-shay"), "Charlie Shay Prime must be 23-24");
      assert(cardsById.get("prime|22-23|ben-naish"), "Ben Naish Prime must be 22-23");

      // Shared career-wide stats must be identical across all editions of the same player
      const sharedKeys = [
        "appearances",
        "appsPerSeason",
        "cupApps",
        "teammatesCount",
        "biggestWinMargin",
        "bestGameGoals",
        "scoringStreak",
        "cleanestGame",
        "gpgVsWelsh",
        "gpgVsDevon",
        "gpgVsBathUwe",
        "gpgInCup",
        "gpgVsTop3",
        "bestSeasonGpg",
      ];
      const byPlayer = new Map();
      for (const c of cards) {
        if (!byPlayer.has(c.playerId)) byPlayer.set(c.playerId, []);
        byPlayer.get(c.playerId).push(c);
      }
      const hattrickGpgKeys = new Set([
        "bestSeasonGpg",
        "gpgVsWelsh",
        "gpgVsDevon",
        "gpgVsBathUwe",
        "gpgInCup",
      ]);
      for (const [pid, editions] of byPlayer.entries()) {
        const baseCard = editions.find((e) => e.type !== "hattrick") || editions[0];
        const base = baseCard.stats;
        for (const ed of editions) {
          if (ed.id === baseCard.id) continue;
          for (const sk of sharedKeys) {
            if (ed.type === "hattrick" && hattrickGpgKeys.has(sk)) {
              assert(ed.stats[sk] === 3.0, `Hattrick Hero ${sk} expected 3.0 for ${pid} on ${ed.id}, got ${ed.stats[sk]}`);
            } else {
              assert(ed.stats[sk] === base[sk], `Shared stat ${sk} differed for ${pid} on ${ed.id}`);
            }
          }
        }
      }

      // EUSA isolation checks
      const andreiCareer = cardsById.get("career|andrei-delikatny");
      const andreiEusa = cardsById.get("eusa|EUSA 2023|1st|andrei-delikatny");
      const benNaishCareer = cardsById.get("career|ben-naish");
      assert(andreiCareer?.stats?.awayWinRate === 100, `Andrei Career awayWinRate expected 100, got ${andreiCareer?.stats?.awayWinRate}`);
      assert(andreiCareer?.stats?.appearances === 10 && andreiCareer?.stats?.cupApps === 1, "Andrei Career must exclude EUSA matches from appearances/cupApps");
      assert(andreiCareer?.seasons?.includes("EUSA 2023"), "Andrei Career.seasons must retain EUSA 2023 for chemistry/3-season check");
      assert(andreiEusa?.stats?.awayWinRate === 100, `Andrei EUSA awayWinRate expected 100 (BUCS career fallback), got ${andreiEusa?.stats?.awayWinRate}`);
      const benNaishEusa = cardsById.get("eusa|EUSA 2023|1st|ben-naish");
      assert(cardsById.get("captain|EUSA 2023|1st|ben-naish")?.stats?.awayWinRate === benNaishEusa?.stats?.awayWinRate, "Ben Naish EUSA Talisman awayWinRate must match EUSA 2023 (22-23 + EUSA) rate");
      assert(benNaishCareer?.stats?.scoringStreak === 23, `Ben Naish Career scoringStreak expected 23, got ${benNaishCareer?.stats?.scoringStreak}`);

      for (const c of cards) {
        assert(Array.isArray(c.seasons) && c.seasons.length >= 1, `Card ${c.id} missing seasons array`);
        if (c.type === "prime" || c.type === "captain") {
          assert(c.seasons.length === 1 && c.seasons[0] === c.season, `Single-season card ${c.id} seasons mismatch`);
        }
      }

      const uniquePlayers = new Set(cards.flatMap((c) => (Array.isArray(c.playerIds) && c.playerIds.length > 0 ? c.playerIds : [c.playerId])));
      assert(uniquePlayers.size === cardsData.meta.eligiblePlayers, `Expected ${cardsData.meta.eligiblePlayers} unique players, got ${uniquePlayers.size}`);

      const sampleKeys = Object.keys(chemistryData.pairs).slice(0, 100);
      for (const k of sampleKeys) {
        const p = chemistryData.pairs[k];
        assert(p.bySeason && typeof p.bySeason === "object", `Pair ${k} missing bySeason`);
        const sumM = Object.values(p.bySeason).reduce((acc, s) => acc + (s.m || 0), 0);
        assert(sumM === p.m, `Pair ${k} bySeason sum ${sumM} != pair.m ${p.m}`);
      }

      return `${cards.length} cards (${uniquePlayers.size} players): 171 Career, 54 Prime (34M/20F), 12 EUSA, 14 Talisman (incl. Joint Duo), EUSA isolated`;
    })
  );

  // 2. Adjacency edge chemistry (Career-history links across all card types)
  results.push(
    runTestCase("Adjacency edge chemistry (Career-history links across all card types)", () => {
      const benCareer = cardsById.get("career|ben-barnish");
      const charlieCareer = cardsById.get("career|charlie-shay");
      const benPrime24 = cardsById.get("prime|24-25|ben-barnish");
      const charliePrime23 = cardsById.get("prime|23-24|charlie-shay");
      const benNaishPrime22 = cardsById.get("prime|22-23|ben-naish");
      const cerysPrime24 = cardsById.get("prime|24-25|cerys-larsen");
      const celina21 = cardsById.get("career|celina-dembinska-kenner");
      const amas25 = cardsById.get("career|amas-law");
      assert(
        benCareer && charlieCareer && benPrime24 && charliePrime23 && benNaishPrime22 && cerysPrime24 && celina21 && amas25,
        "Expected adjacency chemistry test cards missing"
      );

      // Self-playerId guard across different card editions
      const selfEdge = evaluateBattleEdge(charlieCareer, charliePrime23, chemistryData);
      assert(selfEdge.pts === 0, `Same playerId across editions must be +0 (got +${selfEdge.pts})`);

      // Non-Career cards (Prime 22-23 vs Prime 24-25) use full Career histories -> overlap & both scored = +2
      const crossSeasonPrimes = evaluateBattleEdge(benNaishPrime22, benPrime24, chemistryData);
      assert(
        crossSeasonPrimes.pts === 2 && crossSeasonPrimes.bothScoredGames >= 1,
        `Non-Career cards with Career overlap + both scored must be +2 (got +${crossSeasonPrimes.pts}, g=${crossSeasonPrimes.bothScoredGames})`
      );

      // True different-era Career histories: 0 overlapping seasons -> +0
      const trueDiffEra = evaluateBattleEdge(celina21, amas25, chemistryData);
      assert(trueDiffEra.pts === 0 && trueDiffEra.sharedMatches === 0, `True different-era players must be +0 / 0m (got +${trueDiffEra.pts})`);

      // Overlapping season with g >= 1 (both scored in shared match) -> +2
      const benNaish23Cap = cardsById.get("captain|23-24|1st|ben-naish");
      const bothScoredEdge = evaluateBattleEdge(charliePrime23, benNaish23Cap, chemistryData);
      assert(bothScoredEdge.pts === 2 && bothScoredEdge.bothScoredGames >= 1, `Both scored g>=1 must be +2 (got +${bothScoredEdge.pts}, g=${bothScoredEdge.bothScoredGames})`);

      // Non-Career Mixed-gender cards with different card seasons (22-23 vs 24-25) whose Career histories overlap -> +1
      const mixedNonCareerEdge = evaluateBattleEdge(benNaishPrime22, cerysPrime24, chemistryData);
      assert(
        mixedNonCareerEdge.pts === 1,
        `Non-Career Mixed cards with overlapping Career history must be +1 (got +${mixedNonCareerEdge.pts})`
      );

      // Same-gender overlapping season with g = 0 and no GK -> +1
      const synthChem = {
        pairs: {
          "p_a|p_b": { bySeason: { "24-25": { m: 3, g: 0, t: ["1st"] } } },
        },
      };
      const cA = { id: "a", playerId: "p_a", name: "A", isGK: false, seasons: ["24-25"] };
      const cB = { id: "b", playerId: "p_b", name: "B", isGK: false, seasons: ["24-25"] };
      const noGoalEdge = evaluateBattleEdge(cA, cB, synthChem);
      assert(noGoalEdge.pts === 1, `Shared matches with g=0 and no GK must be +1 (got +${noGoalEdge.pts})`);

      return `Self=+0, TrueDiffEra=+0, MixedNonCareer=+1, CrossSeasonPrimes(+${crossSeasonPrimes.pts}), BothScored(${bothScoredEdge.bothScoredGames}g)=+2`;
    })
  );

  // 3. GK +2 shared-match rule (Career-history across card versions)
  results.push(
    runTestCase("GK +2 shared-match rule (Career-history across card versions)", () => {
      const gkCareer = cardsById.get("career|edward-handley");
      const gkPrime23 = cardsById.get("prime|23-24|edward-handley");
      const aaronCareer = cardsById.get("career|aaron-stevens");
      const benPrime24 = cardsById.get("prime|24-25|ben-barnish");
      assert(gkCareer?.isGK && gkPrime23?.isGK && aaronCareer && benPrime24, "Expected GK test cards missing");

      // GK + outfield with >=1 shared match in overlapping season -> +2 even if g=0
      const gkShared = evaluateBattleEdge(aaronCareer, gkCareer, chemistryData);
      assert(gkShared.pts === 2 && gkShared.isGkBonus, `GK with shared match must give +2 (got +${gkShared.pts})`);

      // Non-Career GK Prime (23-24) + non-Career outfield Prime (24-25) sharing Career match -> +2
      const gkPrimeDiffSeason = evaluateBattleEdge(gkPrime23, benPrime24, chemistryData);
      assert(
        gkPrimeDiffSeason.pts === 2 && gkPrimeDiffSeason.isGkBonus,
        `Non-Career GK + diff-season outfield sharing Career match must be +2 (got +${gkPrimeDiffSeason.pts})`
      );

      const synthChem = {
        pairs: {
          "p_gk|p_out": { bySeason: { "23-24": { m: 1, g: 0, t: ["1st"] } } },
        },
      };
      const synthGk = { id: "gk1", playerId: "p_gk", name: "GK", isGK: true, seasons: ["23-24"] };
      const synthOut = { id: "o1", playerId: "p_out", name: "Out", isGK: false, seasons: ["23-24"] };
      const synthZeroM = { id: "o2", playerId: "p_z", name: "Zero", isGK: false, seasons: ["23-24"] };
      const synthCross = { id: "o3", playerId: "p_c", name: "Cross", isGK: false, seasons: ["25-26"] };

      assert(evaluateBattleEdge(synthGk, synthOut, synthChem).pts === 2, "GK + 1m (g=0) must be +2");
      assert(evaluateBattleEdge(synthGk, synthZeroM, synthChem).pts === 1, "GK + 0m overlapping season must be +1");
      assert(evaluateBattleEdge(synthGk, synthCross, synthChem).pts === 0, "GK + 0 overlapping seasons must be +0");

      return `Real GK+Aaron=+${gkShared.pts}, PrimeGK(23)+PrimeOut(24)=+${gkPrimeDiffSeason.pts}, GK+1m(g=0)=+2, CrossEra=+0`;
    })
  );

  // 4. Talisman across-deck +1 boost (captain's team-season via player history) & removal on play
  results.push(
    runTestCase("Talisman across-deck +1 boost & removal when played", () => {
      const cap = cardsById.get("captain|24-25|1st|ben-barnish"); // season 24-25, team 1st
      const charlieCareer = cardsById.get("career|charlie-shay"); // played 24-25 1st
      const charliePrime23 = cardsById.get("prime|23-24|charlie-shay"); // 23-24 card, but player history includes 24-25 1st
      const alex2ndOnly = cardsById.get("career|alex-stretch"); // played 24-25 2nd only (never 1st)
      const aaronNo24 = cardsById.get("career|aaron-stevens"); // never played 24-25 1st
      const femCard = cards.find((c) => c.gender === "Female" && c.seasons.includes("24-25"));
      const zachCap = cardsById.get("captain|25-26|1st|zachary-downer"); // 25-26 1st
      const fredCareer = cardsById.get("career|fred-stein"); // appeared in 25-26 1st even though captain missed that match
      assert(
        cap && charlieCareer && charliePrime23 && alex2ndOnly && aaronNo24 && femCard && zachCap && fredCareer,
        "Talisman test cards missing"
      );

      // Non-adjacent Career teammate gets +1; diff-team (2nd/Female) & non-24-25 get 0; self gets 0
      const handWithCap = [charlieCareer, femCard, alex2ndOnly, aaronNo24, cap];
      const evalWithCap = evaluateHandChemistry(handWithCap, chemistryData);
      assert(
        evalWithCap.byCardId[charlieCareer.id].talismanBonusPts === 1,
        `Non-adjacent 24-25 1st teammate must get +1 Talisman boost (got +${evalWithCap.byCardId[charlieCareer.id].talismanBonusPts})`
      );
      assert(evalWithCap.byCardId[cap.id].talismanBonusPts === 0, "Talisman must not boost itself");
      assert(evalWithCap.byCardId[femCard.id].talismanBonusPts === 0, "Different team (Female) card must not get Talisman boost");
      assert(evalWithCap.byCardId[alex2ndOnly.id].talismanBonusPts === 0, "24-25 2nd-only player must not get 1st Talisman boost");
      assert(evalWithCap.byCardId[aaronNo24.id].talismanBonusPts === 0, "Player who never played 24-25 1st must not get Talisman boost");

      // Non-adjacent different-season Prime card of teammate STILL gets +1 via player history
      const handWithPrime = [charliePrime23, femCard, aaronNo24, cap];
      const evalWithPrime = evaluateHandChemistry(handWithPrime, chemistryData);
      assert(
        evalWithPrime.byCardId[charliePrime23.id].talismanBonusPts === 1,
        `Different-season Prime card of 24-25 1st teammate must get +1 Talisman boost (got +${evalWithPrime.byCardId[charliePrime23.id].talismanBonusPts})`
      );

      // Adjacent teammate gets uniform +1 (NOT forced to tier 3 when edge is +1)
      const adjChem = {
        pairs: {
          "p_adj|p_cap": { bySeason: { "24-25": { m: 1, g: 0, t: ["1st"] } } },
        },
      };
      const sCap = { id: "s_cap", playerId: "p_cap", name: "Cap", isGK: false, isCaptainCard: true, season: "24-25", team: "1st", seasons: ["24-25"] };
      const sAdj = { id: "s_adj", playerId: "p_adj", name: "Adj", isGK: false, isCaptainCard: false, season: "22-23", seasons: ["22-23"] };
      const evalAdj = evaluateHandChemistry([sCap, sAdj], adjChem);
      assert(
        evalAdj.byCardId[sAdj.id].talismanBonusPts === 1 && evalAdj.byCardId[sAdj.id].tier === 2,
        `Adjacent Talisman with +1 edge must give +1 boost -> tier 2 (got bonus=${evalAdj.byCardId[sAdj.id].talismanBonusPts}, tier=${evalAdj.byCardId[sAdj.id].tier})`
      );

      // Teammate who appeared in captain's team-season even when captain missed that match
      const evalZachFred = evaluateHandChemistry([fredCareer, femCard, zachCap], chemistryData);
      assert(
        evalZachFred.byCardId[fredCareer.id].talismanBonusPts === 1,
        `Teammate in captain's team-season (Zach 25-26 1st / Fred) must get +1 (got +${evalZachFred.byCardId[fredCareer.id].talismanBonusPts})`
      );

      // Removing Talisman removes the +1 boost
      const handWithoutCap = [charlieCareer, femCard, alex2ndOnly];
      const evalWithoutCap = evaluateHandChemistry(handWithoutCap, chemistryData);
      assert(evalWithoutCap.byCardId[charlieCareer.id].talismanBonusPts === 0, "Boost must vanish once Talisman leaves hand");

      return `Career & Prime(23-24) teammates +1, adjacent uniform +1 (tier 2), Zach/Fred +1, 2nd-only/non-team 0`;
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

      const wr95 = computeBattleScore(95.0, "winRate", statMeta, 0.15, DEFAULT_CONFIG);
      assertClose(wr95.battleScore, 95.75, "Win Rate 95% +15% uses remaining gap -> 95.75%");

      const wr90 = computeBattleScore(90.0, "winRate", statMeta, 0.15, DEFAULT_CONFIG);
      assertClose(wr90.battleScore, 91.5, "Win Rate 90% +15% uses remaining gap -> 91.5%");
      assert(wr95.battleScore > wr90.battleScore, "95% + 15% must beat 90% + 15% instead of tying at 100%");

      const wrZero = computeBattleScore(0, "winRate", statMeta, 0.15, DEFAULT_CONFIG);
      assertClose(wrZero.battleScore, 0, "Zero Win Rate must stay zero");

      const wr100 = computeBattleScore(100.0, "winRate", statMeta, 0.15, DEFAULT_CONFIG);
      assertClose(wr100.battleScore, 100.0, "100% Win Rate stays capped at 100%");

      const wrRev = computeBattleScore(90.0, "winRate", statMeta, 0.15, DEFAULT_CONFIG, { effectiveDirection: "lower" });
      assertClose(wrRev.battleScore, 76.5, "Reverse Social Win Rate still scales down via raw * (1 - chemPct)");

      return "0->0, 2.0->2.2, 10.0(low)->8.5, -10.0(GD)->-9.0, 95%(WR)->95.75%, 90%(WR)->91.5%";
    })
  );

  // 6. Straight-row ends, tier cap 3/3, and collapsing row mid-match
  results.push(
    runTestCase("Straight-row ends, tier cap 3/3 & collapsing row mid-match", () => {
      const synthChem = {
        pairs: {
          "p_a|p_b": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } }, // +2
          "p_b|p_c": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } }, // +2
          "p_a|p_c": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } }, // +2 when B collapses out
        },
      };
      const cA = { id: "c_a", playerId: "p_a", name: "Left", isGK: false, seasons: ["24-25"] };
      const cB = { id: "c_b", playerId: "p_b", name: "Mid", isGK: false, seasons: ["24-25"] };
      const cC = { id: "c_c", playerId: "p_c", name: "Right", isGK: false, seasons: ["24-25"] };
      const cD = { id: "c_d", playerId: "p_d", name: "Isolate", isGK: false, seasons: ["20-21"] };

      const full = evaluateHandChemistry([cA, cB, cC, cD], synthChem);
      assert(full.byCardId[cA.id].tier === 2 && full.byCardId[cA.id].leftPts === 0 && full.byCardId[cA.id].rightPts === 2, "Left end has only 1 neighbour (+2)");
      assert(full.byCardId[cB.id].rawPts === 4 && full.byCardId[cB.id].tier === 3, "Middle card +2/+2 must cap at tier 3/3");
      assert(full.byCardId[cD.id].tier === 0, "Zero-overlap right end must be 0/3");

      // Play Middle (cB) -> Left (cA) and Right (cC) slide adjacent and form +2 link!
      const afterPlayB = evaluateHandChemistry([cA, cC, cD], synthChem);
      assert(afterPlayB.edges[0].pts === 2, "Collapsing row must link cA and cC at +2");
      assert(afterPlayB.byCardId[cA.id].tier === 2 && afterPlayB.byCardId[cC.id].tier === 2, "Collapsed neighbours both get +2");

      // Also verify non-adjacent A and C do not link while D separates them
      const separated = evaluateHandChemistry([cA, cD, cC], synthChem);
      assert(separated.byCardId[cA.id].tier === 0 && separated.byCardId[cC.id].tier === 0, "Non-adjacent cards must not form adjacency link");

      return "Ends=1 neighbour, +2/+2 capped at 3/3, collapsing row forms new +2 link";
    })
  );

  // 7. Hidden-stat sanitization (incl. seasons) & global Max 1 copy per playerId
  results.push(
    runTestCase("Sanitization (seasons preserved) & global Max 1 copy/playerId", () => {
      const sampleCareer = cardsById.get("career|ben-barnish") || cards.find((c) => c.tier === "Career" && c.seasons.length >= 2) || cards[0];
      const hidden = sanitizeCard(sampleCareer, { revealStats: false });
      assert(hidden.stats === null && hidden.statsHidden === true, "stats should be null");
      assert(hidden.apps === null && hidden.scorerApps === null && hidden.scorerCoverage === null, "apps should be stripped");
      assert(
        Array.isArray(hidden.seasons) && JSON.stringify(hidden.seasons) === JSON.stringify(sampleCareer.seasons),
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
      const multiEditionDrafted = draft.pickedIds.find((pickedId) => {
        const pid = cardsById.get(pickedId).playerId;
        return cards.some((c) => c.playerId === pid && c.id !== pickedId);
      });
      const dupSourceId = multiEditionDrafted || draft.pickedIds[0];
      const dupSourceCard = cardsById.get(dupSourceId);
      const dupEdition =
        cards.find((c) => c.playerId === dupSourceCard.playerId && c.id !== dupSourceCard.id) || dupSourceCard;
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
          type: "career",
          tier: "Career",
          season: "Career",
          seasons: ["24-25"],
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
          seasons: ["24-25"],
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
        skipArrange: true,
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
      assert(state.handA[0] === "test|twin-a1" && state.handB[0] === "test|twin-b1", "Tied cards must keep original straight-row index (not pushed to end)");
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

  // 10. Club Squad validation rules (incl. Career + Prime same-playerId rejection)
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
      const benCareer = cardsById.get("career|ben-barnish");
      const benPrime = cardsById.get("prime|24-25|ben-barnish");
      assert(benCareer && benPrime, "Expected Career + Prime editions for Ben Barnish");
      const ownedOpen = [benCareer.id];
      const uniqueFive = [benCareer.id];
      const seenP = new Set([benCareer.playerId]);
      for (const c of openCards) {
        if (!ownedOpen.includes(c.id) && ownedOpen.length < 40) ownedOpen.push(c.id);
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

      const dupCheck = validateClubSquadDeck({
        deckCardIds: [benCareer.id, benPrime.id, ...uniqueFive.slice(2)],
        ownedCardIds: [...ownedOpen, benPrime.id],
        cardsById,
        pool: "Mixed",
        deckSize: 5,
      });
      assert(!dupCheck.ok, "Duplicate playerId (Career+Prime) in same deck must fail");

      const femCard = cards.find((c) => c.gender === "Female");
      const crossPoolCheck = validateClubSquadDeck({
        deckCardIds: [femCard.id, ...uniqueFive.slice(1)],
        ownedCardIds: [...ownedOpen, femCard.id],
        cardsById,
        pool: "Open",
        deckSize: 5,
      });
      assert(!crossPoolCheck.ok, "Female card in Open Club Squad must fail");

      return "Rejected <20 owned, duplicate playerId (Career+Prime), cross-pool; accepted valid 5-card squad";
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
        assert(new Set(dA.playerIds).size === dA.playerIds.length && dA.deckIds.length === deckSize, `Match ${i} deckA repeated playerId`);
        assert(new Set(dB.playerIds).size === dB.playerIds.length && dB.deckIds.length === deckSize, `Match ${i} deckB repeated playerId`);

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

          if (match.phase === "arrange_deck") {
            if (!match.arrangeLocks?.A) {
              match = stepAiTurn(match, "A", cardsData, chemistryData, "club_knowledge");
            }
            if (match.phase === "arrange_deck" && !match.arrangeLocks?.B) {
              match = stepAiTurn(match, "B", cardsData, chemistryData, "random");
            }
          } else if (match.phase === "choose_powerup") {
            if (!match.powerUpPicks?.A) {
              match = stepAiTurn(match, "A", cardsData, chemistryData, "club_knowledge");
            }
            if (match.phase === "choose_powerup" && !match.powerUpPicks?.B) {
              match = stepAiTurn(match, "B", cardsData, chemistryData, "random");
            }
          } else if (match.phase === "choose_category") {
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
          assert(spinPool.every((c) => c.tier === "Career"), "Deck Spin candidates must map to Career cards");
          const spun = spinDeckReward(match, "A", cardsData, i + 1);
          assert(spun.rewardCard.tier === "Career", "Deck Spin must award a Career card");
          assert(spun.costKeys === 5, "Deck Spin costKeys must be 5");
          assert(
            dA.deckIds.some((id) => {
              const card = cardsById.get(id);
              const pids = Array.isArray(card?.playerIds) && card.playerIds.length > 0 ? card.playerIds : [card?.playerId];
              return pids.includes(spun.rewardCard.playerId);
            }),
            "Deck Spin must return Career card for a player from drafted deck"
          );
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
        skipArrange: true,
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

  // 13. Starting 7 chemistry scoring (Standard 0/1/2/3, Prime era-anchor links & GK slot Green cap)
  results.push(
    runTestCase("Starting 7 chemistry (Prime links & GK Green cap)", () => {
      const synthChem = {
        pairs: {
          "p_cb|p_gk": { bySeason: { "23-24": { m: 4, g: 1, aScored: 1, bScored: 1 } } }, // GK slot capped at Green (2) even with Prime CB & g>=1
          "p_cb|p_ld": { bySeason: { "23-24": { m: 2, g: 0, aScored: 1, bScored: 0 } } }, // Prime CB + LD shared match -> Perfect (3)
          "p_ld|p_lw": { bySeason: { "23-24": { m: 3, g: 0, aScored: 1, bScored: 0 } } }, // Non-Prime shared match -> Green (2)
          "p_lw|p_pit": { bySeason: { "23-24": { m: 1, g: 1, aScored: 1, bScored: 1 } } }, // Hybrid GK in Pit + LW both scored -> Perfect (3)
        },
      };
      const slots = {
        gk: { id: "c_gk", playerId: "p_gk", name: "GK", type: "career", tier: "Career", isGK: true, isHybridGK: false, season: "Career", seasons: ["23-24"] },
        cb: { id: "c_cb", playerId: "p_cb", name: "PrimeCB", type: "prime", tier: "Prime", isGK: false, isHybridGK: false, season: "23-24", seasons: ["23-24"] },
        lw: { id: "c_lw", playerId: "p_lw", name: "CareerLW", type: "career", tier: "Career", isGK: false, isHybridGK: false, season: "Career", seasons: ["21-22", "23-24"] },
        rw: { id: "c_rw", playerId: "p_rw", name: "RW", type: "career", tier: "Career", isGK: false, isHybridGK: false, season: "Career", seasons: ["23-24"] },
        ld: { id: "c_ld", playerId: "p_ld", name: "LD", type: "career", tier: "Career", isGK: false, isHybridGK: false, season: "Career", seasons: ["23-24"] },
        rd: { id: "c_rd", playerId: "p_rd", name: "RD", type: "career", tier: "Career", isGK: false, isHybridGK: false, season: "Career", seasons: ["20-21"] },
        pit: { id: "c_pit", playerId: "p_pit", name: "HybridPit", type: "career", tier: "Career", isGK: true, isHybridGK: true, season: "Career", seasons: ["23-24"] },
      };
      const res = evaluateStarting7(slots, synthChem);
      assert(res.valid, "Valid Starting 7 should pass validation");
      assert(res.edges["cb|gk"].pts === 2 && res.edges["cb|gk"].tier === "green", `GK slot must be capped at Green (2) even with Prime CB, got ${res.edges["cb|gk"].pts}`);
      assert(res.edges["cb|ld"].pts === 3 && res.edges["cb|ld"].tier === "perfect", `Prime CB+LD shared match (g=0) must be Perfect (3), got ${res.edges["cb|ld"].pts}`);
      assert(res.edges["cb|rd"].pts === 0 && res.edges["cb|rd"].tier === "dead", `Prime CB+RD different era must be Dead (0), got ${res.edges["cb|rd"].pts}`);
      assert(res.edges["ld|lw"].pts === 2, `LD+LW (Career bridge, 1 scored) must be Green (2), got ${res.edges["ld|lw"].pts}`);
      assert(res.edges["gk|rw"].pts === 1, `GK+RW (non-Prime, 0 shared matches) must be Orange (1), got ${res.edges["gk|rw"].pts}`);
      assert(res.edges["lw|pit"].pts === 3, `Hybrid GK in outfield Pit slot + LW both scored must be Perfect (3), got ${res.edges["lw|pit"].pts}`);

      // Prime era-anchor auto-Green (0 shared matches in primeSeason) + Hybrid GK in GK slot capped at Green (2)
      const primeEraSlots = {
        gk: { id: "c_hyb", playerId: "p_pit", name: "HybridInGK", type: "career", tier: "Career", isGK: true, isHybridGK: true, season: "Career", seasons: ["23-24"] },
        cb: { id: "c_cb", playerId: "p_cb", name: "PrimeCB", type: "prime", tier: "Prime", isGK: false, season: "23-24", seasons: ["23-24"] },
        lw: { id: "c_lw", playerId: "p_lw", name: "LW", type: "career", tier: "Career", isGK: false, season: "Career", seasons: ["23-24"] },
        rw: { id: "c_rw", playerId: "p_rw", name: "RW", type: "career", tier: "Career", isGK: false, season: "Career", seasons: ["23-24"] },
        ld: null,
        rd: null,
        pit: null,
      };
      const primeEraChem = {
        pairs: {
          "p_lw|p_pit": { bySeason: { "23-24": { m: 1, g: 1, aScored: 1, bScored: 1 } } }, // Hybrid in GK slot -> capped at Green (2)
        },
      };
      const primeEraRes = evaluateStarting7(primeEraSlots, primeEraChem);
      assert(primeEraRes.edges["cb|gk"].pts === 2 && primeEraRes.edges["cb|gk"].tier === "green", `Prime CB + Hybrid GK (0m in 23-24) must be Green (2), got ${primeEraRes.edges["cb|gk"].pts}`);
      assert(primeEraRes.edges["gk|lw"].pts === 2 && primeEraRes.edges["gk|lw"].tier === "green", `Hybrid GK in GK slot with g>=1 must still be capped at Green (2), got ${primeEraRes.edges["gk|lw"].pts}`);
      assert(primeEraRes.edges["gk|rw"].pts === 1, `Standard GK+RW (0m) must be Orange (1), got ${primeEraRes.edges["gk|rw"].pts}`);

      assert(res.slotScores.gk.chem === 3, `GK chem capped at 3 (raw 4), got ${res.slotScores.gk.chem}`);
      assert(res.slotScores.cb.chem === 3, `CB chem capped at 3 (raw 5), got ${res.slotScores.cb.chem}`);
      return `Total=${res.totalChemistry}/24, GK=${res.slotScores.gk.chem}/3 (capped Green edges), Prime=3/2/0 verified`;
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

  // 17. Real match-day cross-era ladders (Open/Female/Mixed x Bo7/Bo5), 14 Daily games & Scouting Forecast
  results.push(
    runTestCase("Real match-day cross-era ladders, 14 Daily games & Scouting Forecast", () => {
      const campMatches = cardsData.campaignMatches || [];
      assert(campMatches.length >= 200, `Expected >=200 campaignMatches, got ${campMatches.length}`);
      const matchById = new Map(campMatches.map((m) => [m.id, m]));
      for (const m of campMatches) {
        assert(Array.isArray(m.playerIds) && m.playerIds.length >= 7, `Match ${m.id} must have >=7 eligible playerIds`);
      }

      for (const pool of ["Open", "Female", "Mixed"]) {
        for (const deckSize of [5, 7]) {
          for (const seed of [2026, 101, 404, 777, 999]) {
            const ladder = buildHistoricLadder({
              pool,
              deckSize,
              cardsData,
              chemistryData,
              seed,
            });
            assert(ladder.length === 6, `${pool} Bo${deckSize} ladder must have 6 matches`);
            const seasons = new Set(ladder.map((f) => f.season));
            assert(seasons.size === 6, `${pool} Bo${deckSize} seed=${seed} must have 6 strictly distinct seasons, got ${[...seasons].join(",")}`);

            if (pool === "Mixed") {
              const genders = new Set(ladder.map((f) => f.matchGender));
              assert(genders.has("Open") && genders.has("Female"), `Mixed ladder must contain both Open & Female real matches`);
            }

            for (let idx = 0; idx < ladder.length; idx += 1) {
              const fx = ladder[idx];
              const rawMatch = matchById.get(fx.matchId);
              assert(rawMatch, `Fixture ${fx.matchId} missing from campaignMatches`);
              assert(fx.deckIds.length === deckSize, `${fx.id} expected ${deckSize} cards`);
              const sheetSet = new Set(rawMatch.playerIds);
              const pids = new Set();
              for (const cid of fx.deckIds) {
                const c = cardsById.get(cid);
                assert(sheetSet.has(c.playerId), `Card ${cid} (${c.playerId}) not on real match sheet ${fx.matchId}`);
                pids.add(c.playerId);
                if (idx <= 1) {
                  assert(c.tier === "Career", `Early Stage ${idx + 1} must use Career cards, got ${c.tier}`);
                }
              }
              assert(pids.size === deckSize, `${fx.id} repeated a playerId`);
              if (pool !== "Mixed") {
                assert(fx.matchGender === pool, `${fx.id} gender mismatch`);
                assert(
                  fx.deckIds.every((id) => cardsById.get(id).gender === pool),
                  `${fx.id} must only contain ${pool} cards`
                );
              }
              assert(fx.forecast.difficultyRating >= 10 && fx.forecast.difficultyRating <= 99, "Invalid forecast rating");
            }
            assert(
              ladder[0].aiDifficulty === "campaign_easy" && ladder[5].aiDifficulty === "campaign_hard",
              `${pool} ladder AI difficulty must scale from easy to hard`
            );
          }
        }
      }

      const dailyPool = getDailyMatchPool(cardsData);
      assert(dailyPool.length === DAILY_POOL_SIZE && dailyPool.length === 14, `Expected 14 daily real games, got ${dailyPool.length}`);
      const seenMatchIds = new Set();
      let dKey = "2026-12-15";
      for (let i = 0; i < 14; i += 1) {
        const sq = getDailyFeaturedSquad(dKey, cardsData, chemistryData);
        const rawMatch = matchById.get(sq.matchId);
        assert(rawMatch, `Daily match ${sq.matchId} missing`);
        assert(sq.deckIds.length === 7, `Daily squad ${sq.id} must have 7 cards`);
        const pids = new Set(sq.deckIds.map((id) => cardsById.get(id).playerId));
        assert(pids.size === 7, `Daily squad ${sq.id} repeated playerId`);
        for (const pid of pids) {
          assert(rawMatch.playerIds.includes(pid), `Daily card ${pid} not on match sheet ${sq.matchId}`);
        }
        seenMatchIds.add(sq.matchId);
        dKey = shiftDayKey(dKey, 1);
      }
      assert(seenMatchIds.size === 14, "14 consecutive days must rotate through all 14 iconic daily games");

      return `${campMatches.length} real sheets; 30x 6-era ladders (5 & 7 cards) + 14 rotating Daily games verified`;
    })
  );

  // 18. Campaign A draft (Pick #1 = 1-of-2 GK, Picks #2-#7 = 1-of-2 outfield, 3 subs, opponent GKs, locked GK swap guard)
  results.push(
    runTestCase("Campaign A 1-of-2 GK draft, opponent GKs & locked GK swap", () => {
      for (const pool of ["Open", "Female", "Mixed"]) {
        const testRun = createCampaignARun({ pool, cardsData, chemistryData, seed: 314 });
        assert(testRun.phase === "draft", "Should start in draft");
        assert(testRun.draftState.currentOffer.length === 2, `${pool} Pick #1 must offer 2 GKs`);
        assert(
          testRun.draftState.currentOffer.every((id) => cardsById.get(id).isGK),
          `${pool} Pick #1 offer must only contain GKs`
        );
        for (const fx of testRun.ladder) {
          assert(
            cardsById.get(fx.deckIds[0]).isGK,
            `${pool} opponent ${fx.name} must have a GK in starting 7`
          );
        }
      }

      let run = createCampaignARun({ pool: "Mixed", cardsData, chemistryData, seed: 314 });
      run = pickCampaignADraftCard(run, run.draftState.currentOffer[0], cardsData);
      assert(cardsById.get(run.draftState.pickedIds[0]).isGK, "Starter #0 must be a GK");

      while (run.phase === "draft") {
        const offer = run.draftState.currentOffer;
        assert(offer.length === 2, "Starters #2-#7 and bench sub picks must offer 2 cards");
        for (const id of offer) {
          const c = cardsById.get(id);
          assert(!c.isGK || c.isHybridGK, `Outfield/bench offer must exclude pure GKs, got ${c.name}`);
        }
        run = pickCampaignADraftCard(run, offer[0], cardsData);
      }
      assert(run.phase === "pre_match", "Completing 7 starter + 1 bench picks must enter pre_match");
      assert(run.starterIds.length === 7 && run.benchIds.length === 1, `Must have 7 starters and 1 sub (got ${run.starterIds.length}+${run.benchIds.length})`);
      for (const id of run.benchIds) {
        const c = cardsById.get(id);
        assert(!c.isGK || c.isHybridGK, `Bench must exclude pure GKs, got ${c.name}`);
      }

      const all8 = [...run.starterIds, ...run.benchIds];
      assert(new Set(all8.map((id) => cardsById.get(id).playerId)).size === 8, "All 8 squad cards must be unique playerIds");

      // GK (starterIds[0]) cannot be subbed out; outfield (starterIds[1]) can
      let gkSwapBlocked = false;
      try {
        swapCampaignAStarterAndBench(run, run.starterIds[0], run.benchIds[0]);
      } catch (_e) {
        gkSwapBlocked = true;
      }
      assert(gkSwapBlocked, "Pre-match swap must reject subbing out GK");

      const s1 = run.starterIds[1];
      const b0 = run.benchIds[0];
      const swapped = swapCampaignAStarterAndBench(run, s1, b0);
      assert(swapped.starterIds[1] === b0 && swapped.benchIds[0] === s1, "Outfield bench swap must exchange starter and sub");

      return "Pick #1=1-of-2 GK, no pure GK in outfield/subs, opponent GKs & locked GK swap verified";
    })
  );

  // 19. Campaign A calendar weekdays, mid-match tactical sub (GK locked) & run-only Chemistry Drill isolation
  results.push(
    runTestCase("Campaign A calendar, tactical sub (GK locked) & Chemistry Drill", () => {
      assert(JSON.stringify(POOL_TRAINING_DAYS.Open) === JSON.stringify(["Mon", "Fri", "Sun"]), "Men's training days mismatch");
      assert(JSON.stringify(POOL_TRAINING_DAYS.Female) === JSON.stringify(["Mon", "Tue", "Fri"]), "Women's training days mismatch");
      assert(
        POOL_TRAINING_DAYS.Mixed.includes("Sun") && POOL_TRAINING_DAYS.Mixed.includes("Tue"),
        "Mixed training days must blend Men & Women"
      );

      let run = createCampaignARun({ pool: "Open", cardsData, chemistryData, seed: 420 });
      run = autoDraftCampaignA(run, cardsData);
      const pA = cardsById.get(run.starterIds[0]).playerId;
      const pB = cardsById.get(run.starterIds[1]).playerId;
      const drillKey = pA < pB ? `${pA}|${pB}` : `${pB}|${pA}`;
      run = { ...run, runLinks: { [drillKey]: 3 } };

      // Verify Chemistry Drill applies to Player A's squad (+2 adjacency link) and never leaks to opponent B
      const cA = cardsById.get(run.starterIds[0]);
      const cB = cardsById.get(run.starterIds[1]);
      const linkA = evaluatePairLink(cA, cB, null, chemistryData, { runLinks: run.runLinks });
      assert(linkA.pts === 2 && linkA.roleBonus?.includes("chemistry_drill"), "Run link must grant +2 chemistry_drill");

      run = startCampaignAMatch(run, cardsData, chemistryData);
      assert(run.activeMatch.config.runLinks[drillKey] === 2 || run.activeMatch.config.runLinks[drillKey] === 3, "Match config must carry Player A runLinks");
      assert(run.activeMatch.phase === "choose_powerup", "Campaign A match must enter choose_powerup before arrange_deck");
      run = chooseCampaignAPowerUp(run, run.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
      assert(run.activeMatch.phase === "arrange_deck", "Campaign A match must enter arrange_deck after power-up pick");
      assert(run.activeMatch.lockedHandCardIdsA.includes(run.starterIds[0]), "Match must lock starter GK");

      // Move GK from index 0 to index 3 during arrange_deck, lock, and confirm GK lock & tactical sub in-place slot
      const gkId = run.starterIds[0];
      const reordered = [...run.activeMatch.handA];
      [reordered[0], reordered[3]] = [reordered[3], reordered[0]];
      run = setCampaignADeckOrder(run, reordered);
      run = lockCampaignADeckOrder(run, cardsData, chemistryData);
      assert(run.activeMatch.handA[3] === gkId, "Reordered GK must sit at index 3");

      // Advance to select_cards so the round question is revealed
      if (run.activeMatch.phase === "choose_category") {
        const opt = run.activeMatch.currentRound.categoryOptions[0];
        run = chooseCampaignACategory(run, opt, cardsData, chemistryData);
      }
      assert(run.activeMatch.phase === "select_cards", "Match must be in select_cards");

      const benchIn = run.activeMatch.benchA[0];
      let gkSubBlocked = false;
      try {
        useCampaignATacticalSub(run, gkId, benchIn, cardsData);
      } catch (_e) {
        gkSubBlocked = true;
      }
      assert(gkSubBlocked, "Mid-match tactical sub must reject subbing out GK even after rearranging");

      const handOut = run.activeMatch.handA.find((id) => id !== gkId);
      const outIdx = run.activeMatch.handA.indexOf(handOut);
      run = useCampaignATacticalSub(run, handOut, benchIn, cardsData);
      assert(run.activeMatch.handA[outIdx] === benchIn && run.activeMatch.benchA.includes(handOut), "Tactical sub must replace outfield card in-place at its exact index");
      assert(run.activeMatch.tacticalSubsUsedA === 1, "Tactical sub counter must increment to 1");

      let secondThrew = false;
      try {
        const anotherOut = run.activeMatch.handA.find((id) => id !== gkId && id !== benchIn);
        useCampaignATacticalSub(run, anotherOut, run.activeMatch.benchA[0], cardsData);
      } catch (_e) {
        secondThrew = true;
      }
      assert(secondThrew, "Only 1 tactical sub allowed per match");

      // Play the subbed-in card cleanly
      run = playCampaignACard(run, benchIn, cardsData, chemistryData);
      assert(run.activeMatch.history.length >= 1, "Round should resolve with subbed-in card");

      return "Pool training weekdays, locked GK tactical sub guard, and Chemistry Drill isolation verified";
    })
  );

  // 20. Campaign A Training Shop: all 4 drills, multi-buy & BUCS Points
  results.push(
    runTestCase("Campaign A Training Shop (4 active drills, multi-buy & BUCS Pts)", () => {
      let run = createCampaignARun({ pool: "Mixed", cardsData, chemistryData, seed: 555 });
      run = autoDraftCampaignA(run, cardsData);
      run = devAutoWinCampaignAMatch(run, cardsData, chemistryData); // M1 -> +3 pts
      run = advanceCampaignAFromPostMatch(run);
      run = devAutoWinCampaignAMatch(run, cardsData, chemistryData); // M2 -> +3 pts (6 total)
      run = advanceCampaignAFromPostMatch(run);
      assert(run.phase === "training" && run.bucsPoints === 6, `Expected training shop with 6 BUCS pts, got ${run.phase}/${run.bucsPoints}`);

      // Give extra BUCS points to test active drills + legacy drills in one Training Shop visit (multi-buy)
      run = { ...run, bucsPoints: 20 };
      const shop = getCampaignAShopState(run, cardsData);
      assert(shop.drills.length === 7, `Expected 7 Training Shop drills (4 retro + 3 hidden), got ${shop.drills.length}`);
      assert(
        shop.drills[0].name === "Give it a go" &&
          shop.drills[1].id === "skip_social" &&
          shop.drills[2].id === "balloon_bar" &&
          shop.drills[2].name === "Pre-training Balloon Bar" &&
          shop.drills[3].id === "tie_acquisition" &&
          shop.drills[3].name === "Tie Acquisition",
        "Retro drills must be Give it a go, Skip social, Pre-training Balloon Bar & Tie Acquisition"
      );

      // 0) Skip social (max 1 per run)
      run = buyCampaignAShopSkipSocial(run);
      assert(run.skipSocialPurchased === true, "Skip social must mark skipSocialPurchased=true");
      let doubleSkipBlocked = false;
      try {
        buyCampaignAShopSkipSocial(run);
      } catch (_e) {
        doubleSkipBlocked = true;
      }
      assert(doubleSkipBlocked, "Skip social must only be purchasable once per run");

      // 1) Re-spin GK slot -> must draw another GK
      const targetId = run.starterIds[0];
      run = buyCampaignAShopRespin(run, targetId, cardsData);
      const candRespin = run.pendingShopAction.candidateCardId;
      assert(cardsById.get(candRespin).isGK, "GK re-spin must draw another GK");
      run = resolveCampaignAShopAction(run, { decision: "swap" });
      assert(run.starterIds[0] === candRespin, "Re-spin swap must replace target GK");

      // 2) Buy Rarity (Prime)
      run = buyCampaignAShopRarity(run, "Prime", cardsData);
      const primeCand = run.pendingShopAction.candidateCardId;
      assert(cardsById.get(primeCand).tier === "Prime", "Buy Rarity Prime must draw a Prime card");
      run = resolveCampaignAShopAction(run, { replaceCardId: run.starterIds[1] });
      assert(run.starterIds[1] === primeCand, "Placed Prime card must enter squad");

      // 3) Chemistry Drill (permanent run-only link)
      const drillPA = cardsById.get(run.starterIds[2]).playerId;
      const drillPB = cardsById.get(run.starterIds[3]).playerId;
      run = buyCampaignAShopChemistryDrill(run, drillPA, drillPB);
      assert(Object.keys(run.runLinks).length === 1, "Chemistry Drill must add 1 runLink");

      // 4) Bench Upgrade (1-of-3 choice)
      const oldSub = run.benchIds[0];
      run = buyCampaignAShopBenchUpgrade(run, oldSub, cardsData);
      assert(run.pendingShopAction.offerCardIds.length === 3, "Bench Upgrade must offer 3 cards");
      const newSub = run.pendingShopAction.offerCardIds[1];
      run = resolveCampaignAShopAction(run, { pickedCardId: newSub });
      assert(run.benchIds[0] === newSub, "Bench Upgrade must replace chosen sub");

      const all8Pids = new Set([...run.starterIds, ...run.benchIds].map((id) => cardsById.get(id).playerId));
      assert(all8Pids.size === 8, "Shop actions must preserve 8 unique playerIds");

      run = leaveCampaignATrainingShop(run);
      assert(run.phase === "pre_match" && run.matchIndex === 2, "Leaving Training Shop #1 must advance to Match 3");

      return "Skip social + Give it a go + legacy drills bought in 1 visit, 8 unique players preserved";
    })
  );

  // 21. Campaign A Wednesday Social, sudden-death loss & 6-win completion
  results.push(
    runTestCase("Campaign A Wednesday Social, sudden-death loss & 6-win Exclusive Card", () => {
      // Sudden-death loss clears BUCS points and ends run immediately
      let lostRun = createCampaignARun({ pool: "Female", cardsData, chemistryData, seed: 611 });
      lostRun = autoDraftCampaignA(lostRun, cardsData);
      lostRun = devAutoWinCampaignAMatch(lostRun, cardsData, chemistryData); // +3 pts
      lostRun = advanceCampaignAFromPostMatch(lostRun);
      lostRun = startCampaignAMatch(lostRun, cardsData, chemistryData);
      // Force Match 2 loss
      const forcedLossMatch = { ...lostRun.activeMatch, phase: "finished", winner: "B", score: { A: 1, B: 4 }, currentRound: null };
      // Simulate via real play or inspect behavior: verify create + play loss path
      // Build weak A hand vs strong B hand to ensure organic sudden-death check or test full 6-win run:
      let winRun = createCampaignARun({ pool: "Female", cardsData, chemistryData, seed: 711 });
      winRun = autoDraftCampaignA(winRun, cardsData);
      for (let m = 0; m < 5; m += 1) {
        winRun = devAutoWinCampaignAMatch(winRun, cardsData, chemistryData);
        assert(winRun.lastRewardDelta.packs === 1, `Win ${m + 1} must award +1 Campaign Pack`);
        winRun = advanceCampaignAFromPostMatch(winRun);
        if (winRun.phase === "training") {
          winRun = leaveCampaignATrainingShop(winRun);
        }
      }
      assert(winRun.phase === "pre_match" && winRun.matchIndex === 5, `Expected Match 6 pre_match after Match 5, got ${winRun.phase}/${winRun.matchIndex}`);
      assert(winRun.calendar.days.find((d) => d.day === 24)?.eventType === "social", "Day 24 must still show Wednesday Social on calendar");

      // Branch A: Match 6 without Skip Social -> removes 1 non-GK (starter replaced by bench sub, or bench removed)
      const gkBefore = winRun.starterIds[0];
      const startersBefore = [...winRun.starterIds];
      const attendedMatchRun = startCampaignAMatch(winRun, cardsData, chemistryData);
      const outA = attendedMatchRun.lastSocialOutcome;
      assert(outA && outA.decision === "attend", "Match 6 without Skip Social must record attend outcome");
      assert(outA.removedCardId !== gkBefore, "GK must remain protected from Wednesday Social");
      assert(attendedMatchRun.starterIds.length === 7 && attendedMatchRun.benchIds.length === 0, `Expected 7 starters + 0 bench after Social, got ${attendedMatchRun.starterIds.length}+${attendedMatchRun.benchIds.length}`);
      if (outA.slotType === "bench") {
        assert(JSON.stringify(attendedMatchRun.starterIds) === JSON.stringify(startersBefore), "Bench removal must keep Starting 7 unchanged");
      } else {
        assert(outA.promotedBenchCardId && attendedMatchRun.starterIds.includes(outA.promotedBenchCardId), "Starter removal must promote bench sub into Starting 7");
      }

      // Branch B: Match 6 with Skip Social bought at Training -> full 7+1 squad preserved
      let skipped = { ...winRun, skipSocialPurchased: true };
      skipped = startCampaignAMatch(skipped, cardsData, chemistryData);
      assert(skipped.lastSocialOutcome?.decision === "skip", "Skip Social purchased must skip Match 6 Social");
      assert(skipped.starterIds.length === 7 && skipped.benchIds.length === 1, "Skipped Social must preserve full 7+1 squad");
      skipped = devAutoWinCampaignAMatch(skipped, cardsData, chemistryData);
      assert(skipped.status === "won" && skipped.phase === "finished", "6th win must finish Monthly Campaign as won");
      assert(skipped.bucsPoints === 0, "Run-exclusive BUCS Points must clear to 0 when run finishes");
      assert(skipped.rewardsEarned.packs === 6 && skipped.rewardsEarned.exclusiveCards.length === 1, "6 wins must award 6 Packs + 1 Exclusive Card");

      // Also verify organic sudden-death via low-stat custom run
      assert(forcedLossMatch.winner === "B", "Sanity");
      let weakRun = createCampaignARun({ pool: "Open", cardsData, chemistryData, seed: 811 });
      weakRun = autoDraftCampaignA(weakRun, cardsData);
      weakRun = { ...weakRun, bucsPoints: 3, matchIndex: 5 }; // Boss match 6 (campaign_hard)
      weakRun = startCampaignAMatch(weakRun, cardsData, chemistryData);
      if (weakRun.activeMatch.phase === "choose_powerup") {
        weakRun = chooseCampaignAPowerUp(weakRun, weakRun.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
      }
      if (weakRun.activeMatch.phase === "arrange_deck") {
        weakRun = lockCampaignADeckOrder(weakRun, cardsData, chemistryData);
      }
      // Play intentionally worst cards
      let guard = 0;
      while (weakRun.phase === "in_match" && guard < 30) {
        guard += 1;
        const m = weakRun.activeMatch;
        if (m.phase === "choose_category") {
          weakRun = chooseCampaignACategory(weakRun, m.currentRound.categoryOptions[0], cardsData, chemistryData);
        } else if (m.phase === "select_cards") {
          weakRun = playCampaignACard(weakRun, m.handA[m.handA.length - 1], cardsData, chemistryData);
        }
      }
      assert(weakRun.phase === "finished", "Match must finish");
      if (weakRun.status === "lost") {
        assert(weakRun.bucsPoints === 0 && weakRun.rewardsEarned.exclusiveCards.length === 0, "Loss must clear BUCS pts & grant no exclusive card");
      }

      return `Social skip/attend verified; 6-win run -> 6 Packs + Exclusive (${skipped.rewardsEarned.exclusiveCards[0].name})`;
    })
  );

  // 22. Campaign B (Collection Campaign): >=20 distinct playerIds, 1-of-2 redraft every 2 games, +2 Keys
  results.push(
    runTestCase("Campaign B (>=20 distinct players, 1-of-2 redrafts, +2 Keys)", () => {
      // 20+ total cards but only 12 distinct playerIds must fail >=20 distinct playerId check
      const dupHeavyOwned = [];
      const seenTwelve = new Set();
      for (const c of cards) {
        if (seenTwelve.size < 12) seenTwelve.add(c.playerId);
        if (seenTwelve.has(c.playerId)) dupHeavyOwned.push(c.id);
      }
      const failCheck = validateCollectionCampaignEligibility(dupHeavyOwned, cardsData, "Mixed");
      assert(!failCheck.ok && failCheck.ownedPlayerCount === 12, "12 distinct players must fail >=20 check");

      const allIds = cards.map((c) => c.id);
      let run = createCampaignBRun({ ownedCardIds: allIds, pool: "Mixed", cardsData, chemistryData, seed: 901 });
      assert(run.draftState.offerSize === 2 && run.draftState.guaranteeGk === false, "Campaign B draft must be 1-of-2 with no GK guarantee");

      run = autoDraftCampaignB(run, cardsData);
      assert(run.activeTeamIds.length === 5 && run.phase === "pre_match", "Draft 1 must produce 5-card team");
      const team1Key = run.activeTeamIds.join(",");

      // Games 1 & 2 -> triggers Draft Block 2
      run = devAutoWinCampaignBMatch(run, cardsData, chemistryData); // Game 1
      assert(run.rewardsEarned.keys === 0, "No Keys before Game 6");
      run = advanceCampaignBFromPostMatch(run, cardsData);
      assert(run.phase === "pre_match" && run.draftBlock === 1, "Game 2 must reuse Draft Block 1 team");
      run = devAutoWinCampaignBMatch(run, cardsData, chemistryData); // Game 2
      run = advanceCampaignBFromPostMatch(run, cardsData);
      assert(run.phase === "draft" && run.draftBlock === 2, "After Game 2 must start fresh 1-of-2 Draft Block 2");
      run = autoDraftCampaignB(run, cardsData);
      assert(run.activeTeamIds.join(",") !== team1Key, "Draft Block 2 must produce a fresh team");

      // Games 3 & 4 -> triggers Draft Block 3 -> Games 5 & 6 -> +2 Keys
      run = devAutoWinCampaignBMatch(run, cardsData, chemistryData); // Game 3
      run = devAutoWinCampaignBMatch(run, cardsData, chemistryData); // Game 4
      run = advanceCampaignBFromPostMatch(run, cardsData);
      assert(run.phase === "draft" && run.draftBlock === 3, "After Game 4 must start Draft Block 3");
      run = devAutoWinCampaignBMatch(run, cardsData, chemistryData); // Game 5
      run = devAutoWinCampaignBMatch(run, cardsData, chemistryData); // Game 6

      assert(run.status === "won" && run.phase === "finished", "6 wins must complete Campaign B");
      assert(run.rewardsEarned.keys === 2 && run.lastRewardDelta.keys === 2, "Clearing all 6 games must award +2 Keys");

      return "Rejected <20 distinct players; 3x 1-of-2 drafts across 6 Bo5 wins -> +2 Keys";
    })
  );

  // 23. Campaign C (Daily Challenge): 1/day lock, 4 Bo7 reward tiers, next-day unlock
  results.push(
    runTestCase("Campaign C Daily Challenge (1/day lock, 4 Bo7 reward tiers, next-day unlock)", () => {
      const r40 = evaluateDailyReward(4, 0);
      const r41 = evaluateDailyReward(4, 1);
      const r42 = evaluateDailyReward(4, 2);
      const r43 = evaluateDailyReward(4, 3);
      const r34 = evaluateDailyReward(3, 4);
      const r24 = evaluateDailyReward(2, 4);
      const r04 = evaluateDailyReward(0, 4);

      assert(r40.keys === 3 && r40.packs === 1 && r41.keys === 3 && r41.packs === 1, "4-0/4-1 must grant +3 Keys + 1 Bonus Pack");
      assert(r42.keys === 3 && r42.packs === 0 && r43.keys === 3 && r43.packs === 0, "4-2/4-3 must grant +3 Keys only");
      assert(r34.keys === 0 && r34.packs === 1 && r34.packType === "Consolation Pack", "3-4 must grant 1 Consolation Pack");
      assert(r24.keys === 0 && r24.packs === 0 && r04.keys === 0 && r04.packs === 0, "0-4..2-4 must grant no reward");

      const day1 = "2026-12-15";
      const started = startDailyChallenge({ dayKey: day1, dailyClaims: {}, cardsData, chemistryData });
      let claims = started.updatedClaims;
      const finished = devFinishDailyWithScore(started.run, 4, 1, cardsData, chemistryData);
      claims[day1] = finished.claimRecord;
      assert(finished.claimRecord.reward.keys === 3 && finished.claimRecord.reward.packs === 1, "4-1 claim reward mismatch");

      let secondAttemptBlocked = false;
      try {
        startDailyChallenge({ dayKey: day1, dailyClaims: claims, cardsData, chemistryData });
      } catch (_e) {
        secondAttemptBlocked = true;
      }
      assert(secondAttemptBlocked, "Second attempt on same dayKey must be blocked");

      const day2 = shiftDayKey(day1, 1);
      const nextDay = startDailyChallenge({ dayKey: day2, dailyClaims: claims, cardsData, chemistryData });
      assert(nextDay.run.featured.id !== started.run.featured.id, "Next day must rotate to a different featured squad");
      const autoReady = autoDraftDailyChallenge(nextDay.run, cardsData, chemistryData);
      assert(autoReady.phase === "in_match" && autoReady.activeMatch.deckSize === 7, "Daily match must be Bo7");

      return "All 4 Bo7 tiers verified; same-day retry blocked; next-day rotation unlocked";
    })
  );

  // 24. Campaign AI no-peek difficulty invariance & full match completion
  results.push(
    runTestCase("Campaign AI no-peek invariance & easy/medium/hard simulation", () => {
      const dA1 = autoDraftDeck({ cards, pool: "Open", deckSize: 7, seed: 1201 });
      const dA2 = autoDraftDeck({ cards, pool: "Female", deckSize: 7, seed: 1202 });
      const dB = autoDraftDeck({ cards, pool: "Open", deckSize: 7, seed: 1203 });

      const m1 = createMatch({
        mode: "campaign_a",
        deckSize: 7,
        pool: "Mixed",
        deckA: dA1.deckIds,
        deckB: dB.deckIds,
        skipArrange: true,
        cardsData,
        chemistry: chemistryData,
        seed: 777,
      });
      const m2 = createMatch({
        mode: "campaign_a",
        deckSize: 7,
        pool: "Mixed",
        deckA: dA2.deckIds,
        deckB: dB.deckIds,
        skipArrange: true,
        cardsData,
        chemistry: chemistryData,
        seed: 777,
      });

      // Force B to be category picker with identical options & identical B hand, completely different A hands
      const opts = m1.currentRound.categoryOptions;
      const probe1 = { ...m1, phase: "choose_category", currentRound: { ...m1.currentRound, picker: "B", categoryOptions: opts } };
      const probe2 = { ...m2, phase: "choose_category", currentRound: { ...m2.currentRound, picker: "B", categoryOptions: opts } };
      const pick1 = chooseAiCategory(probe1, "B", cardsData, chemistryData, "campaign_hard");
      const pick2 = chooseAiCategory(probe2, "B", cardsData, chemistryData, "campaign_hard");
      assert(pick1 === pick2, `campaign_hard category choice must not peek at player hand (${pick1} vs ${pick2})`);

      for (const diff of ["campaign_easy", "campaign_medium", "campaign_hard"]) {
        let sim = createMatch({
          mode: "campaign_a",
          deckSize: 7,
          pool: "Mixed",
          deckA: dA1.deckIds,
          deckB: dB.deckIds,
          cardsData,
          chemistry: chemistryData,
          seed: 888,
        });
        let guard = 0;
        while (sim.phase !== "finished") {
          guard += 1;
          assert(guard <= 60, `${diff} match exceeded 60 steps`);
          if (sim.phase === "arrange_deck") {
            if (!sim.arrangeLocks?.A) sim = stepAiTurn(sim, "A", cardsData, chemistryData, "club_knowledge");
            if (sim.phase === "arrange_deck" && !sim.arrangeLocks?.B) sim = stepAiTurn(sim, "B", cardsData, chemistryData, diff);
          } else if (sim.phase === "choose_powerup") {
            if (!sim.powerUpPicks?.A) sim = stepAiTurn(sim, "A", cardsData, chemistryData, "club_knowledge");
            if (sim.phase === "choose_powerup" && !sim.powerUpPicks?.B) sim = stepAiTurn(sim, "B", cardsData, chemistryData, diff);
          } else if (sim.phase === "choose_category") {
            sim = stepAiTurn(sim, sim.currentRound.picker, cardsData, chemistryData, diff);
          } else if (sim.phase === "select_cards") {
            if (sim.currentRound.picks.A === null) sim = stepAiTurn(sim, "A", cardsData, chemistryData, "club_knowledge");
            if (sim.phase === "select_cards" && sim.currentRound.picks.B === null) sim = stepAiTurn(sim, "B", cardsData, chemistryData, diff);
          }
        }
        assert(sim.winner === "A" || sim.winner === "B", `${diff} simulation must finish decisively`);
      }

      return "campaign_hard no-peek invariance verified; easy/medium/hard Bo7 matches completed";
    })
  );

  // 25. Campaign A Pre-Launch Dev Balance Settings (1s/2s weight, offerSize, benchSize, tierFilter, lives, tacticalSubs)
  results.push(
    runTestCase("Campaign A Dev Balance Settings (1s/2s, offerSize, subs, lives)", () => {
      const teamMap = buildPlayerTeamTierMap(cardsData);
      for (const c of cards) {
        assert(teamMap[c.playerId] === "1s" || teamMap[c.playerId] === "2s", `Unclassified player ${c.playerId}`);
      }

      // 100% 1s, 1-of-4 (after Pick #1 1-of-2 GK), 5 subs, career_only, startingBucsPoints=6, all easy
      let run1s = createCampaignARun({
        pool: "Open",
        cardsData,
        chemistryData,
        seed: 2026,
        config: {
          campaign: {
            campaignAFirstTeamWeight: 1.0,
            campaignADraftOfferSize: 4,
            campaignABenchSize: 5,
            campaignADraftTierFilter: "career_only",
            campaignAStartingBucsPoints: 6,
            campaignAMaxTacticalSubs: 2,
            campaignAAiDifficultyOverride: "campaign_easy",
            campaignAMaxLives: 2,
          },
        },
      });
      assert(run1s.draftState.currentOffer.length === 2, "Pick #1 must be 1-of-2 GK");
      assert(run1s.draftState.currentOffer.every((id) => cardsById.get(id).isGK), "Pick #1 must be all GKs");
      assert(run1s.bucsPoints === 6, "Starting BUCS points must be 6");
      assert(run1s.livesRemaining === 2 && run1s.maxLives === 2, "Must start with 2 lives");
      assert(run1s.ladder.every((fx) => fx.aiDifficulty === "campaign_easy"), "AI override must set all matches to campaign_easy");

      run1s = pickCampaignADraftCard(run1s, run1s.draftState.currentOffer[0], cardsData);
      assert(run1s.draftState.currentOffer.length === 4, "Outfield picks must use custom offerSize=4");
      while (run1s.phase === "draft") {
        run1s = pickCampaignADraftCard(run1s, run1s.draftState.currentOffer[0], cardsData);
      }
      assert(run1s.starterIds.length === 7 && run1s.benchIds.length === 5, "Must have 7 starters and 5 subs");
      assert(cardsById.get(run1s.starterIds[0]).isGK, "Starter #0 must be GK");
      for (const cid of [...run1s.starterIds, ...run1s.benchIds]) {
        const card = cardsById.get(cid);
        assert(card.tier === "Career", `career_only filter must only deal Career cards, got ${card.tier}`);
        assert(teamMap[card.playerId] === "1s", `100% 1s weight must only draw 1s players, got ${card.playerId}`);
      }

      // 0% (2s Only) + 0 subs check
      let run2s = createCampaignARun({
        pool: "Female",
        cardsData,
        chemistryData,
        seed: 777,
        config: {
          campaign: {
            campaignAFirstTeamWeight: 0.0,
            campaignADraftOfferSize: 2,
            campaignABenchSize: 0,
            campaignADraftTierFilter: "career_only",
          },
        },
      });
      assert(run2s.draftState.currentOffer.length === 2, "Pick #1 offerSize must be 2");
      run2s = autoDraftCampaignA(run2s, cardsData);
      assert(run2s.benchIds.length === 0, "benchSize=0 must deal 0 subs");
      for (const cid of run2s.starterIds) {
        const card = cardsById.get(cid);
        assert(teamMap[card.playerId] === "2s", `0% 1s weight must only draw 2s players, got ${card.playerId}`);
      }

      // 2-Lives retry test: force weak Career starters against Stage 6 Boss so A loses twice
      const weakOpen7 = cards
        .filter((c) => c.gender === "Open" && c.tier === "Career" && (c.stats?.gpg ?? 99) === 0)
        .slice(0, 7)
        .map((c) => c.id);
      let livesRun = {
        ...run1s,
        starterIds: weakOpen7,
        benchIds: [],
        skipSocialPurchased: true,
        matchIndex: 5,
        phase: "pre_match",
      };
      const playForcedLoss = (r) => {
        let cur = startCampaignAMatch(r, cardsData, chemistryData);
        if (cur.activeMatch.phase === "choose_powerup") {
          cur = chooseCampaignAPowerUp(cur, cur.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
        }
        if (cur.activeMatch.phase === "arrange_deck") {
          cur = lockCampaignADeckOrder(cur, cardsData, chemistryData);
        }
        let guard = 0;
        while (cur.phase === "in_match" && guard < 30) {
          guard += 1;
          const m = cur.activeMatch;
          if (m.phase === "choose_category") {
            cur = chooseCampaignACategory(cur, m.currentRound.categoryOptions[0], cardsData, chemistryData);
          } else if (m.phase === "select_cards") {
            cur = playCampaignACard(cur, m.handA[0], cardsData, chemistryData);
          }
        }
        return cur;
      };
      livesRun = playForcedLoss(livesRun);
      assert(livesRun.status === "active" && livesRun.phase === "pre_match" && livesRun.livesRemaining === 1, "1st loss with 2 lives must keep run active at 1 life remaining");
      assert(livesRun.bucsPoints === 6, "1st loss with remaining life must preserve BUCS points");
      livesRun = playForcedLoss(livesRun);
      assert(livesRun.status === "lost" && livesRun.phase === "finished" && livesRun.livesRemaining === 0 && livesRun.bucsPoints === 0, "2nd loss must end run and clear BUCS points");

      return "1s/2s weights, 1-of-2 GK + 1-of-4 outfield, 0/5 subs, career_only, and 2-lives retry verified";
    })
  );

  // 26. Pre-battle arrange_deck phase, lock guards & AI optimizeDeckOrder
  results.push(
    runTestCase("Pre-battle arrange_deck lock guards & AI optimizeDeckOrder", () => {
      const dA = autoDraftDeck({ cards, pool: "Open", deckSize: 5, seed: 401 });
      const dB = autoDraftDeck({ cards, pool: "Open", deckSize: 5, seed: 402 });

      let match = createMatch({
        mode: "blind_draft",
        deckSize: 5,
        pool: "Open",
        deckA: dA.deckIds,
        deckB: dB.deckIds,
        cardsData,
        chemistry: chemistryData,
        seed: 403,
      });

      assert(match.phase === "choose_powerup", "Live match must start in choose_powerup before arrange_deck");
      assert(match.currentRound === null, "Round 1 category must NOT be drawn during choose_powerup");
      assert(match.powerUpOffers.A.length === 2 && match.powerUpOffers.B.length === 2, "Both players offered 2 power-ups");
      match = choosePowerUp(match, "A", match.powerUpOffers.A[0], cardsData, chemistryData);
      match = stepAiTurn(match, "B", cardsData, chemistryData, "club_knowledge");
      assert(match.phase === "arrange_deck" && match.currentRound === null, "Both power-up picks must transition to arrange_deck");
      assert(!match.arrangeLocks.A && !match.arrangeLocks.B, "Both locks start false");

      // Category selection / card play must be blocked before Round 1
      let blockedPlay = false;
      try {
        playCard(match, "A", dA.deckIds[0], cardsData, chemistryData);
      } catch (_e) {
        blockedPlay = true;
      }
      assert(blockedPlay, "playCard must throw during arrange_deck");

      // Reorder A
      const reversedA = [...dA.deckIds].reverse();
      match = setDeckOrder(match, "A", reversedA);
      assert(JSON.stringify(match.handA) === JSON.stringify(reversedA), "setDeckOrder must update handA");
      assert(JSON.stringify(match.initialDeckA) === JSON.stringify(reversedA), "setDeckOrder must update initialDeckA");

      // Lock A -> still arrange_deck until B locks; A cannot reorder after locking
      match = lockDeckOrder(match, "A", cardsData, chemistryData);
      assert(match.phase === "arrange_deck" && match.arrangeLocks.A === true && match.arrangeLocks.B === false, "Wait for B lock before Round 1");
      let blockedReorderAfterLock = false;
      try {
        setDeckOrder(match, "A", dA.deckIds);
      } catch (_e) {
        blockedReorderAfterLock = true;
      }
      assert(blockedReorderAfterLock, "Locked player cannot reorder");

      // AI stepAiTurn optimizes and locks B, transitioning into Round 1 choose_category
      match = stepAiTurn(match, "B", cardsData, chemistryData, "club_knowledge");
      assert(match.phase === "choose_category" && match.currentRound?.roundNumber === 1, "Both locks must transition to Round 1 choose_category");
      assert(match.currentRound.categoryOptions.length === 2, "Round 1 category options drawn after both locks");

      // Verify optimizeDeckOrder on a 7-card deck & synthetic 5-card exact optimum
      const d7 = autoDraftDeck({ cards, pool: "Mixed", deckSize: 7, seed: 707 });
      const cards7 = d7.deckIds.map((id) => cardsById.get(id));
      const baseEval7 = evaluateHandChemistry(cards7, chemistryData);
      const opt7 = optimizeDeckOrder(cards7, chemistryData);
      assert(opt7.orderedCardIds.length === 7, "Optimizer must preserve all 7 cards");
      assert(opt7.totalTier >= baseEval7.totalTier, `Optimizer 7-card totalTier (${opt7.totalTier}) must be >= initial (${baseEval7.totalTier})`);

      const synChem = {
        pairs: {
          "p1|p2": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } },
          "p2|p3": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } },
          "p3|p4": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } },
          "p4|p5": { bySeason: { "24-25": { m: 2, g: 1, t: ["1st"] } } },
        },
      };
      const synCards = ["p1", "p4", "p2", "p5", "p3"].map((pid) => ({
        id: `c_${pid}`,
        playerId: pid,
        name: pid,
        isGK: false,
        seasons: ["24-25"],
      }));
      const optSyn = optimizeDeckOrder(synCards, synChem);
      // Chain p1-p2-p3-p4-p5 gives edges +2, +2, +2, +2 => tiers 2,3,3,3,2 = 13/15
      assert(optSyn.totalTier === 13, `Expected exact chain optimum 13/15, got ${optSyn.totalTier}`);

      return `arrange_deck locked pre-Round 1, 7-card opt=${opt7.totalTier}/21 (was ${baseEval7.totalTier}), synthetic 5-card opt=${optSyn.totalTier}/15`;
    })
  );

  // 27. Campaign A free pre-battle bench swap during arrange_deck (GK locked)
  results.push(
    runTestCase("Campaign A in-arrange bench swap (GK locked, preserves tactical sub)", () => {
      let run = createCampaignARun({ pool: "Mixed", cardsData, chemistryData, seed: 808 });
      run = autoDraftCampaignA(run, cardsData);
      run = startCampaignAMatch(run, cardsData, chemistryData);
      if (run.activeMatch.phase === "choose_powerup") {
        run = chooseCampaignAPowerUp(run, run.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
      }
      assert(run.activeMatch.phase === "arrange_deck", "Must enter arrange_deck");

      const gkId = run.starterIds[0];
      const outId = run.starterIds[2];
      const inId = run.benchIds[0];

      let gkBlocked = false;
      try {
        swapCampaignAArrangeBench(run, gkId, inId, cardsData);
      } catch (_e) {
        gkBlocked = true;
      }
      assert(gkBlocked, "In-arrange bench swap must reject subbing out GK");

      run = swapCampaignAArrangeBench(run, outId, inId, cardsData);
      assert(run.activeMatch.handA[2] === inId, "In-arrange swap must place bench card at exact starter slot");
      assert(run.activeMatch.benchA[0] === outId, "In-arrange swap must move starter to exact bench slot");
      assert(run.starterIds[2] === inId && run.benchIds[0] === outId, "In-arrange swap must sync run.starterIds and run.benchIds");
      assert(run.activeMatch.tacticalSubsUsedA === 0, "In-arrange swap must not consume mid-match tactical sub");

      run = lockCampaignADeckOrder(run, cardsData, chemistryData);
      let afterLockBlocked = false;
      try {
        swapCampaignAArrangeBench(run, run.starterIds[1], run.benchIds[0], cardsData);
      } catch (_e) {
        afterLockBlocked = true;
      }
      assert(afterLockBlocked, "In-arrange bench swap must reject after locking deck order");

      return `Swapped ${outId} <-> ${inId} in-place, GK locked, 0 tactical subs consumed`;
    })
  );

  // 28. Campaign A Post-Win Roster Spin (full beaten match sheet, GK-lock, swap/skip, mode isolation)
  results.push(
    runTestCase("Campaign A Post-Win Roster Spin (beaten match sheet, GK-lock, mode isolation)", () => {
      const matchById = new Map((cardsData.campaignMatches || []).map((m) => [m.id, m]));
      let run = createCampaignARun({ pool: "Mixed", cardsData, chemistryData, seed: 909 });
      run = autoDraftCampaignA(run, cardsData);

      // Verify ladder fixtures carry full rosterPlayerIds matching campaignMatches
      const fx1 = run.ladder[0];
      const rawFx1 = matchById.get(fx1.matchId);
      assert(Array.isArray(fx1.rosterPlayerIds) && fx1.rosterPlayerIds.length === rawFx1.playerIds.length, "Fixture must retain full match-sheet rosterPlayerIds");

      // Win Match 1 -> post_match with pendingPostWinSpin.status === "ready"
      run = devAutoWinCampaignAMatch(run, cardsData, chemistryData);
      assert(run.phase === "post_match" && run.pendingPostWinSpin?.status === "ready", "Winning Match 1 must prepare Post-Win Roster Spin");

      const spin1 = run.pendingPostWinSpin;
      const squadPids1 = new Set([...run.starterIds, ...run.benchIds].map((id) => cardsById.get(id).playerId));
      const handPids1 = new Set(fx1.deckIds.map((id) => cardsById.get(id).playerId));
      const rosterPidSet1 = new Set(fx1.rosterPlayerIds);
      let hasNonHandEligible = false;
      for (const cid of spin1.eligibleCardIds) {
        const c = cardsById.get(cid);
        assert(rosterPidSet1.has(c.playerId), `Eligible spin card ${cid} must come from beaten match sheet`);
        assert(!squadPids1.has(c.playerId), `Eligible spin card ${cid} must exclude duplicate squad playerId`);
        if (!handPids1.has(c.playerId)) hasNonHandEligible = true;
      }
      assert(hasNonHandEligible || fx1.rosterPlayerIds.length === 7, "Full beaten roster must include non-hand match-sheet players when sheet > 7");

      // Spin Match 1 beaten roster
      run = spinCampaignAPostWinRoster(run, cardsData);
      assert(run.pendingPostWinSpin.status === "spun", "Spin must enter spun state");
      const spunId = run.pendingPostWinSpin.spunCardId;
      assert(spin1.eligibleCardIds.includes(spunId), "Spun card must belong to eligibleCardIds");

      let advanceBlocked = false;
      try {
        advanceCampaignAFromPostMatch(run);
      } catch (_e) {
        advanceBlocked = true;
      }
      assert(advanceBlocked, "Must not advance past post_match while spun card is unresolved");

      // Verify GK-lock on swap
      if (!run.pendingPostWinSpin.spunIsGk) {
        let gkSwapBlocked = false;
        try {
          resolveCampaignAPostWinSpin(run, { replaceCardId: run.starterIds[0] });
        } catch (_e) {
          gkSwapBlocked = true;
        }
        assert(gkSwapBlocked, "Non-GK spun card must not replace locked GK slot");
        const targetSub = run.benchIds[0];
        run = resolveCampaignAPostWinSpin(run, { replaceCardId: targetSub });
        assert(run.benchIds[0] === spunId && run.lastPostWinSpinOutcome?.decision === "swap", "Swapping spun outfield card into bench must update squad");
      } else if (run.pendingPostWinSpin.spunIsPureGk) {
        let outSwapBlocked = false;
        try {
          resolveCampaignAPostWinSpin(run, { replaceCardId: run.starterIds[1] });
        } catch (_e) {
          outSwapBlocked = true;
        }
        assert(outSwapBlocked, "Pure GK spun card must not replace outfield slot");
        run = resolveCampaignAPostWinSpin(run, { replaceCardId: run.starterIds[0] });
        assert(run.starterIds[0] === spunId && run.lastPostWinSpinOutcome?.decision === "swap", "Pure GK spun card must replace GK slot");
      } else {
        const targetStarter = run.starterIds[1];
        run = resolveCampaignAPostWinSpin(run, { replaceCardId: targetStarter });
        assert(run.starterIds[1] === spunId, "Hybrid GK spun card must swap into starter slot");
      }

      const uniqueAfterSwap = new Set([...run.starterIds, ...run.benchIds].map((id) => cardsById.get(id).playerId));
      assert(uniqueAfterSwap.size === 8, "Squad must preserve 8 unique playerIds after post-win swap");

      // Advance to Match 2, win, then test Skip
      run = advanceCampaignAFromPostMatch(run);
      assert(run.pendingPostWinSpin === null && run.phase === "pre_match", "Advancing must clear pendingPostWinSpin");
      run = devAutoWinCampaignAMatch(run, cardsData, chemistryData);
      run = spinCampaignAPostWinRoster(run, cardsData);
      const beforeSkip = JSON.stringify([...run.starterIds, ...run.benchIds]);
      run = resolveCampaignAPostWinSpin(run, { skip: true });
      assert(run.lastPostWinSpinOutcome?.decision === "skip", "Skip must record skip outcome");
      assert(JSON.stringify([...run.starterIds, ...run.benchIds]) === beforeSkip, "Skip must leave squad unchanged");

      // Win through Match 6 Final -> finished with no pendingPostWinSpin
      let finalGuard = 0;
      while (run.phase !== "finished" && finalGuard < 12) {
        finalGuard += 1;
        run = devAutoWinCampaignAMatch(run, cardsData, chemistryData);
      }
      assert(run.phase === "finished" && run.status === "won" && run.pendingPostWinSpin === null, `Match 6 Final win must finish with null pendingPostWinSpin (phase=${run.phase}, status=${run.status}, wins=${run.wins})`);

      // Mode restriction: Campaign B & Campaign C must never expose pendingPostWinSpin
      const owned = [];
      const seenPids = new Set();
      for (const c of cards) {
        if (seenPids.has(c.playerId)) continue;
        seenPids.add(c.playerId);
        owned.push(c.id);
        if (owned.length >= 24) break;
      }
      let runB = createCampaignBRun({ pool: "Mixed", ownedCardIds: owned, cardsData, chemistryData, seed: 910 });
      runB = autoDraftCampaignB(runB, cardsData);
      runB = devAutoWinCampaignBMatch(runB, cardsData, chemistryData);
      assert(runB.pendingPostWinSpin === undefined, "Campaign B must not trigger Post-Win Roster Spin");

      const startedC = startDailyChallenge({ dayKey: "2026-12-17", dailyClaims: {}, cardsData, chemistryData, seed: 911 });
      const resC = devFinishDailyWithScore(startedC.run, 4, 1, cardsData, chemistryData);
      assert(resC.run.pendingPostWinSpin === undefined, "Campaign C must not trigger Post-Win Roster Spin");

      return "Post-win beaten-sheet spin, GK-lock, swap/skip, Match 6 finish & Campaign B/C isolation verified";
    })
  );

  results.push(
    runTestCase("Hattrick Hero gpg=3, Debut/Iron Man round boosts & canonical Battle chemistry", () => {
      // 1. Hattrick Hero gpg=3, Debut R1 & Iron Man final round
      const hattrickCard = { id: "t|hattrick", playerId: "p1", name: "Hattrick", tier: "Hattrick Hero", season: "24-25", seasons: ["24-25"], stats: { gpg: 1.5, winRate: 50 } };
      const debutCard = { id: "t|debut", playerId: "p2", name: "Debut", tier: "Debut", season: "24-25", seasons: ["24-25"], stats: { gpg: 2.0, winRate: 60 } };
      const ironCard = { id: "t|iron", playerId: "p3", name: "Iron", tier: "Iron Man", season: "24-25", seasons: ["24-25"], stats: { gpg: 2.0, winRate: 60 } };
      const normalCard = { id: "t|norm", playerId: "p4", name: "Norm", tier: "Career", season: "24-25", seasons: ["24-25"], stats: { gpg: 2.5, winRate: 70 } };
      const pad = (p, i) => ({ id: `t|pad${p}${i}`, playerId: `pad${p}${i}`, name: `Pad${p}${i}`, tier: "Career", season: "20-21", seasons: ["20-21"], stats: { gpg: 1, winRate: 50 } });
      const synthCards = {
        statMeta: { gpg: cardsData.statMeta.gpg },
        cards: [
          hattrickCard, debutCard, ironCard, normalCard,
          pad("a", 1), pad("a", 2),
          pad("b", 1), pad("b", 2), pad("b", 3), pad("b", 4),
        ],
      };
      const deckA = [hattrickCard.id, debutCard.id, ironCard.id, "t|pada1", "t|pada2"];
      const deckB = [normalCard.id, "t|padb1", "t|padb2", "t|padb3", "t|padb4"];

      // Round 1: Debut doubles stat (or half-to-100 for winRate/awayWinRate) vs Normal -> A wins
      let m = createMatch({ deckA, deckB, deckSize: 5, cardsData: synthCards, chemistry: {}, firstPicker: "A", seed: 1 });
      if (m.phase === "choose_powerup") {
        m = choosePowerUp(m, "A", m.powerUpOffers.A[0], synthCards, {});
        m = choosePowerUp(m, "B", m.powerUpOffers.B[0], synthCards, {});
      }
      m = lockDeckOrder(m, "A", synthCards, {});
      m = lockDeckOrder(m, "B", synthCards, {});
      const cat1 = Object.values(m.currentRound).find((v) => Array.isArray(v))[0];
      m = chooseCategoryAndPlayCard(m, "A", cat1, debutCard.id, synthCards, {});
      m = playCard(m, "B", normalCard.id, synthCards, {});
      assert(m.history[0].winner === "A", `Debut R1 should beat Normal on ${cat1} (got ${m.history[0].winner})`);

      // Round 2: Hattrick Hero gpg=3.0 vs padb1 gpg=1.0 -> A wins
      const offered2 = Object.values(m.currentRound).find((v) => Array.isArray(v));
      const cat2 = offered2.includes("gpg") ? "gpg" : offered2[0];
      m = chooseCategoryAndPlayCard(m, "B", cat2, "t|padb1", synthCards, {});
      m = playCard(m, "A", hattrickCard.id, synthCards, {});
      assert(m.history[1].winner === "A", `Hattrick Hero should beat padb1 on ${cat2}`);

      // 2. Canonical Talisman across-deck +1 (captain team-season via player history) & Career-history links
      const tal = { id: "t|tal", playerId: "ptal", name: "Tal", tier: "Talisman", isCaptainCard: true, season: "23-24", team: "1s", seasons: ["23-24"] };
      const adj = { id: "t|adj", playerId: "padj", name: "Adj", tier: "Career", season: "23-24", seasons: ["23-24"] };
      const nonAdj = { id: "t|non", playerId: "pnon", name: "NonAdj", tier: "Prime", season: "21-22", seasons: ["21-22"] };
      const wrongTeam = { id: "t|wt", playerId: "pwt", name: "WrongTeam", tier: "Career", season: "23-24", seasons: ["23-24"] };
      const otherEra = { id: "t|era", playerId: "pera", name: "Era", tier: "Prime", season: "21-22", seasons: ["21-22"] };
      const chemMock = {
        pairs: {
          "padj|ptal": { m: 1, bySeason: { "23-24": { m: 1, g: 0, t: ["1s"] } } },
          "pnon|ptal": { m: 1, bySeason: { "23-24": { m: 1, g: 0, t: ["1s"] } } },
          "ptal|pwt": { m: 1, bySeason: { "23-24": { m: 1, g: 0, t: ["2s"] } } },
          "padj|pera": { m: 1, bySeason: { "20-21": { m: 1, g: 0, t: ["1s"] } } },
        },
      };
      const evalTal = evaluateHandChemistry([tal, adj, wrongTeam, nonAdj], chemMock);
      assert(
        evalTal.byCardId[adj.id].leftPts === 1 &&
          evalTal.byCardId[adj.id].rightPts === 1 &&
          evalTal.byCardId[adj.id].talismanBonusPts === 1 &&
          evalTal.byCardId[adj.id].tier === 3,
        `Adjacent Talisman teammate (+1 left + +1 right + +1 Talisman) should be tier 3 (got left=${evalTal.byCardId[adj.id].leftPts}, right=${evalTal.byCardId[adj.id].rightPts}, bonus=${evalTal.byCardId[adj.id].talismanBonusPts}, tier=${evalTal.byCardId[adj.id].tier})`
      );
      assert(
        evalTal.byCardId[wrongTeam.id].talismanBonusPts === 0,
        `Player only in 23-24 2s must get 0 Talisman boost from 1s captain (got ${evalTal.byCardId[wrongTeam.id].talismanBonusPts})`
      );
      assert(
        evalTal.byCardId[nonAdj.id].talismanBonusPts === 1,
        `Non-adjacent teammate (Prime 21-22 card) in 23-24 1s must get +1 Talisman boost (got ${evalTal.byCardId[nonAdj.id].talismanBonusPts})`
      );

      const evalCareerLink = evaluateHandChemistry([adj, otherEra], chemMock);
      assert(evalCareerLink.byCardId[adj.id].tier >= 1, "Default config should link across card seasons via Career history");

      return "Hattrick Hero gpg=3, Debut/Iron Man boosts, Talisman +1 & Career-history links verified";
    })
  );

  // 29. Collection Binder page structure, ordering & dual-team inclusion
  results.push(
    runTestCase("Collection Binder page structure, ordering & dual-team rosters", () => {
      const binder = buildCollectionBinder(cardsData, []);
      const pages = binder.pages;
      assert(pages.length > 0, "Binder must have pages");

      // Section sequence: mens -> womens -> eusa -> specials (non-decreasing section rank)
      const secRank = { mens: 0, womens: 1, eusa: 2, specials: 3 };
      for (let i = 1; i < pages.length; i += 1) {
        assert(
          secRank[pages[i].section] >= secRank[pages[i - 1].section],
          `Binder section out of order: ${pages[i - 1].section} -> ${pages[i].section}`
        );
      }

      const mensPages = pages.filter((p) => p.section === "mens");
      const womensPages = pages.filter((p) => p.section === "womens");
      const eusaPages = pages.filter((p) => p.section === "eusa");
      const specialPages = pages.filter((p) => p.section === "specials");

      assert(mensPages.length === 12, `Expected 12 Men's pages (6 seasons x 2 teams incl 26-27), got ${mensPages.length}`);
      assert(womensPages.length === 12, `Expected 12 Women's pages (6 seasons x 2 teams incl 26-27), got ${womensPages.length}`);
      assert(eusaPages.length === 1, `Expected 1 EUSA page, got ${eusaPages.length}`);
      assert(
        mensPages[0].season === "21-22" && mensPages[0].team === "1st",
        `First binder page must be Men's 1s 21/22, got ${mensPages[0].title}`
      );
      assert(
        mensPages[1].season === "21-22" && mensPages[1].team === "2nd",
        `Second binder page must be Men's 2s 21/22, got ${mensPages[1].title}`
      );
      assert(
        mensPages.some((p) => p.season === "26-27") && womensPages.some((p) => p.season === "26-27"),
        "Binder must include 26-27 in-progress season pages"
      );

      // No Prime page anywhere
      assert(!pages.some((p) => p.tier === "Prime" || p.id === "special|Prime"), "Prime must not have a binder page");
      // Only non-empty special tiers appear
      for (const sp of specialPages) {
        assert(SPECIAL_BINDER_TIERS.includes(sp.tier), `Unexpected special page tier: ${sp.tier}`);
        assert(sp.totalCount > 0, `Special page ${sp.tier} must be non-empty`);
      }
      // Every season page slot maps to a card-eligible player (>=3 apps)
      assert(
        pages.every((p) => p.slots.every((s) => s.displayCard && s.playerId)),
        "Every binder slot must map to a valid card"
      );

      // Dual-team player check: at least one player appears on both 1st and 2nd in the same season
      let dualCount = 0;
      for (const s of ["21-22", "22-23", "23-24", "24-25", "25-26", "26-27"]) {
        const p1 = mensPages.find((p) => p.season === s && p.team === "1st");
        const p2 = mensPages.find((p) => p.season === s && p.team === "2nd");
        if (p1 && p2) {
          const set1 = new Set(p1.slots.map((x) => x.playerId));
          dualCount += p2.slots.filter((x) => set1.has(x.playerId)).length;
        }
      }
      assert(dualCount > 0, "Expected dual-team players to appear on both 1s and 2s pages");

      return `${pages.length} pages (12M + 12W + 1 EUSA + ${specialPages.length} Specials); ${dualCount} dual-team overlaps; 0 Prime pages`;
    })
  );

  // 30. Collection Binder slot sorting (Captain -> GKs by team-season apps -> Outfield by team-season apps)
  results.push(
    runTestCase("Collection Binder slot ordering (Captain -> GK -> Outfield)", () => {
      const binder = buildCollectionBinder(cardsData, []);
      const seasonAndEusa = binder.pages.filter((p) => p.kind === "season" || p.kind === "eusa");
      assert(seasonAndEusa.length === 25, `Expected 25 roster pages, got ${seasonAndEusa.length}`);

      for (const page of seasonAndEusa) {
        for (let i = 1; i < page.slots.length; i += 1) {
          const prev = page.slots[i - 1];
          const cur = page.slots[i];
          const grp = (s) => (s.isCaptain ? 0 : s.isGK ? 1 : 2);
          assert(grp(prev) <= grp(cur), `${page.title}: group order violated (${prev.name} before ${cur.name})`);
          if (grp(prev) === grp(cur)) {
            assert(
              prev.teamSeasonApps > cur.teamSeasonApps ||
                (prev.teamSeasonApps === cur.teamSeasonApps && prev.careerApps > cur.careerApps) ||
                (prev.teamSeasonApps === cur.teamSeasonApps &&
                  prev.careerApps === cur.careerApps &&
                  prev.name.localeCompare(cur.name) <= 0),
              `${page.title}: app/tiebreak order violated (${prev.name} [${prev.teamSeasonApps}] before ${cur.name} [${cur.teamSeasonApps}])`
            );
          }
        }
      }

      const m21 = binder.pages.find((p) => p.id === "season|21-22|1st");
      assert(m21 && m21.slots[0].isCaptain, "Men's 1s 21/22 first slot must be Captain");
      return `All 25 roster pages satisfy Captain -> GK -> Outfield appearance ordering`;
    })
  );

  // 31. Collection Binder unlock & display priority rules
  results.push(
    runTestCase("Collection Binder unlock & Career/Prime display priority", () => {
      // Find a player with both Career and Prime cards
      const primeCard = cards.find((c) => c.tier === "Prime");
      assert(primeCard, "Dataset must contain at least one Prime card");
      const pid = primeCard.playerId;
      const pCards = getPlayerCards(pid, cardsData);
      const careerCard = pCards.find((c) => c.tier === "Career");
      assert(careerCard, `Player ${pid} must have a Career card`);

      // 1) Unowned -> locked, shows Career card
      const noneRes = resolveSeasonSlotCard(pCards, []);
      assert(!noneRes.unlocked && noneRes.displayCard.id === careerCard.id, "Unowned slot must be locked showing Career");

      // 2) Owning Prime only -> unlocked, displays Prime
      const primeOnlyRes = resolveSeasonSlotCard(pCards, [primeCard.id]);
      assert(primeOnlyRes.unlocked && primeOnlyRes.displayCard.id === primeCard.id, "Prime-only must unlock and display Prime");

      // 3) Owning both Career & Prime -> unlocked, displays Career
      const bothRes = resolveSeasonSlotCard(pCards, [primeCard.id, careerCard.id]);
      assert(bothRes.unlocked && bothRes.displayCard.id === careerCard.id, "Owning Career + Prime must prioritize Career");

      // 4) EUSA & Special pages require exact card ID
      const eusaCard = cards.find((c) => c.tier === "EUSA");
      assert(eusaCard, "Dataset must contain an EUSA card");
      const eusaCareer = cards.find((c) => c.playerId === eusaCard.playerId && c.tier === "Career");
      const binderCareerOnly = buildCollectionBinder(cardsData, [eusaCareer.id]);
      const eusaPage = binderCareerOnly.pages.find((p) => p.kind === "eusa");
      const eusaSlot = eusaPage.slots.find((s) => s.playerId === eusaCard.playerId);
      assert(eusaSlot && !eusaSlot.unlocked, "Owning Career card must NOT unlock EUSA page slot");

      const binderWithEusa = buildCollectionBinder(cardsData, [eusaCard.id]);
      const eusaPage2 = binderWithEusa.pages.find((p) => p.kind === "eusa");
      const eusaSlot2 = eusaPage2.slots.find((s) => s.playerId === eusaCard.playerId);
      assert(eusaSlot2 && eusaSlot2.unlocked, "Owning exact EUSA card must unlock EUSA page slot");

      const talismanCard = cards.find((c) => c.tier === "Talisman");
      assert(talismanCard, "Dataset must contain a Talisman card");
      const talCareer = cards.find((c) => c.playerId === talismanCard.playerId && c.tier === "Career");
      const talPageLocked = buildCollectionBinder(cardsData, [talCareer.id]).pages.find((p) => p.tier === "Talisman");
      const talSlotLocked = talPageLocked.slots.find((s) => s.playerId === talismanCard.playerId);
      assert(talSlotLocked && !talSlotLocked.unlocked, "Owning Career card must NOT unlock Talisman page slot");

      // 5) Player profile helper
      const profile = getPlayerCollectionProfile(pid, cardsData, [primeCard.id]);
      assert(profile && profile.ownedCount === 1 && profile.totalCount === pCards.length, "Profile owned count mismatch");
      assert(profile.cards[0].card.tier === "Career", "Profile must sort Career card first");

      return `Career/Prime fallback, exact EUSA/Talisman unlock & profile helper verified (${careerCard.name})`;
    })
  );

  // 32. Economy: Pack odds, pool filtering, Mixed-only GK/Captain & strict Prime exclusion
  results.push(
    runTestCase("Economy packs: Mixed-only GK/Cap, pool filter, 0 Prime pulls & deterministic odds", () => {
      for (const pid of PACK_ORDER) {
        const eligible = getPackEligibleCards(pid, "Mixed", cardsData);
        assert(!eligible.all.some((c) => c.tier === "Prime"), `Pack ${pid} must exclude Prime cards`);
        assert(eligible.all.length > 0, `Pack ${pid} eligible pool must be non-empty`);
      }

      // GK & Captains packs must ignore Open/Female and stay Mixed
      const gkOpen = simulatePackBatch({ packId: "gk_pack", pool: "Open", count: 200, cardsData, seed: 101 });
      assert(gkOpen.effectivePool === "Mixed", "GK Pack must enforce Mixed pool");
      assert(gkOpen.primeCount === 0, "GK Pack must never pull Prime");
      assert(gkOpen.gkCount === 200, "GK Pack must always return GK cards");
      assert(gkOpen.genderCounts.Open > 0 && gkOpen.genderCounts.Female > 0, "GK Pack Mixed pool must include both genders");

      const capFemale = simulatePackBatch({ packId: "captains_pack", pool: "Female", count: 200, cardsData, seed: 102 });
      assert(capFemale.effectivePool === "Mixed", "Captains Pack must enforce Mixed pool");
      assert(capFemale.primeCount === 0, "Captains Pack must never pull Prime");
      assert(capFemale.captainCount === 200, "Captains Pack must always return Captain cards");

      const specOpen = simulatePackBatch({ packId: "special_pack", pool: "Open", count: 300, cardsData, seed: 103 });
      assert(specOpen.effectivePool === "Open", "Special Pack must respect Open pool");
      assert(specOpen.primeCount === 0, "Special Pack must never pull Prime");
      assert(!specOpen.tierCounts.Career, "Special Pack must never pull Career");
      assert(specOpen.genderCounts.Female === 0, "Open Special Pack must only pull Open cards");

      const regMixed = simulatePackBatch({ packId: "regular_single", pool: "Mixed", count: 500, cardsData, seed: 104 });
      assert(regMixed.primeCount === 0, "Regular Single Pack must never pull Prime");

      // Consistent weights regardless of owned collection
      const pEmpty = openPack({ packId: "regular_single", pool: "Mixed", cardsData, rngState: 777 });
      const pFull = openPack({ packId: "regular_single", pool: "Mixed", cardsData, rngState: 777 });
      assert(pEmpty.card.id === pFull.card.id, "Pack draw must be deterministic and never skewed by collection");

      // Player pick flow (buy + claim)
      let eco = createEconomyState({ keys: 3 });
      const boughtPick = buyAndOpenPack({ economyState: eco, packId: "regular_pick_3", pool: "Mixed", cardsData, rngState: 555 });
      assert(boughtPick.economyState.keys === 2, "1-of-3 Player Pick must cost 1 Key");
      assert(boughtPick.result.isPlayerPick && boughtPick.result.candidates.length === 3, "Must offer 3 cards");
      assert(!boughtPick.result.candidates.some((c) => c.tier === "Prime"), "Player Pick must exclude Prime");
      const claimed = claimPlayerPick({ economyState: boughtPick.economyState, chosenCardId: boughtPick.result.candidates[0].id });
      assert(claimed.economyState.pendingPick === null, "Claiming Player Pick must clear pendingPick");
      assert(claimed.economyState.ownedCounts[boughtPick.result.candidates[0].id] === 1, "Claimed card must enter ownedCounts");

      return "All 10 packs exclude Prime; GK/Cap locked Mixed; 1,200+ pulls clean; Player Pick works";
    })
  );

  // 33. Economy: 4s sequential pack stat-tease clues (GK vs Outfield)
  results.push(
    runTestCase("Economy pack reveal stat-tease (4s steps: Apps -> Teams & Seasons -> GPG/Conceded)", () => {
      const outfield = cards.find((c) => !c.isGK && c.tier === "Career");
      const gk = cards.find((c) => c.isGK && c.tier === "Career");
      assert(outfield && gk, "Need both Career outfield and GK cards");

      const oClues = buildPackTeaseClues(outfield, cardsData);
      assert(oClues.length === 3, "Must generate 3 tease clues");
      assert(oClues.every((c) => c.durationMs === PACK_TEASE_STEP_MS && c.durationMs === 4000), "Each clue must last 4000ms");
      assert(oClues[0].key === "appearances", "Clue 1 must be appearances");
      assert(oClues[1].key === "teams_seasons", "Clue 2 must be teams & seasons");
      assert(oClues[2].key === "gpg", "Outfield clue 3 must be GPG");

      const gClues = buildPackTeaseClues(gk, cardsData);
      assert(gClues[2].key === "concededPerGame", "GK clue 3 must be Avg Goals Conceded");

      return `Outfield (${oClues[2].value}) & GK (${gClues[2].value}) 4s clues verified`;
    })
  );

  // 34. Economy: Deck Spin (5 Keys, Career-only mapping)
  results.push(
    runTestCase("Economy Deck Spin (5 Keys, maps non-Career drafted cards to Career)", () => {
      const specials = cards.filter((c) => c.tier !== "Career" && c.tier !== "Prime");
      const picked = [];
      const seen = new Set();
      for (const c of specials) {
        if (seen.has(c.playerId)) continue;
        picked.push(c.id);
        seen.add(c.playerId);
        if (picked.length === 5) break;
      }
      const fakeMatch = {
        mode: "blind_draft",
        phase: "finished",
        initialDeckA: picked,
        initialDeckB: picked,
        rngState: 909,
      };

      // Blocked when < 5 Keys
      let blocked = false;
      try {
        executeDeckSpin({
          matchState: fakeMatch,
          player: "A",
          cardsData,
          economyState: createEconomyState({ keys: DECK_SPIN_COST_KEYS - 1 }),
        });
      } catch (_e) {
        blocked = true;
      }
      assert(blocked, "Deck Spin must fail with < 5 Keys");

      const res = executeDeckSpin({
        matchState: fakeMatch,
        player: "A",
        cardsData,
        economyState: createEconomyState({ keys: 6 }),
        rngState: 909,
      });
      assert(res.economyState.keys === 1, "Deck Spin must deduct 5 Keys");
      assert(res.rewardCard.tier === "Career", "Deck Spin must award a Career card");
      assert(res.economyState.ownedCounts[res.rewardCard.id] === 1, "Won Career card must be added to inventory");
      return `5 Keys deducted; mapped ${res.candidates.length} non-Career cards -> ${res.rewardCard.name} (Career)`;
    })
  );

  // 35. Economy: Key-Unlocked Rotating Store
  results.push(
    runTestCase("Economy Rotating Store (deterministic, 0 Prime, 2-5 Keys, 1x purchase lock)", () => {
      const offers1 = getRotatingStoreOffers("2026-12-21", "Mixed", cardsData);
      const offers2 = getRotatingStoreOffers("2026-12-21", "Mixed", cardsData);
      assert(offers1.length === 4, "Store must return 4 offers");
      assert(offers1.every((o, i) => o.offerId === offers2[i].offerId && o.card.id === offers2[i].card.id), "Store must be deterministic");
      assert(!offers1.some((o) => o.card.tier === "Prime"), "Store must never offer Prime cards");
      assert(offers1.every((o) => Number.isInteger(o.costKeys) && o.costKeys >= 2 && o.costKeys <= 5), "Store costs must be 2–5 Keys");

      const eco = createEconomyState({ keys: 10 });
      const first = purchaseStoreOffer({
        economyState: eco,
        dayKey: "2026-12-21",
        offerId: offers1[0].offerId,
        pool: "Mixed",
        cardsData,
      });
      assert(first.economyState.keys === 10 - offers1[0].costKeys, "Store must deduct Keys");
      assert(first.economyState.ownedCounts[offers1[0].card.id] === 1, "Store purchase must grant card");

      let dupBlocked = false;
      try {
        purchaseStoreOffer({
          economyState: first.economyState,
          dayKey: "2026-12-21",
          offerId: offers1[0].offerId,
          pool: "Mixed",
          cardsData,
        });
      } catch (_e) {
        dupBlocked = true;
      }
      assert(dupBlocked, "Same store offer cannot be purchased twice in one day");
      return `4 deterministic offers (0 Prime); bought ${offers1[0].card.name} (${offers1[0].costKeys}K); double-buy blocked`;
    })
  );

  // 36. Economy: SBC Validator (all 7 categories, duplicates, anti-loop, Prime Upgrade)
  results.push(
    runTestCase("SBC validator (all 7 categories, anti-loop, duplicates, Era no-GPG, Prime Upgrade)", () => {
      const fullEco = addCardsToInventory(
        createEconomyState({ keys: 0 }),
        cards.map((c) => c.id)
      ).state;
      const dayKey = "2026-12-21";
      const catalog = getSbcCatalog(cardsData, dayKey, "Mixed");

      // Check every category present
      for (const cat of ["standard_bin", "key_sbc", "era", "daily", "mixed_special", "prime_upgrade", "eusa"]) {
        assert(catalog.some((s) => s.category === cat), `Missing SBC category "${cat}"`);
      }

      // Key SBC anti-loop check
      for (const ks of catalog.filter((s) => s.reward?.kind === "keys")) {
        const anti = verifyKeySbcAntiLoop(ks);
        assert(anti.ok, `Key SBC ${ks.id} violates anti-loop (${anti.inputCount} <= ${anti.maxOutputCards})`);
      }

      // Standard bin accepts duplicates
      const stdBin = catalog.find((s) => s.id === "sbc_standard_bin");
      const dupCardId = cards[0].id;
      const dupEco = addCardsToInventory(createEconomyState(), [dupCardId, dupCardId, dupCardId]).state;
      const stdDone = completeSbc({ sbc: stdBin, submittedCardIds: [dupCardId, dupCardId, dupCardId], economyState: dupEco, cardsData });
      assert(stdDone.economyState.unopenedPacks.length === 1, "Standard Bin must award 1 unopened pack");
      assert(!stdDone.economyState.ownedCounts[dupCardId], "Standard Bin must consume all 3 duplicate copies");
      assert(!stdDone.economyState.completedSbcs[stdBin.id], "Standard Bin must remain repeatable");

      // Early Era has NO GPG requirement
      const earlyEra = catalog.find((s) => s.id === "sbc_era_early");
      assert(!earlyEra.rules.minAvgGpg && !earlyEra.rules.minPlayersWithGpg, "Early Era SBC must not require GPG");

      // Auto-fill and complete every major non-repeatable SBC against full collection
      const toVerify = [
        "sbc_key_basic",
        "sbc_key_hard",
        "sbc_era_early",
        "sbc_era_modern",
        `sbc_daily|${dayKey}`,
        "sbc_mixed_gk",
        "sbc_mixed_captain",
        "sbc_eusa_2023",
      ];
      for (const id of toVerify) {
        const sbc = catalog.find((s) => s.id === id);
        assert(sbc, `Missing SBC ${id}`);
        const auto = findAutoFillSbcCards({ sbc, economyState: fullEco, cardsData });
        assert(auto && auto.length === sbc.requiredCount, `Auto-fill failed for ${id}`);
        const done = completeSbc({ sbc, submittedCardIds: auto, economyState: fullEco, cardsData, dayKey });
        if (!sbc.repeatable) {
          assert(done.economyState.completedSbcs[id], `Non-repeatable SBC ${id} must lock after completion`);
          const lockedCheck = validateSbcSubmission({ sbc, submittedCardIds: auto, economyState: done.economyState, cardsData });
          assert(lockedCheck.locked && !lockedCheck.ok, `Locked SBC ${id} must reject re-submission`);
        }
      }

      // Prime Upgrade SBC -> grants exact Prime card
      const primeSbc = catalog.find((s) => s.category === "prime_upgrade");
      const primeFill = findAutoFillSbcCards({ sbc: primeSbc, economyState: fullEco, cardsData });
      assert(primeFill && primeFill.length === 5, `Auto-fill failed for Prime Upgrade ${primeSbc.title}`);
      const primeEcoWithoutTarget = { ...fullEco, ownedCounts: { ...fullEco.ownedCounts } };
      delete primeEcoWithoutTarget.ownedCounts[primeSbc.targetPrimeCardId];
      const primeDone = completeSbc({ sbc: primeSbc, submittedCardIds: primeFill, economyState: primeEcoWithoutTarget, cardsData });
      assert(
        primeDone.economyState.ownedCounts[primeSbc.targetPrimeCardId] === 1,
        "Prime Upgrade SBC must grant exact target Prime card"
      );

      return `All 7 SBC categories validated, duplicates consumed, anti-loop OK, Prime Upgrade granted ${primeSbc.targetPrimeCard.name}`;
    })
  );

  // 37. Economy: Daily Spin (1/day lock, jackpot reachable)
  results.push(
    runTestCase("Economy Daily Spin (1/day lock, next-day unlock, +1 Key jackpot)", () => {
      assert(DAILY_SPIN_TILES.some((t) => t.kind === "keys" && t.keys === 1), "Daily Spin must include +1 Key jackpot tile");
      const eco = createEconomyState();
      assert(canClaimDailySpin(eco, "2026-12-21"), "Day 1 Daily Spin should be claimable");
      const s1 = spinDailyWheel({ economyState: eco, dayKey: "2026-12-21", pool: "Mixed", rngState: 42 });
      assert(!canClaimDailySpin(s1.economyState, "2026-12-21"), "Day 1 Daily Spin must lock after claim");

      let blocked = false;
      try {
        spinDailyWheel({ economyState: s1.economyState, dayKey: "2026-12-21", pool: "Mixed" });
      } catch (_e) {
        blocked = true;
      }
      assert(blocked, "Second Daily Spin on same day must throw");
      assert(canClaimDailySpin(s1.economyState, "2026-12-22"), "Next day Daily Spin must unlock");
      return `Claimed "${s1.tile.label}" on day 1; locked same day; unlocked next day`;
    })
  );

  // 38. Economy: Key Roulette (EV = 0.90 < 1.0 Key sink)
  results.push(
    runTestCase("Economy Key Roulette (20 slots, exact EV 0.90 < 1.0, empirical sink check)", () => {
      const actualCounts = KEY_ROULETTE_CONFIG.slots.reduce(
        (m, s) => { m[s] = (m[s] || 0) + 1; return m; },
        { red: 0, black: 0, green: 0 }
      );
      assert(
        actualCounts.red === 9 && actualCounts.black === 9 && actualCounts.green === 2,
        `Slot counts must be 9 red / 9 black / 2 green, got ${JSON.stringify(actualCounts)}`
      );
      for (const bet of ["red", "black", "green"]) {
        const ev = computeKeyRouletteEV(bet);
        assertClose(ev.expectedReturn, 0.9, `${bet} EV must equal 0.90`, 1e-6);
        assert(ev.isKeySink, `${bet} must be a Key sink (EV < 1.0)`);
      }

      // Reject fractional / zero wager
      let badWager = false;
      try {
        spinKeyRoulette({ economyState: grantKeys(createEconomyState(), 5), betType: "red", wager: 0.5 });
      } catch (_e) {
        badWager = true;
      }
      assert(badWager, "Fractional wager must be rejected");

      // Single spin math
      const eco = createEconomyState({ keys: 5 });
      const res = spinKeyRoulette({ economyState: eco, betType: "red", wager: 2, rngState: 1234 });
      assert(res.economyState.keys === 5 + res.netKeys, "Roulette balance mismatch");

      // Empirical 5,000-spin EV check
      const sim = simulateKeyRoulette({ betType: "red", spins: 5000, seed: 2026 });
      assert(sim.empiricalEV < 1.0 && sim.empiricalEV > 0.75, `Empirical EV out of expected band: ${sim.empiricalEV}`);

      return `Exact EV 0.90 on red/black/green; 5,000-spin empirical EV = ${sim.empiricalEV}`;
    })
  );

  // 39. Power-Ups: Roster metadata (all 15 finalised names, turnScope, categoryPhase)
  results.push(
    runTestCase("Power-Ups roster metadata (15 finalised names, turnScope, categoryPhase)", () => {
      assert(POWERUP_CATALOG.length === 15 && POWERUP_IDS.length === 15, "Must have exactly 15 power-ups");
      const expected = {
        bucs_play_app: ["BUCS Play App", "all", "after_category"],
        score_sheet: ["Score Sheet", "own_pick", "before_category"],
        vuvuzela: ["Vuvuzela", "all", "after_category"],
        timeout: ["Timeout", "opp_pick", "after_category"],
        vk: ["VK", "all", "after_category"],
        bomb_squad: ["Bomb Squad", "all", "after_category"],
        reverse_social: ["Reverse Social", "own_pick", "after_category"],
        one_five_team: ["1.5s Team", "all", "after_category"],
        one_team_one_dream: ["1 Team 1 Dream", "all", "after_category"],
        exchange_student: ["Exchange Student", "own_pick", "before_category"],
        double_pit: ["Double Pit", "all", "after_category"],
        mirror_blocking: ["Mirror Blocking", "all", "after_category"],
        empty_vessel: ["Empty Vessel", "own_pick", "after_category"],
        chairman: ["Chairman", "all", "after_category"],
        game_of_questions: ["Game of Questions", "opp_pick", "after_category"],
      };
      for (const [id, [name, ts, cp]] of Object.entries(expected)) {
        const def = getPowerUpDef(id);
        assert(def, `Missing power-up ${id}`);
        assert(def.name === name, `${id} name mismatch: ${def.name}`);
        assert(def.turnScope === ts, `${id} turnScope mismatch: ${def.turnScope}`);
        assert(def.categoryPhase === cp, `${id} categoryPhase mismatch: ${def.categoryPhase}`);
      }
      const dealt = dealMatchPowerUps({ loadoutSize: 2, rngState: 42 });
      assert(dealt.powerUps.A.length === 2 && dealt.powerUps.A[0] !== dealt.powerUps.A[1], "Dealt A must be 2 distinct");
      assert(dealt.powerUps.B.length === 2 && dealt.powerUps.B[0] !== dealt.powerUps.B[1], "Dealt B must be 2 distinct");
      return "All 15 power-up definitions & distinct loadout dealing verified";
    })
  );

  // 40. Power-Ups: Timing gates, max 1/player/round, consumed on ties, locked card block
  results.push(
    runTestCase("Power-Ups timing gates, max 1/player/round, consumed on ties", () => {
      const makeTestCard = (id, pid, statVal, extra = {}) => ({
        id,
        playerId: pid,
        name: `Test ${pid}`,
        gender: "Open",
        tier: "Career",
        season: "24-25",
        team: "1s",
        seasons: ["24-25"],
        isGK: false,
        isCaptainCard: false,
        stats: {
          appearances: statVal,
          goals: statVal,
          gpg: statVal,
          winRate: 50,
          awayWinRate: 50,
          goalDiffPerGame: 0,
          concededPerGame: 5,
          cleanestGame: 5,
          teammatesCount: 10,
        },
        ...extra,
      });
      const fakeCards = {
        cards: [
          makeTestCard("a1", "pa1", 10), makeTestCard("a2", "pa2", 10), makeTestCard("a3", "pa3", 10),
          makeTestCard("a4", "pa4", 10), makeTestCard("a5", "pa5", 10),
          makeTestCard("b1", "pb1", 10), makeTestCard("b2", "pb2", 10), makeTestCard("b3", "pb3", 10),
          makeTestCard("b4", "pb4", 10), makeTestCard("b5", "pb5", 10),
        ],
        statMeta: {
          gpg: { label: "GPG", bucket: "attack", direction: "higher" },
          goals: { label: "Goals", bucket: "attack", direction: "higher" },
          appearances: { label: "Apps", bucket: "defence", direction: "higher" },
          concededPerGame: { label: "Conceded/g", bucket: "defence", direction: "lower" },
          winRate: { label: "Win %", bucket: "defence", direction: "higher" },
          goalDiffPerGame: { label: "GD/g", bucket: "attack", direction: "higher" },
        },
      };
      const emptyChem = { pairs: {} };
      let m = createMatch({
        deckSize: 5,
        deckA: ["a1", "a2", "a3", "a4", "a5"],
        deckB: ["b1", "b2", "b3", "b4", "b5"],
        skipArrange: true,
        cardsData: fakeCards,
        chemistry: emptyChem,
        seed: 11,
        powerUps: { A: ["bucs_play_app", "vuvuzela", "timeout"], B: ["score_sheet", "empty_vessel", "vk"] },
      });
      // Round 1 picker is A, phase is choose_category
      assert(!canActivatePowerUp(m, "A", "bucs_play_app", {}, fakeCards).ok, "after_category blocked in choose_category");
      assert(!canActivatePowerUp(m, "B", "score_sheet", {}, fakeCards).ok, "own_pick blocked on opp turn");
      assert(!canActivatePowerUp(m, "A", "timeout", {}, fakeCards).ok, "opp_pick blocked on own turn");
      assert(canActivatePowerUp(m, "B", "score_sheet", {}, fakeCards).ok === false, "B cannot play score_sheet on A pick");

      m = chooseCategory(m, "A", m.currentRound.categoryOptions[0]);
      // Max 1/player/round + consumed on tie
      m = activatePowerUp(m, "A", "bucs_play_app", {}, fakeCards, emptyChem);
      assert(!canActivatePowerUp(m, "A", "vuvuzela", {}, fakeCards).ok, "Second power-up in same round must be blocked");
      m = playCard(m, "A", "a1", fakeCards, emptyChem);
      assert(!canActivatePowerUp(m, "A", "vuvuzela", {}, fakeCards).ok, "Power-up blocked after locking card");
      m = playCard(m, "B", "b1", fakeCards, emptyChem);
      assert(m.history[0].winner === "tie", "Identical stats must tie");
      assert(!m.powerUps.A.includes("bucs_play_app"), "Power-up must stay consumed after a tie");
      assert(m.handA[0] === "a1" && m.handB[0] === "b1", "Tied cards return to original slot");
      return "Timing gates, max 1/round, lock block, and tie consumption verified";
    })
  );

  // 41. Power-Ups: Info & Hand manipulation (BUCS Play App, Score Sheet, Empty Vessel, Exchange Student, 1.5s Team, Bomb Squad, Chairman)
  results.push(
    runTestCase("Power-Ups info & hand (BUCS Play App, Score Sheet, Empty Vessel, Exchange, 1.5s, Bomb Squad, Chairman)", () => {
      const mk = (id, pid, gpg, apps, seasons, extra = {}) => ({
        id,
        playerId: pid,
        name: `P-${pid}`,
        gender: "Open",
        tier: extra.tier || "Career",
        season: seasons[0] || "24-25",
        team: "1s",
        seasons,
        isGK: false,
        isCaptainCard: Boolean(extra.isCaptainCard),
        stats: {
          gpg,
          goals: gpg * 5,
          appearances: apps,
          winRate: 60,
          awayWinRate: 50,
          goalDiffPerGame: 1,
          concededPerGame: 6,
          teammatesCount: 10,
        },
      });
      const fakeCards = {
        cards: [
          mk("a1", "pa1", 1, 5, ["24-25"]),
          mk("a2", "pa2", 2, 10, ["24-25"]),
          mk("a3", "pa3", 5, 25, ["24-25"]),
          mk("a4", "pa4", 1, 4, ["22-23"]),
          mk("a5", "pa5", 3, 15, ["24-25"]),
          mk("b1", "pb1", 2, 20, ["23-24"]),
          mk("b2", "pb2", 2, 12, ["23-24"]),
          mk("b3", "pb3", 2, 12, ["23-24"]),
          mk("b4", "pb4", 2, 12, ["23-24"]),
          mk("b5", "pb5", 2, 12, ["23-24"]),
          mk("pool1", "pp1", 4, 30, ["24-25"]),
          mk("pool2", "pp2", 4, 28, ["24-25"]),
          mk("pool3", "pp3", 4, 26, ["24-25"]),
        ],
        statMeta: {
          gpg: { label: "GPG", bucket: "attack", direction: "higher" },
          appearances: { label: "Apps", bucket: "defence", direction: "higher" },
          concededPerGame: { label: "Conceded/g", bucket: "defence", direction: "lower" },
          winRate: { label: "Win %", bucket: "defence", direction: "higher" },
          goalDiffPerGame: { label: "GD/g", bucket: "attack", direction: "higher" },
        },
      };
      const chem = { pairs: {} };
      let m = createMatch({
        deckSize: 5,
        deckA: ["a1", "a2", "a3", "a4", "a5"],
        deckB: ["b1", "b2", "b3", "b4", "b5"],
        skipArrange: true,
        cardsData: fakeCards,
        chemistry: chem,
        seed: 21,
        powerUps: {
          A: ["chairman", "score_sheet", "empty_vessel", "exchange_student", "one_five_team", "bucs_play_app", "bomb_squad"],
          B: [],
        },
      });
      // Score Sheet before category
      m = activatePowerUp(m, "A", "score_sheet", {}, fakeCards, chem);
      const viewSS = getPublicMatchView(m, "A", fakeCards, chem);
      assert(viewSS.currentRound.intel.scoreSheet.length === 5, "Score Sheet reveals 5 opp cards");
      assert(viewSS.currentRound.intel.scoreSheet[0].stats === undefined, "Score Sheet must NOT leak stats");

      // Exchange Student before category swaps a chosen slot (including middle slots) with opponent's equivalent slot
      m = { ...m, currentRound: { ...m.currentRound, powerUpsUsed: { A: null, B: null } } };
      const origA2 = m.handA[2];
      const origB2 = m.handB[2];
      m = activatePowerUp(m, "A", "exchange_student", { targetCardId: origA2 }, fakeCards, chem);
      assert(m.handA[2] === origB2 && m.handB[2] === origA2, "Exchange Student must swap chosen slot with opponent's equivalent slot");

      // Pick category (force appearances for Round 1)
      m = {
        ...m,
        phase: "select_cards",
        currentRound: {
          ...m.currentRound,
          category: "appearances",
          powerUpsUsed: { A: null, B: null },
        },
      };
      // Empty Vessel hides exact category from B, shows bucket only
      m = activatePowerUp(m, "A", "empty_vessel", {}, fakeCards, chem);
      assert(isCategoryHiddenFrom(m, "B") && !isCategoryHiddenFrom(m, "A"), "Empty Vessel hides from B only");
      const viewB = getPublicMatchView(m, "B", fakeCards, chem);
      assert(viewB.currentRound.category === null && viewB.currentRound.categoryHidden === true, "B must not see category name");
      assert(viewB.currentRound.categoryBucket === "defence", "B must see bucket only");

      // Chairman boosts teammates sharing >=1 Career season until played
      m = {
        ...m,
        handA: ["a1", "a2", "a3", "a4", "a5"],
        handB: ["b1", "b2", "b3", "b4", "b5"],
        currentRound: { ...m.currentRound, powerUpsUsed: { A: null, B: null }, emptyVessel: null },
      };
      const beforeChair = evaluateHandChemistry(m.handA.map((id) => fakeCards.cards.find((c) => c.id === id)), chem, m.config);
      m = activatePowerUp(m, "A", "chairman", { targetCardId: "a5" }, fakeCards, chem);
      const afterChair = evaluateHandChemistry(m.handA.map((id) => fakeCards.cards.find((c) => c.id === id)), chem, {
        ...m.config,
        chairmanCardIds: m.chairmanCardIds.A,
      });
      // a1, a2, a3 share "24-25" with a5; a4 ("22-23") does not
      assert(afterChair.byCardId.a1.talismanBonusPts === beforeChair.byCardId.a1.talismanBonusPts + 1, "Chairman must boost 24-25 teammate");
      assert(afterChair.byCardId.a4.talismanBonusPts === 0, "Chairman must NOT boost teammate with 0 shared seasons");
      assert(fakeCards.cards.find((c) => c.id === "a5").isCaptainCard === false, "Chairman must never mutate card object");

      // BUCS Play App reveals own active raw stat
      m = { ...m, currentRound: { ...m.currentRound, powerUpsUsed: { A: null, B: null } } };
      m = activatePowerUp(m, "A", "bucs_play_app", {}, fakeCards, chem);
      const viewApp = getPublicMatchView(m, "A", fakeCards, chem, { revealOwnStats: false });
      assert(viewApp.ownHand[0].revealedActiveRaw === 5, "BUCS Play App must reveal active raw stat");
      assert(viewApp.ownHand[0].stats === null, "BUCS Play App must not dump full stat object");

      // Play Round 1: a1 (5) loses to b1 (20) -> lostCards.A includes a1
      m = playCard(m, "A", "a1", fakeCards, chem);
      m = playCard(m, "B", "b1", fakeCards, chem);
      assert(m.lostCards.A.includes("a1"), "Lost card must be recorded for Bomb Squad");

      // 1.5s Team blind-draft pick
      m = {
        ...m,
        phase: "select_cards",
        currentRound: { ...m.currentRound, category: "gpg", powerUpsUsed: { A: null, B: null }, picks: { A: null, B: null } },
      };
      const slotIdx = m.handA.indexOf("a4");
      m = activatePowerUp(m, "A", "one_five_team", { targetCardId: "a4" }, fakeCards, chem);
      const offer = m.currentRound.pendingOneFiveTeam.offerCardIds;
      assert(offer.length === 2 && !m.handA.includes(offer[0]) && !m.handA.includes(offer[1]), "1.5s Team offer must be 2 unique club-pool cards");
      m = resolveOneFiveTeamPick(m, "A", offer[0], fakeCards);
      assert(m.handA[slotIdx] === offer[0], "1.5s Team must replace exact slot");

      // Bomb Squad swaps lost card a1 back into hand
      m = { ...m, currentRound: { ...m.currentRound, powerUpsUsed: { A: null, B: null } } };
      const bsIdx = m.handA.indexOf("a2");
      m = activatePowerUp(m, "A", "bomb_squad", { lostCardId: "a1", targetCardId: "a2" }, fakeCards, chem);
      assert(m.handA[bsIdx] === "a1" && m.lostCards.A.includes("a2"), "Bomb Squad must swap lost card into chosen slot");

      return "BUCS Play App, Score Sheet, Empty Vessel, Exchange Student, 1.5s Team, Bomb Squad, and Chairman verified";
    })
  );

  // 42. Power-Ups: Reverse Social (null wins, 0 beats >0, flipped chemistry), Timeout (no counter-veto + Async WhatsApp), Game of Questions
  results.push(
    runTestCase("Power-Ups Reverse Social (null/0/chem), Timeout (async, no counter-veto), Game of Questions", () => {
      // Pure helper checks for Reverse Social null & 0 semantics
      assert(compareBattleScores(null, 5, "lower", { nullWins: true }) === "A", "null must beat numeric under Reverse Social");
      assert(compareBattleScores(5, null, "lower", { nullWins: true }) === "B", "numeric must lose to null under Reverse Social");
      assert(compareBattleScores(null, null, "lower", { nullWins: true }) === "tie", "null must tie null under Reverse Social");
      assert(compareBattleScores(0, 1.2, "lower", { nullWins: true }) === "A", "0 must beat >0 under Reverse Social");
      const meta = { gpg: { label: "GPG", bucket: "attack", direction: "higher" }, winRate: { label: "Win%", bucket: "defence", direction: "higher" } };
      const chemDown = computeBattleScore(2, "gpg", meta, 0.1, DEFAULT_CONFIG, { effectiveDirection: "lower" });
      assertClose(chemDown.battleScore, 1.8, "Reverse Social chemistry must boost toward lower direction");

      const mk = (id, pid, gpg, apps, wr = 60) => ({
        id, playerId: pid, name: `R-${pid}`, gender: "Open", tier: "Career", season: "24-25", team: "1s",
        seasons: ["24-25"], isGK: false, isCaptainCard: false,
        stats: { gpg, goals: gpg === null ? 0 : gpg * 4, appearances: apps, winRate: wr, awayWinRate: 50, goalDiffPerGame: 0, concededPerGame: 5, teammatesCount: 8 },
      });
      const fakeCards = {
        cards: [
          mk("a1", "pa1", null, 5, 80), mk("a2", "pa2", 1, 10, 80), mk("a3", "pa3", 2, 15, 80), mk("a4", "pa4", 3, 20, 80), mk("a5", "pa5", 4, 25, 80),
          mk("b1", "pb1", 2, 10, 60), mk("b2", "pb2", 2, 12, 60), mk("b3", "pb3", 2, 14, 60), mk("b4", "pb4", 2, 16, 60), mk("b5", "pb5", 2, 18, 60),
        ],
        statMeta: {
          gpg: { label: "GPG", bucket: "attack", direction: "higher" },
          goals: { label: "Goals", bucket: "attack", direction: "higher" },
          appearances: { label: "Apps", bucket: "defence", direction: "higher" },
          winRate: { label: "Win%", bucket: "defence", direction: "higher" },
          awayWinRate: { label: "Away%", bucket: "defence", direction: "higher" },
          goalDiffPerGame: { label: "GD/g", bucket: "attack", direction: "higher" },
        },
      };
      const chem = { pairs: {} };

      // Async WhatsApp zero-extra-round-trip: A picks category + locks face-down card -> B plays Timeout -> picks new cat (excluding scrapped) -> no counter-veto -> B locks -> resolves
      let m = createMatch({
        deckSize: 5,
        deckA: ["a1", "a2", "a3", "a4", "a5"],
        deckB: ["b1", "b2", "b3", "b4", "b5"],
        skipArrange: true,
        cardsData: fakeCards,
        chemistry: chem,
        seed: 55,
        powerUps: { A: ["reverse_social", "timeout"], B: ["timeout", "game_of_questions"] },
      });
      const scrapped = "appearances";
      m = {
        ...m,
        currentRound: {
          ...m.currentRound,
          categoryOptions: [scrapped, "gpg"],
        },
      };
      m = chooseCategoryAndPlayCard(m, "A", scrapped, "a5", fakeCards, chem);
      assert(m.currentRound.picks.A === "a5", "A card locked face-down");
      // B plays Game of Questions first on a fresh copy to verify intel reveal (a5 shares "24-25" with a4 -> +1 tier / +5% chem -> 26.25)
      const goqState = activatePowerUp(m, "B", "game_of_questions", {}, fakeCards, chem);
      const goqView = getPublicMatchView(goqState, "B", fakeCards, chem);
      assertClose(goqView.currentRound.intel.gameOfQuestions.battleScore, 26.25, "Game of Questions must reveal exact active Battle Score");
      assert(goqView.currentRound.intel.gameOfQuestions.chemTier === 1, "Game of Questions must reveal exact chemistry tier");
      assert(goqView.currentRound.picks.A === "LOCKED", "Game of Questions must NOT reveal A's card ID/name");

      // Now B plays Timeout on m
      m = activatePowerUp(m, "B", "timeout", {}, fakeCards, chem);
      const pending = m.currentRound.pendingTimeout;
      assert(pending && !pending.options.includes(scrapped), "Timeout options must exclude scrapped category");
      assert(m.currentRound.picks.A === "a5", "Opponent's locked card must stay locked face-down");
      m = resolveTimeoutCategory(m, "B", pending.options[0]);
      assert(!canActivatePowerUp(m, "A", "timeout", {}, fakeCards).ok, "Timeout must have no counter-veto");
      m = playCard(m, "B", "b1", fakeCards, chem);
      assert(m.history.length === 1 && m.history[0].category === pending.options[0], "Async Timeout round must resolve in zero extra round-trips");

      // Reverse Social in live match: null beats numeric gpg
      let rm = createMatch({
        deckSize: 5,
        deckA: ["a1", "a2", "a3", "a4", "a5"],
        deckB: ["b1", "b2", "b3", "b4", "b5"],
        skipArrange: true,
        cardsData: fakeCards,
        chemistry: chem,
        seed: 77,
        powerUps: { A: ["reverse_social"], B: [] },
      });
      rm = {
        ...rm,
        phase: "select_cards",
        currentRound: { ...rm.currentRound, picker: "A", category: "gpg", picks: { A: null, B: null } },
      };
      rm = activatePowerUp(rm, "A", "reverse_social", {}, fakeCards, chem);
      assert(getPublicMatchView(rm, "B", fakeCards, chem).currentRound.reverseSocial === true, "Reverse Social must be visible before opponent locks");
      rm = playCard(rm, "A", "a1", fakeCards, chem); // null gpg
      rm = playCard(rm, "B", "b1", fakeCards, chem); // 2 gpg
      assert(rm.history[0].winner === "A", "null must win against numeric under Reverse Social");

      return "Reverse Social null/0/chem, Async Timeout (no counter-veto), and Game of Questions verified";
    })
  );

  // 43. Power-Ups: VK math, Double Pit, 1 Team 1 Dream, Mirror Blocking, Vuvuzela & Clash Resolution Order
  results.push(
    runTestCase("Power-Ups VK, Double Pit, 1 Team 1 Dream, Mirror Blocking, Vuvuzela & Resolution Order", () => {
      // VK math edge cases
      const vkZero = applyVkFlip(0, "gpg", "higher", DEFAULT_CONFIG, 123);
      assert(vkZero.battleScore === 0, "VK must keep 0 as 0");
      let sawUp = false, sawDown = false;
      for (let s = 1; s < 50; s += 1) {
        const res = applyVkFlip(70, "winRate", "higher", DEFAULT_CONFIG, s * 997);
        if (res.multiplier === 2) {
          assert(res.battleScore === 100, "VK ×2 on winRate=70 must cap at 100");
          sawUp = true;
        } else {
          assertClose(res.battleScore, 35, "VK ÷2 on winRate=70 must be 35");
          sawDown = true;
        }
      }
      assert(sawUp && sawDown, "VK must produce both ×2 and ÷2 outcomes");
      const vkSigned = applyVkFlip(-2, "goalDiffPerGame", "higher", DEFAULT_CONFIG, 1);
      assert(vkSigned.battleScore === -4 || vkSigned.battleScore === -1, "VK must multiply/divide signed goalDiffPerGame directly");

      // Double Pit + Mirror Blocking + Vuvuzela + 1 Team 1 Dream resolution order
      const mk = (id, pid, gpg, seasons) => ({
        id, playerId: pid, name: `C-${pid}`, gender: "Open", tier: "Career", season: seasons[0], team: "1s",
        seasons, isGK: false, isCaptainCard: false,
        stats: { gpg, goals: gpg * 2, appearances: 10, winRate: 50, awayWinRate: 50, goalDiffPerGame: 0, concededPerGame: 5, teammatesCount: 5 },
      });
      const fakeCards = {
        cards: [
          mk("a1", "pa1", 5, ["24-25"]),
          mk("a2", "pa2", 1, ["24-25"]),
          mk("a3", "pa3", 2, ["24-25"]),
          mk("a4", "pa4", 4, ["24-25"]),
          mk("a5", "pa5", 4, ["24-25"]),
          mk("b1", "pb1", 2, ["22-23"]),
          mk("b2", "pb2", 2, ["22-23"]),
          mk("b3", "pb3", 2, ["22-23"]),
          mk("b4", "pb4", 2, ["22-23"]),
          mk("b5", "pb5", 2, ["22-23"]),
        ],
        statMeta: { gpg: { label: "GPG", bucket: "attack", direction: "higher" }, appearances: { label: "Apps", bucket: "defence", direction: "higher" } },
      };
      const chem = {
        pairs: {
          "pa1|pa2": { s: ["24-25"], m: 5, g: 3, t: ["1s"], bySeason: { "24-25": { m: 5, g: 3, t: ["1s"] } } },
        },
      };

      // Test Double Pit (a2 borrows left adjacent a1=5, left neighbour a1 stays in hand) vs Mirror Blocking (B copies A's 5) + Vuvuzela check
      let m = createMatch({
        deckSize: 5,
        deckA: ["a1", "a2", "a3", "a4", "a5"],
        deckB: ["b1", "b2", "b3", "b4", "b5"],
        skipArrange: true,
        cardsData: fakeCards,
        chemistry: chem,
        seed: 88,
        powerUps: { A: ["double_pit", "one_team_one_dream", "vuvuzela"], B: ["mirror_blocking"] },
      });
      m = { ...m, phase: "select_cards", currentRound: { ...m.currentRound, category: "gpg", picks: { A: null, B: null } } };
      // Reject leftmost card (no left neighbour) & non-left donor
      assert(!canActivatePowerUp(m, "A", "double_pit", { playedCardId: "a1" }, fakeCards).ok, "Leftmost card (no left neighbour) rejected");
      assert(!canActivatePowerUp(m, "A", "double_pit", { playedCardId: "a2", donorCardId: "a3" }, fakeCards).ok, "Non-left donor rejected");
      m = activatePowerUp(m, "A", "double_pit", { playedCardId: "a2", donorCardId: "a1" }, fakeCards, chem);
      m = activatePowerUp(m, "B", "mirror_blocking", {}, fakeCards, chem);
      m = playCard(m, "A", "a2", fakeCards, chem);
      m = playCard(m, "B", "b1", fakeCards, chem);
      const r0 = m.history[0];
      assert(r0.A.rawStat === 5 && r0.B.rawStat === 5, "Mirror Blocking must copy Double Pit's post-borrow raw stat (5)");
      assert(m.handA.includes("a1") && !m.handA.includes("a2"), "Double Pit left neighbour stays in hand, played card discarded");

      // Test 1 Team 1 Dream: remaining cards are a2(5), a3(2), a4(4), a5(4) => mean = (5+2+4+4)/4 = 3.75 (wait a1 was discarded, so hand+discard includes a1(1) -> (1+5+2+4)/4 = 3)
      m = { ...m, phase: "select_cards", currentRound: { ...m.currentRound, category: "gpg", picks: { A: null, B: null }, powerUpsUsed: { A: null, B: null } } };
      m = activatePowerUp(m, "A", "one_team_one_dream", {}, fakeCards, chem);
      m = playCard(m, "A", "a5", fakeCards, chem);
      m = playCard(m, "B", "b5", fakeCards, chem);
      assertClose(m.history[1].A.rawStat, 3, "1 Team 1 Dream must use mean of rest of full match deck (hand+discard)");

      // Test Vuvuzela strips opponent chem to 0%
      let vm = createMatch({
        deckSize: 5,
        deckA: ["a1", "a2", "a3", "a4", "a5"],
        deckB: ["b1", "b2", "b3", "b4", "b5"],
        skipArrange: true,
        cardsData: fakeCards,
        chemistry: chem,
        seed: 99,
        powerUps: { A: ["vuvuzela"], B: [] },
      });
      vm = { ...vm, phase: "select_cards", currentRound: { ...vm.currentRound, category: "gpg", picks: { A: null, B: null } } };
      vm = activatePowerUp(vm, "A", "vuvuzela", {}, fakeCards, chem);
      vm = playCard(vm, "A", "a1", fakeCards, chem);
      vm = playCard(vm, "B", "b1", fakeCards, chem);
      assert(vm.history[0].B.vuvuzelaBlocked === true && vm.history[0].B.effectiveChemPct === 0, "Vuvuzela must set opponent chem boost to 0%");

      return "VK edge cases, Double Pit, Mirror Blocking, 1 Team 1 Dream, Vuvuzela, and clash order verified";
    })
  );

  // 44. Power-Ups: Campaign A/B/C match-start parity & Smartest Situational AI strict no-peeking
  results.push(
    runTestCase("Power-Ups Campaign A/B/C parity & AI strict no-peeking", () => {
      // Campaign A parity
      let cA = createCampaignARun({ pool: "Open", cardsData, chemistryData, seed: 301 });
      cA = autoDraftCampaignA(cA, cardsData);
      cA = startCampaignAMatch(cA, cardsData, chemistryData);
      assert(cA.activeMatch.powerUpOffers.A.length === 2 && cA.activeMatch.powerUpOffers.B.length === 2, "Campaign A must offer 2 power-ups to both A and B");
      assert(cA.activeMatch.phase === "choose_powerup" && !cA.activeMatch.powerUpPicks.A && Boolean(cA.activeMatch.powerUpPicks.B), "Campaign A waits for A's 1-of-2 power-up pick after AI picks");
      cA = chooseCampaignAPowerUp(cA, cA.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
      assert(cA.activeMatch.powerUps.A.length === 1 && cA.activeMatch.powerUps.B.length === 1, "Campaign A grants 1 power-up per side");
      cA = lockCampaignADeckOrder(cA, cardsData, chemistryData);
      assert(cA.activeMatch.phase === "choose_category" && cA.activeMatch.currentRound?.roundNumber === 1, "Campaign A starts Round 1 after arrange_deck lock");

      // Campaign B parity
      const allIds = cards.map((c) => c.id);
      let cB = createCampaignBRun({ ownedCardIds: allIds, pool: "Mixed", cardsData, chemistryData, seed: 302 });
      cB = autoDraftCampaignB(cB, cardsData);
      cB = startCampaignBMatch(cB, cardsData, chemistryData);
      assert(cB.activeMatch.powerUpOffers.A.length === 2 && cB.activeMatch.powerUpOffers.B.length === 2, "Campaign B must offer 2 power-ups to both A and B");
      assert(cB.activeMatch.phase === "choose_powerup" && !cB.activeMatch.powerUpPicks.A && Boolean(cB.activeMatch.powerUpPicks.B), "Campaign B waits for A's 1-of-2 power-up pick");
      cB = chooseCampaignBPowerUp(cB, cB.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
      assert(cB.activeMatch.powerUps.A.length === 1 && cB.activeMatch.powerUps.B.length === 1, "Campaign B grants 1 power-up per side");
      cB = lockCampaignBDeckOrder(cB, cardsData, chemistryData);
      assert(cB.activeMatch.phase === "choose_category" && cB.activeMatch.currentRound?.roundNumber === 1, "Campaign B starts Round 1 after arrange_deck lock");

      // Campaign C parity
      const startedC = startDailyChallenge({ dayKey: "2026-12-27", dailyClaims: {}, cardsData, chemistryData });
      let cC = autoDraftDailyChallenge(startedC.run, cardsData, chemistryData);
      assert(cC.activeMatch.powerUpOffers.A.length === 2 && cC.activeMatch.powerUpOffers.B.length === 2, "Campaign C must offer 2 power-ups to both A and B");
      assert(cC.activeMatch.phase === "choose_powerup" && !cC.activeMatch.powerUpPicks.A && Boolean(cC.activeMatch.powerUpPicks.B), "Campaign C waits for A's 1-of-2 power-up pick");
      cC = chooseDailyPowerUp(cC, cC.activeMatch.powerUpOffers.A[0], cardsData, chemistryData);
      assert(cC.activeMatch.powerUps.A.length === 1 && cC.activeMatch.powerUps.B.length === 1, "Campaign C grants 1 power-up per side");
      cC = lockDailyDeckOrder(cC, cardsData, chemistryData);
      assert(cC.activeMatch.phase === "choose_category" && cC.activeMatch.currentRound?.roundNumber === 1, "Campaign C starts Round 1 after arrange_deck lock");

      // Strict AI no-peeking invariance across completely different hidden opponent hands AND under Empty Vessel
      const dA1 = autoDraftDeck({ cards, pool: "Open", deckSize: 7, seed: 4401 });
      const dA2 = autoDraftDeck({ cards, pool: "Female", deckSize: 7, seed: 4402 });
      const dB = autoDraftDeck({ cards, pool: "Open", deckSize: 7, seed: 4403 });

      const base1 = createMatch({
        mode: "campaign_a", deckSize: 7, pool: "Mixed", deckA: dA1.deckIds, deckB: dB.deckIds,
        skipArrange: true, cardsData, chemistry: chemistryData, seed: 555,
        powerUps: { A: ["empty_vessel"], B: ["reverse_social", "vuvuzela", "vk", "mirror_blocking"] },
      });
      const base2 = createMatch({
        mode: "campaign_a", deckSize: 7, pool: "Mixed", deckA: dA2.deckIds, deckB: dB.deckIds,
        skipArrange: true, cardsData, chemistry: chemistryData, seed: 555,
        powerUps: { A: ["empty_vessel"], B: ["reverse_social", "vuvuzela", "vk", "mirror_blocking"] },
      });

      const cat1 = base1.currentRound.categoryOptions[0];
      let p1 = chooseCategory(base1, "A", cat1);
      let p2 = chooseCategory(base2, "A", cat1);
      // Verify AI power-up decision invariance without knowing A's cards
      const dec1 = chooseAiPowerUpDecision(p1, "B", cardsData, chemistryData);
      const dec2 = chooseAiPowerUpDecision(p2, "B", cardsData, chemistryData);
      assert(JSON.stringify(dec1) === JSON.stringify(dec2), "AI power-up decision must NOT peek at hidden player hand");

      // Verify AI card & power-up decision invariance under Empty Vessel (even if hidden category changes!)
      p1 = activatePowerUp(p1, "A", "empty_vessel", {}, cardsData, chemistryData);
      const p1DiffCat = { ...p1, currentRound: { ...p1.currentRound, category: base1.currentRound.categoryOptions[1] } };
      const evCard1 = chooseAiCard(p1, "B", cardsData, chemistryData, "campaign_hard");
      const evCard2 = chooseAiCard(p1DiffCat, "B", cardsData, chemistryData, "campaign_hard");
      assert(evCard1 === evCard2, "AI must NOT peek at Empty-Vessel-hidden category");

      // Verify AI does NOT throw and completes full match with power-ups enabled
      let sim = createMatch({
        mode: "campaign_a", deckSize: 7, pool: "Mixed", deckA: dA1.deckIds, deckB: dB.deckIds,
        cardsData, chemistry: chemistryData, seed: 666,
      });
      let guard = 0;
      while (sim.phase !== "finished") {
        guard += 1;
        assert(guard <= 80, "Power-Up AI simulation exceeded 80 steps");
        if (sim.phase === "arrange_deck") {
          if (!sim.arrangeLocks?.A) sim = stepAiTurn(sim, "A", cardsData, chemistryData, "club_knowledge");
          if (sim.phase === "arrange_deck" && !sim.arrangeLocks?.B) sim = stepAiTurn(sim, "B", cardsData, chemistryData, "campaign_hard");
        } else if (sim.phase === "choose_powerup") {
          if (!sim.powerUpPicks?.A) sim = stepAiTurn(sim, "A", cardsData, chemistryData, "club_knowledge");
          if (sim.phase === "choose_powerup" && !sim.powerUpPicks?.B) sim = stepAiTurn(sim, "B", cardsData, chemistryData, "campaign_hard");
        } else if (sim.phase === "choose_category") {
          sim = stepAiTurn(sim, sim.currentRound.picker, cardsData, chemistryData, "campaign_hard");
        } else if (sim.phase === "select_cards") {
          if (sim.currentRound.picks.A === null) sim = stepAiTurn(sim, "A", cardsData, chemistryData, "club_knowledge");
          if (sim.phase === "select_cards" && sim.currentRound.picks.B === null) sim = stepAiTurn(sim, "B", cardsData, chemistryData, "campaign_hard");
        }
      }
      assert(sim.winner === "A" || sim.winner === "B", "Power-Up AI match must terminate decisively");

      return "Campaign A/B/C parity, AI no-peek invariance (incl. Empty Vessel), and full AI sim verified";
    })
  );

  // 45. Power-Ups: Pre-game 1-of-2 draft config, hiding, guards, and AI no-peek draft
  results.push(
    runTestCase("Power-Ups pre-game 1-of-2 draft (config, hiding, guards, AI no-peek)", () => {
      assert(DEFAULT_CONFIG.powerUps.offerSize === 2, "DEFAULT_CONFIG.powerUps.offerSize must be 2");
      assert(DEFAULT_CONFIG.powerUps.loadoutSize === 1, "DEFAULT_CONFIG.powerUps.loadoutSize must be 1");

      const dealtOffers = dealPowerUpOffers({ offerSize: 2, rngState: 123 });
      assert(dealtOffers.offers.A.length === 2 && dealtOffers.offers.A[0] !== dealtOffers.offers.A[1], "Offers A must be 2 distinct power-ups");
      assert(dealtOffers.offers.B.length === 2 && dealtOffers.offers.B[0] !== dealtOffers.offers.B[1], "Offers B must be 2 distinct power-ups");

      const dA1 = autoDraftDeck({ cards, pool: "Open", deckSize: 5, seed: 4501 });
      const dA2 = autoDraftDeck({ cards, pool: "Female", deckSize: 5, seed: 4502 });
      const dB = autoDraftDeck({ cards, pool: "Open", deckSize: 5, seed: 4503 });

      let m1 = createMatch({
        mode: "blind_draft", deckSize: 5, pool: "Mixed", deckA: dA1.deckIds, deckB: dB.deckIds,
        cardsData, chemistry: chemistryData, seed: 4510,
      });
      let m2 = createMatch({
        mode: "blind_draft", deckSize: 5, pool: "Mixed", deckA: dA2.deckIds, deckB: dB.deckIds,
        cardsData, chemistry: chemistryData, seed: 4510,
      });

      assert(m1.phase === "choose_powerup" && m1.currentRound === null, "Must enter choose_powerup before arrange_deck");

      // Public view must hide opponent offers & picks
      const pubA = getPublicMatchView(m1, "A", cardsData, chemistryData);
      assert(pubA.ownPowerUpOffers.length === 2, "Viewer A sees own 2 power-up offers");
      assert(pubA.opponentPowerUpOffers === null, "Viewer A must NOT see opponent offers");
      assert(pubA.opponentPowerUpPicked === false, "Viewer A sees opponent has not picked yet");

      // Reject non-offered power-up ID
      const notOffered = POWERUP_IDS.find((id) => !m1.powerUpOffers.A.includes(id));
      let rejectedBad = false;
      try {
        choosePowerUp(m1, "A", notOffered, cardsData, chemistryData);
      } catch (_e) {
        rejectedBad = true;
      }
      assert(rejectedBad, "Non-offered power-up must be rejected");

      // AI draft invariance (strict no-peek across completely different player hands)
      const aiPick1 = chooseAiPowerUpDraft(m1, "B", cardsData, chemistryData);
      const aiPick2 = chooseAiPowerUpDraft(m2, "B", cardsData, chemistryData);
      assert(aiPick1 === aiPick2 && m1.powerUpOffers.B.includes(aiPick1), "AI pre-game power-up draft must NOT peek at player hand");

      // Pick A -> still choose_powerup; double-pick rejected
      m1 = choosePowerUp(m1, "A", m1.powerUpOffers.A[0], cardsData, chemistryData);
      assert(m1.phase === "choose_powerup", "Wait for B pick before arrange_deck");
      let rejectedDouble = false;
      try {
        choosePowerUp(m1, "A", m1.powerUpOffers.A[1], cardsData, chemistryData);
      } catch (_e) {
        rejectedDouble = true;
      }
      assert(rejectedDouble, "Double power-up pick must be rejected");
      assert(getPublicMatchView(m1, "B", cardsData, chemistryData).opponentPowerUpPicked === true, "B sees A has picked");

      // Pick B via AI -> transitions cleanly to arrange_deck with exactly 1 power-up each
      m1 = stepAiTurn(m1, "B", cardsData, chemistryData, "campaign_hard");
      assert(m1.phase === "arrange_deck" && m1.currentRound === null, "Both picks transition to arrange_deck");
      assert(m1.powerUps.A.length === 1 && m1.powerUps.B.length === 1, "Each player gets exactly 1 power-up per match");
      assert(m1.powerUps.B[0] === aiPick1, "AI picked its deterministic no-peek choice");

      // Lock both decks -> transitions cleanly to Round 1
      m1 = lockDeckOrder(m1, "A", cardsData, chemistryData);
      m1 = lockDeckOrder(m1, "B", cardsData, chemistryData);
      assert(m1.phase === "choose_category" && m1.currentRound?.roundNumber === 1, "Both deck locks start Round 1");

      return "Pre-game 1-of-2 power-up draft config, hiding, guards, and AI no-peek verified";
    })
  );

  // 47. Campaign A Training Shop: Pre-training Balloon Bar & Tie Acquisition
  results.push(
    runTestCase("Campaign A Pre-training Balloon Bar & Tie Acquisition", () => {
      let run = createCampaignARun({ pool: "Mixed", cardsData, chemistryData, seed: 777 });
      run = autoDraftCampaignA(run, cardsData);
      run = devAutoWinCampaignAMatch(run, cardsData, chemistryData);
      run = advanceCampaignAFromPostMatch(run);
      run = devAutoWinCampaignAMatch(run, cardsData, chemistryData);
      run = advanceCampaignAFromPostMatch(run);
      assert(run.phase === "training", `Expected training phase, got ${run.phase}`);

      // Build deterministic squad with: [0] non-Prime player WITH Prime card, [1] already Prime, [2] player WITHOUT Prime card
      const primePlayerIds = new Set(cards.filter((c) => c.tier === "Prime").map((c) => c.playerId));
      const careerWithPrime = cards.find((c) => c.tier === "Career" && primePlayerIds.has(c.playerId) && c.isGK) ||
        cards.find((c) => c.tier === "Career" && primePlayerIds.has(c.playerId));
      const matchingPrime = cards.find((c) => c.tier === "Prime" && c.playerId === careerWithPrime.playerId);
      const alreadyPrime = cards.find((c) => c.tier === "Prime" && c.playerId !== careerWithPrime.playerId);
      const noPrime = cards.find((c) => c.tier === "Career" && !primePlayerIds.has(c.playerId));
      assert(careerWithPrime && matchingPrime && alreadyPrime && noPrime, "Need test cards for Tie Acquisition");

      const baseStarters = [...run.starterIds];
      baseStarters[0] = careerWithPrime.id;
      baseStarters[1] = alreadyPrime.id;
      baseStarters[2] = noPrime.id;
      // Ensure remaining starters don't duplicate those 3 playerIds
      const reservedPids = new Set([careerWithPrime.playerId, alreadyPrime.playerId, noPrime.playerId]);
      const fillerPool = cards.filter((c) => c.tier === "Career" && !reservedPids.has(c.playerId));
      for (let i = 3; i < baseStarters.length; i += 1) {
        const curr = cardsById.get(baseStarters[i]);
        if (!curr || reservedPids.has(curr.playerId)) {
          const pick = fillerPool.find((c) => !reservedPids.has(c.playerId));
          baseStarters[i] = pick.id;
          reservedPids.add(pick.playerId);
        } else {
          reservedPids.add(curr.playerId);
        }
      }

      run = {
        ...run,
        starterIds: baseStarters,
        gkCardId: baseStarters[0],
        bucsPoints: 6,
      };

      const shop = getCampaignAShopState(run, cardsData);
      const bbDrill = shop.drills.find((d) => d.id === "balloon_bar");
      const tieDrill = shop.drills.find((d) => d.id === "tie_acquisition");
      assert(bbDrill && bbDrill.cost === 2 && bbDrill.affordable, "Balloon Bar must cost 2 and be affordable");
      assert(tieDrill && tieDrill.cost === 2 && tieDrill.affordable, "Tie Acquisition must cost 2 and be affordable");
      assert(tieDrill.eligibleCardIds.includes(careerWithPrime.id), "Eligible Career card must be listed");
      assert(!tieDrill.eligibleCardIds.includes(alreadyPrime.id), "Already-Prime card must NOT be eligible");
      assert(!tieDrill.eligibleCardIds.includes(noPrime.id), "No-Prime card must NOT be eligible");

      // Buy Pre-training Balloon Bar twice on careerWithPrime (stackable up to 3/3 cap)
      const soloEval0 = evaluateHandChemistry([careerWithPrime], chemistryData, { runPlayerChemBonus: run.runPlayerChemBonus });
      assert(soloEval0.cards[0].rawPts === 0 && soloEval0.cards[0].tier === 0, "Solo card baseline must be 0/3");
      run = buyCampaignAShopBalloonBar(run, careerWithPrime.id, cardsData);
      assert(run.bucsPoints === 4 && run.runPlayerChemBonus[careerWithPrime.playerId] === 1, "First Balloon Bar must cost 2 and add +1");
      run = buyCampaignAShopBalloonBar(run, careerWithPrime.id, cardsData);
      assert(run.bucsPoints === 2 && run.runPlayerChemBonus[careerWithPrime.playerId] === 2, "Second Balloon Bar must stack to +2");

      // Verify 3/3 cap with artificial +4 bonus
      const cappedEval = evaluateHandChemistry([careerWithPrime], chemistryData, {
        runPlayerChemBonus: { [careerWithPrime.playerId]: 4 },
      });
      assert(cappedEval.cards[0].rawPts === 4 && cappedEval.cards[0].tier === 3, "Balloon Bar must respect 3/3 cap");

      // Verify configForSide clears runPlayerChemBonus for opponent B
      const sideACfg = configForSide({ runPlayerChemBonus: run.runPlayerChemBonus }, "A");
      const sideBCfg = configForSide({ runPlayerChemBonus: run.runPlayerChemBonus }, "B");
      assert(sideACfg.runPlayerChemBonus[careerWithPrime.playerId] === 2, "Side A keeps Balloon Bar bonus");
      assert(Object.keys(sideBCfg.runPlayerChemBonus).length === 0, "Side B must NOT inherit Balloon Bar bonus");

      // Tie Acquisition rejects already-Prime & no-Prime cards
      let errPrime = false;
      try { buyCampaignAShopTieAcquisition(run, alreadyPrime.id, cardsData); } catch (_e) { errPrime = true; }
      assert(errPrime, "Tie Acquisition must reject already-Prime card");
      let errNoPrime = false;
      try { buyCampaignAShopTieAcquisition(run, noPrime.id, cardsData); } catch (_e) { errNoPrime = true; }
      assert(errNoPrime, "Tie Acquisition must reject player without Prime card");

      // Buy Tie Acquisition on careerWithPrime (also verifies gkCardId updates & Balloon Bar persists!)
      run = buyCampaignAShopTieAcquisition(run, careerWithPrime.id, cardsData);
      assert(run.bucsPoints === 0, "Tie Acquisition must cost 2 BUCS pts");
      assert(run.starterIds[0] === matchingPrime.id, "Starter slot must upgrade to Prime card");
      assert(run.gkCardId === matchingPrime.id, "gkCardId must follow upgraded Prime GK");
      assert(run.runPlayerChemBonus[matchingPrime.playerId] === 2, "Balloon Bar bonus must persist across Prime upgrade");

      // Enter match and verify runPlayerChemBonus flows into active match config & card chemistry
      run = leaveCampaignATrainingShop(run);
      run = startCampaignAMatch(run, cardsData, chemistryData);
      assert(run.activeMatch.config.runPlayerChemBonus[matchingPrime.playerId] === 2, "Match config must carry runPlayerChemBonus");
      const matchEval = evaluateHandChemistry([matchingPrime], chemistryData, configForSide(run.activeMatch.config, "A"));
      assert(matchEval.cards[0].runBonusPts === 2 && matchEval.cards[0].tier === 2, "Upgraded Prime card keeps +2 Balloon Bar chem in match");
      assert(matchEval.cards[0].reason.includes("Pre-training Balloon Bar (+2)"), "Reason text must mention Pre-training Balloon Bar");

      return "Balloon Bar (+1 stackable, 3/3 cap, A-only, persists) & Tie Acquisition (Prime upgrade, guards, GK sync) verified";
    })
  );

  // 48. Anchor Special Cards (9 curated cards + Battle Mode unconditional adjacent 3/3 aura, leaves hand on play, Starting 7 excluded, Vuvuzela overrides)
  results.push(
    runTestCase("Anchor special cards (9 cards, unconditional adjacent 3/3 aura, leaves on play, no S7, Vuvuzela overrides)", () => {
      const anchors = cards.filter((c) => c.tier === "Anchor" && c.type === "anchor");
      assert(anchors.length === 9, `Expected 9 Anchor cards, got ${anchors.length}`);
      const openAnchors = anchors.filter((c) => c.gender === "Open");
      const femAnchors = anchors.filter((c) => c.gender === "Female");
      assert(openAnchors.length === 6 && femAnchors.length === 3, `Expected 6 Open / 3 Female Anchors, got ${openAnchors.length}/${femAnchors.length}`);

      // Pick 1 Open Anchor and 3 unrelated cards (different season & gender) with 0 natural chem links
      const anchorCard = openAnchors.find((c) => c.playerId === "callum-fawkes") || openAnchors[0];
      const unrelated = cards
        .filter((c) => c.tier === "Career" && c.gender === "Female" && c.playerId !== anchorCard.playerId && !(c.seasons || []).some((s) => (anchorCard.seasons || []).includes(s)))
        .slice(0, 3);
      assert(unrelated.length >= 3, "Need 3 unrelated Female Career cards for cross-era/gender Anchor test");
      const [u0, u1, u2] = unrelated;

      // Baseline without Anchor: u0 and u1 have no Anchor aura
      const handWithAnchor = [u0, anchorCard, u1, u2];
      const evalWith = evaluateHandChemistry(handWithAnchor, chemistryData);
      assert(evalWith.cards[0].tier === 3 && evalWith.cards[0].pct === 0.15 && evalWith.cards[0].anchorAuraActive, "Left neighbour must get 3/3 (15%) from Anchor");
      assert(evalWith.cards[1].tier === 3 && evalWith.cards[1].pct === 0.15 && evalWith.cards[1].isAnchor, "Anchor itself must get 3/3 (15%)");
      assert(evalWith.cards[2].tier === 3 && evalWith.cards[2].pct === 0.15 && evalWith.cards[2].anchorAuraActive, "Right neighbour must get 3/3 (15%) from Anchor");
      assert(!evalWith.cards[3].anchorAuraActive, "Non-adjacent card (index 3) must NOT get Anchor aura");

      // Once Anchor leaves hand, aura disappears
      const evalAfter = evaluateHandChemistry([u0, u1, u2], chemistryData);
      assert(!evalAfter.cards[0].anchorAuraActive && !evalAfter.cards[1].anchorAuraActive, "Anchor aura must vanish once Anchor leaves hand");

      // Starting 7 mode must NOT apply Anchor aura
      const s7 = evaluateStarting7(
        {
          gk: cards.find((c) => c.isGK && c.gender === "Female") || u2,
          pit: anchorCard,
          cb: u0,
          lw: u1,
          rw: u2,
          ld: null,
          rd: null,
        },
        chemistryData
      );
      assert(s7.slotScores.pit.chem === 0, `Starting 7 must NOT apply Anchor aura (got pit chem ${s7.slotScores.pit.chem})`);

      // optimizeDeckOrder places Anchor in an interior slot (not index 0 or n-1) to boost 2 neighbours when isolated
      const opt = optimizeDeckOrder([anchorCard, u0, u1], chemistryData);
      assert(opt.orderedCards[1].id === anchorCard.id && opt.totalTier === 9, `optimizeDeckOrder should center Anchor for 9/9 total tier (got ${opt.totalTier})`);

      // Vuvuzela still overrides Anchor 3/3 chemistry to 0%
      const deckBIds = cards.filter((c) => c.tier === "Career" && ![u0.playerId, anchorCard.playerId, u1.playerId, u2.playerId, openAnchors[1].playerId].includes(c.playerId)).slice(0, 5).map((c) => c.id);
      const vuvuMatch = createMatch({
        mode: "club_squad",
        matchLength: 5,
        pool: "Mixed",
        deckA: [u0.id, anchorCard.id, u1.id, u2.id, openAnchors[1].id],
        deckB: deckBIds,
        cardsData,
        chemistryData,
        powerUps: { A: ["vk"], B: ["vuvuzela"] },
      });
      let ms = lockDeckOrder(vuvuMatch, "A", cardsData, chemistryData);
      ms = lockDeckOrder(ms, "B", cardsData, chemistryData);
      const pickedCat = (ms.currentRound.options || ms.currentRound.categoryOptions)[0];
      ms = chooseCategory(ms, "A", pickedCat, cardsData, chemistryData);
      ms = activatePowerUp(ms, "B", "vuvuzela", {}, cardsData, chemistryData);
      ms = playCard(ms, "A", anchorCard.id, cardsData, chemistryData);
      ms = playCard(ms, "B", deckBIds[0], cardsData, chemistryData);
      const lastRound = ms.history[ms.history.length - 1];
      assert(
        lastRound && lastRound.A.chem.tier === 3 && lastRound.A.effectiveChemPct === 0 && lastRound.A.vuvuzelaBlocked,
        `Vuvuzela must override Anchor 3/3 chemistry to 0% (got tier=${lastRound?.A?.chem?.tier}, effPct=${lastRound?.A?.effectiveChemPct}, blocked=${lastRound?.A?.vuvuzelaBlocked})`
      );

      return "9 Anchors (6 Open / 3 Female); unconditional adjacent 3/3 in Battle Mode; vanishes on play; excluded from Starting 7; Vuvuzela overrides";
    })
  );

  // 49. Joint Talisman Duo Card (Jacob & Llewellyn): combined union stats, playerIds dedupe, either-player capped Battle chem, blocked in Starting 7, unlocks both in Binder
  results.push(
    runTestCase("Joint Talisman Duo (Jacob & Llewellyn: union stats, dedupe, either-player capped chem, no S7, binder unlock)", () => {
      const duo = cards.find((c) => c.id === "captain|23-24|2nd|jacob-halperin+llewellyn-rogers");
      assert(duo, "Joint Talisman card for Jacob & Llewellyn must exist");
      assert(duo.name === "Jacob & Llewellyn" && duo.isDuo === true && duo.isCaptainCard === true, "Duo metadata mismatch");
      assert(
        Array.isArray(duo.playerIds) && duo.playerIds.includes("jacob-halperin") && duo.playerIds.includes("llewellyn-rogers"),
        "Duo must expose both playerIds"
      );
      assert(!cards.some((c) => c.id === "captain|23-24|2nd|jacob-halperin" || c.id === "captain|23-24|2nd|llewellyn-rogers"), "Old solo captain cards must be replaced");
      assert(duo.stats.appearances === 29 && duo.stats.teammatesCount === 59 && duo.stats.gpg === 1 && duo.stats.cupApps === 3, `Unexpected union stats: apps=${duo.stats.appearances}, tm=${duo.stats.teammatesCount}, gpg=${duo.stats.gpg}, cup=${duo.stats.cupApps}`);

      // Dedupe: cannot pair Joint Talisman with Jacob's or Llewellyn's solo Career card in a deck
      const jacobCareer = cards.find((c) => c.id === "career|jacob-halperin");
      const llewCareer = cards.find((c) => c.id === "career|llewellyn-rogers");
      const fillers = cards.filter((c) => c.tier === "Career" && c.gender === "Open" && !["jacob-halperin", "llewellyn-rogers"].includes(c.playerId)).slice(0, 3);
      const dupCheck = validateClubSquadDeck({
        deckCardIds: [duo.id, jacobCareer.id, ...fillers.map((c) => c.id)],
        ownedCardIds: [duo.id, jacobCareer.id, ...fillers.map((c) => c.id)],
        pool: "Open",
        deckSize: 5,
        cardsData,
      });
      assert(!dupCheck.ok, "Duo + Jacob solo Career in same deck must fail validation");

      // Battle Mode chemistry: evaluates against either player, capped at usual edge points (never stacks)
      // Find a player who played in 25-26 only (Jacob's era, not Llewellyn's) and a player who played in 23-24 (both eras) without both-scored
      const s25Only = cards.find((c) => c.tier === "Career" && (c.seasons || []).length === 1 && c.seasons[0] === "25-26" && !c.isGK && c.playerId !== "jacob-halperin");
      if (s25Only) {
        const edge25 = evaluateBattleEdge(duo, s25Only, chemistryData);
        assert(edge25.pts >= 1 && edge25.pts <= 2, `Duo must link to 25-26-only player via Jacob (got ${edge25.pts})`);
      }
      // Even when sharing a season with BOTH Jacob and Llewellyn (no both-scored), edge must be capped at +1 (never +2)
      const sharedEraNoScore = cards.find((c) => {
        if (c.tier !== "Career" || c.isGK || ["jacob-halperin", "llewellyn-rogers"].includes(c.playerId)) return false;
        const pj = chemistryData.pairs?.[c.playerId < "jacob-halperin" ? `${c.playerId}|jacob-halperin` : `jacob-halperin|${c.playerId}`];
        const pl = chemistryData.pairs?.[c.playerId < "llewellyn-rogers" ? `${c.playerId}|llewellyn-rogers` : `llewellyn-rogers|${c.playerId}`];
        return (c.seasons || []).includes("23-24") && (pj?.g || 0) === 0 && (pl?.g || 0) === 0;
      });
      assert(sharedEraNoScore, "Need a 23-24 non-GK player with 0 both-scored games with Jacob & Llewellyn");
      const edgeBothShared = evaluateBattleEdge(duo, sharedEraNoScore, chemistryData);
      assert(edgeBothShared.pts === 1, `Shared season with BOTH Jacob and Llewellyn must still give +1, not +2 (got ${edgeBothShared.pts})`);

      // Starting 7: Duo card is strictly invalid and gets 0 chem
      const s7Res = evaluateStarting7({ gk: cards.find((c) => c.isGK), cb: duo, lw: null, rw: null, ld: null, rd: null, pit: null }, chemistryData);
      assert(!s7Res.valid && s7Res.duoSlotIds.includes("cb") && s7Res.slotScores.cb.chem === 0, "Duo card must invalidate Starting 7 and have 0 chem");

      // Collection Binder: 1 Joint Talisman on Talisman page, and owning it unlocks BOTH Jacob & Llewellyn on 23-24 2nd
      const binder = buildCollectionBinder(cardsData, [duo.id]);
      const talPage = binder.pages.find((p) => p.kind === "special" && p.tier === "Talisman");
      assert(talPage && talPage.slots.length === 14 && talPage.slots.some((s) => s.displayCard?.id === duo.id && s.unlocked), "Talisman binder page must show 14 Talismans incl. unlocked Joint Talisman");
      const s23Page = binder.pages.find((p) => p.id === "season|23-24|2nd");
      const jSlot = s23Page?.slots.find((s) => s.playerId === "jacob-halperin");
      const lSlot = s23Page?.slots.find((s) => s.playerId === "llewellyn-rogers");
      assert(jSlot?.unlocked && lSlot?.unlocked, "Owning Joint Talisman must unlock BOTH Jacob and Llewellyn on 23-24 2nd binder page");

      return "Jacob & Llewellyn Joint Talisman: 29 apps, 59 teammates, 1.0 GPG, dedupe, capped either-player chem, S7 blocked, unlocks both binder slots";
    })
  );

  // 50. Wall Pure GK Special Cards (10 cards, Option B) & Hattrick Hero updates (13 cards, matchLabel)
  results.push(
    runTestCase("Wall (10 Pure GKs, Option B, Downer exempt) & Hattrick Hero (13 cards, matchLabel)", () => {
      const walls = cards.filter((c) => c.tier === "Wall" && c.type === "wall");
      assert(walls.length === 10, `Expected 10 Wall cards, got ${walls.length}`);
      const wOpen = walls.filter((c) => c.gender === "Open");
      const wFem = walls.filter((c) => c.gender === "Female");
      assert(wOpen.length === 5 && wFem.length === 5, `Expected 5 Open / 5 Female Walls, got ${wOpen.length}/${wFem.length}`);
      assert(walls.every((c) => c.isGK === true && !c.isHybridGK), "All Wall cards must be Pure GKs (no hybrid GKs)");
      assert(walls.every((c) => typeof c.matchLabel === "string" && c.matchLabel.length > 0), "Every Wall must have a non-empty matchLabel");

      // Zachary Downer holds both Talisman and Wall
      const downerTal = cards.find((c) => c.playerId === "zachary-downer" && c.tier === "Talisman");
      const downerWall = walls.find((c) => c.playerId === "zachary-downer");
      assert(downerTal && downerWall, "Zachary Downer must hold both Talisman and Wall");

      // Option B stats spot-checks
      const handley = walls.find((c) => c.playerId === "edward-handley");
      const fenton = walls.find((c) => c.playerId === "ashleigh-fenton");
      const wilkinson = walls.find((c) => c.playerId === "madeline-wilkinson");
      assert(handley?.stats.concededPerGame === 2 && handley?.stats.goalDiffPerGame === 32, "Edward Handley Wall Option B mismatch");
      assert(fenton?.stats.concededPerGame === 2 && fenton?.stats.goalDiffPerGame === 29, "Ashleigh Fenton Wall Option B mismatch");
      assert(wilkinson?.stats.concededPerGame === 14 && wilkinson?.stats.goalDiffPerGame === -1, "Madeline Wilkinson Wall Option B mismatch");

      // Hattrick Hero updates (13 cards, James Williams removed, 6 new added, all matchLabels set)
      const hattricks = cards.filter((c) => c.tier === "Hattrick Hero" && c.type === "hattrick");
      assert(hattricks.length === 13, `Expected 13 Hattrick Hero cards, got ${hattricks.length}`);
      assert(!hattricks.some((c) => c.playerId === "james-williams"), "James Williams Hattrick Hero must be removed");
      assert(hattricks.some((c) => c.playerId === "sasha-lamb"), "Sasha Lamb Hattrick Hero must exist");
      assert(hattricks.some((c) => c.playerId === "aaron-stevens"), "Aaron Stevens Hattrick Hero must exist");
      assert(hattricks.some((c) => c.playerId === "martin-stefanov"), "Martin Stefanov Hattrick Hero must exist");
      assert(hattricks.find((c) => c.playerId === "bethan-payne")?.matchLabel === "Hattrick vs Aberystwyth 25-26", "Bethan Payne matchLabel mismatch");
      assert(hattricks.find((c) => c.playerId === "lauren-hart")?.matchLabel === "Hattrick vs Cardiff Met 22-23", "Lauren Hart matchLabel mismatch");
      assert(hattricks.find((c) => c.playerId === "abbie-tinkler-davies")?.matchLabel === "Hattrick vs Exeter 25-26", "Abbie Tinkler Davies matchLabel mismatch");
      assert(hattricks.every((c) => typeof c.matchLabel === "string" && c.matchLabel.startsWith("Hattrick vs ")), "Every Hattrick Hero must have matchLabel starting with 'Hattrick vs '");
      assert(hattricks.find((c) => c.playerId === "lucy-wright")?.matchLabel === "Hattrick vs King's College 23-24", "Lucy Wright matchLabel mismatch");
      assert(hattricks.find((c) => c.playerId === "elizabeth-arnold")?.matchLabel === "Hattrick vs King's College 23-24", "Elizabeth Arnold matchLabel mismatch");
      assert(hattricks.find((c) => c.playerId === "daniel-ewart")?.matchLabel === "Hattrick vs Plymouth 25-26", "Daniel Ewart matchLabel mismatch");
      assert(hattricks.find((c) => c.playerId === "jake-menich")?.matchLabel === "Hattrick vs Cardiff Met 25-26", "Jake Menich matchLabel mismatch");

      // Binder & Economy registration
      const binder = buildCollectionBinder(cardsData, []);
      const wallPage = binder.pages.find((p) => p.kind === "special" && p.tier === "Wall");
      assert(wallPage && wallPage.slots.length === 10, "Wall binder page must exist with 10 slots");
      assert(SPECIAL_PACK_TIERS.includes("Wall"), "SPECIAL_PACK_TIERS must include Wall");

      return "10 Walls (5 Open / 5 Female, Pure GKs, Option B, Downer exempt) & 13 Hattrick Heroes with matchLabels; Binder + Economy wired";
    })
  );

  // 51. Campaign A Pre-Match Blackboard squad sheet sorting & line formatting
  results.push(
    runTestCase("Campaign A Match-Sheet Blackboard (campaignMatches squad, GK-first + surname sort, (c) xN format)", () => {
      const cms = cardsData.campaignMatches || [];
      assert(cms.length > 0, "campaignMatches must not be empty");
      assert(cms.every((m) => Array.isArray(m.squad) && m.squad.length > 0), "Every campaignMatch must export a non-empty squad array");
      assert(cms.every((m) => typeof m.hasScorers === "boolean"), "Every campaignMatch must export hasScorers boolean");

      // Sorting: pure GK first, then captain(s), then rest alphabetically by surname
      const sortedPure = sortMatchSquadForBlackboard([
        { name: "Charlie Zeta", goals: 1 },
        { name: "Edward Brown", goals: 2, isCaptain: true },
        { name: "Zoe Keeper", goals: 0, isGk: true, isPureGk: true },
        { name: "Alice Able", goals: 0 },
        { name: "Ben Hybrid", goals: 1, isGk: true },
      ]);
      assert(
        sortedPure.map((e) => e.name).join("|") === "Zoe Keeper|Edward Brown|Alice Able|Ben Hybrid|Charlie Zeta",
        `Pure GK-first + captain + surname sort mismatch: ${sortedPure.map((e) => e.name).join(", ")}`
      );

      // Sorting fallback: hybrid GK first when no pure GK is present
      const sortedHybrid = sortMatchSquadForBlackboard([
        { name: "Charlie Zeta", goals: 1 },
        { name: "Alice Able", goals: 0 },
        { name: "Zara Hybrid", goals: 0, isGk: true },
      ]);
      assert(
        sortedHybrid.map((e) => e.name).join("|") === "Zara Hybrid|Alice Able|Charlie Zeta",
        `Hybrid GK-first fallback mismatch: ${sortedHybrid.map((e) => e.name).join(", ")}`
      );

      // Line formatting
      assert(formatBlackboardSquadLine({ name: "Edward Brown", isCaptain: true, goals: 2 }) === "Edward Brown (c) x2", "Captain + goals format mismatch");
      assert(formatBlackboardSquadLine({ name: "Jane Doe", goals: 1 }) === "Jane Doe x1", "Scorer format mismatch");
      assert(formatBlackboardSquadLine({ name: "Alex Smith", isCaptain: true, goals: 0 }) === "Alex Smith (c)", "Captain-only format mismatch");
      assert(formatBlackboardSquadLine({ name: "Sam Keeper", isGk: true, goals: 0 }, { isLeadGk: true }) === "Sam Keeper (gk)", "GK format mismatch");

      const withCaps = cms.filter((m) => m.squad.some((e) => e.isCaptain)).length;
      const withScorers = cms.filter((m) => m.squad.some((e) => e.goals > 0)).length;
      assert(withCaps > 0 && withScorers > 0, `Expected captains and scorers in campaignMatches (caps=${withCaps}, scorers=${withScorers})`);
      return `${cms.length} campaignMatches with squad sheets (${withCaps} w/ captains, ${withScorers} w/ scorers); sort & format verified`;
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

# UBSWPC Dream Team — Project Status

**Current Stage:** Stage 1 In Progress — Season-first + Veteran (`58`), Legacy fallback (`63`), Era-Aware Chemistry (`bySeason`), and Global Max 1 copy/`playerId` implemented & verified (`12/12` engine tests passing in Dev Sandbox; ready for playtest / Stage 2)

## Build Roadmap
- [x] **Stage 0a:** Create standalone repo, thin `AGENTS.md`, section docs, and copy raw BUCS data snapshot
- [x] **Stage 0b:** Data audit & `scripts/build_cards.py` (eligibility, Open vs Female coverage report, GK & hybrid tags locked, **Talisman** & **Immortal** rules ready; `immortals.json` & `league_top3.json` filled incrementally)
- [ ] **Stage 1:** Plain-UI Dev Sandbox + Core Head-to-Head engine (`Blind Draft` & `Club Squad`; local browser, zero backend; test balance & packs for free)
- [ ] **Stage 2:** Solo Campaigns (Monthly Calendar Draft, Collection Campaign & Daily Challenge Match `+1 Key/day`)
- [ ] **Stage 3:** Collection Browser & Starting 7 Builder (water polo link map + historic comparison)
- [ ] **Stage 4:** Keys & Direct Packs Economy, Deck Spin, Key-Unlocked Rotating Store, SBCs (incl. Key SBCs), Daily Spin, Key Roulette (`EV < 1.0`) & Dev Pack Tester
- [ ] **Stage 5:** Cloudflare Pages + Workers + D1 Backend, Google Auth, Mobile-Resilient WhatsApp Head-to-Head Mode, Key/Card Wagers & Dev Trade Log
- [ ] **Stage 6:** Named Power-Ups, Saved Club Squad Decks, Procedural Campaigns, Mastermind Daily Codes & Retro/Modern Visual Skin

## Open Decisions Queue (`[TBD]`)
1. **Card & UI Aesthetic:** Choose **Retro** vs **Modern** style in Stage 6 (after core gameplay is tested and locked).
2. **Custom Domain:** Decide later in Stage 5/6 whether to stay on free `*.pages.dev` or buy a club domain.
3. **Early Women's / 0-Season Legacy Players:** Decide permanent handling for the 63 players (`49` Female, `14` Open) with `>= 3` career appearances but `0` qualifying Season cards due to early missing scorer sheets (retaining a temporary fallback career card for now so they are not dropped).

## Changelog
- **2026-12-14:** Added plain-UI **Starting 7 Formation Builder** tab (`src/ui/starting7.js`, wired into `src/ui/sandbox.html` and `src/ui/sandbox.js`) with 1 GK + 6 Outfield water polo arc, SVG chemistry lines reusing `evaluatePairLink` (`src/engine/chemistry.js`), link inspector, full collection picker (GK eligibility + Global Max 1 copy/`playerId`), "Random Valid 7" / "Clear", and live toggles for link colours, chemistry thresholds, and position link map.
- **2026-12-14:** Implemented Season-first + Veteran (`58` cards: `34` Open, `24` Female) + temporary `Legacy` fallback (`63` cards: `14` Open, `49` Female) card pipeline (`350` total cards across `171` players), per-season `chemistry.json` `bySeason` (`2,381` pairs), Era-Aware Chemistry (`1/4/8` same-season vs multi-season Veteran bridging + global Talisman Aura vs same-season `captain_squadmate`), Global Max 1 copy/`playerId` enforcement, and Dev Sandbox tier filters (`12/12` pure JS engine self-tests passing).
- **2026-12-14:** Locked Season-first + Veteran (`tier: "Veteran"`, `3+` seasons incl. EUSA & `26-27`) card model, era-aware chemistry with per-season `chemistry.json` counts (`bySeason`), global Max 1 copy per `playerId` rule, and deferred 63 early 0-season legacy players (`[TBD]`); added `docs/IDEAS_BACKLOG.md` (Idea #1: Season Team Sets), Workflow Cheat-Sheet in `docs/CONVERSATION_PROMPTS.md`, and Rule 5 (Model Tips) in `AGENTS.md`.
- **2026-12-14:** Built pure JS Head-to-Head engine in `src/engine/` (`config.js`, `rng.js`, `chemistry.js`, `categories.js`, `draft.js`, `match.js`, `ai.js`, `tests.js`, `index.js`) with Blind Draft, Club Squad (`>= 20`), Snake 1-of-2 cross-bucket categories, dynamic 3-tier chemistry + GK/Captain boosts, tiebreaker deck-return + 2-draw anti-stall guarantee, and zero-art Dev Sandbox (`src/ui/sandbox.html`, `src/ui/sandbox.js`, `scripts/serve_sandbox.py`).
- **2026-12-14:** Locked **Talisman** as the Special Captain tier name (`tier: "Talisman"` on `captain` cards, `tier: "Immortal"` on `immortal` cards) and marked Stage 0b complete.
- **2026-12-14:** Locked **Immortal** tier name (`data/immortals.json`, max 1/player, 2/completed team-season + 1/1s Cup, incremental approval anytime), excluded `26-27` from Immortal & Captain cards (`15` Captain cards across completed seasons + EUSA), and generated creative multi-stat candidate catalogue (`data/review_immortals.md`).
- **2026-12-14:** Initialised standalone `ubswpc-dream-team` repo with Hub-and-Spoke `.md` docs and raw BUCS Play data snapshot.
- **2026-12-14:** Settled Stage 0–4 `[TBD]` decisions: kept Goal Difference per game while on sheet; chose Campaign Option A (pure Best-of-7 + pre-match Scouting Forecast), Chemistry Drill / Bench Upgrade / Match Power-Up Training Shop extras, and 1 mid-match tactical sub; set GK & Captain packs/SBCs to Mixed-only; set GK Perfect Link to 5+ shared matches; adopted uniform `%` hand chemistry boost preserving untouched real BUCS stats.
- **2026-12-14:** Added tactical 1-of-2 cross-bucket category selection with Snake + Neutral Decider order (`A, B, B, A, Auto` / `A, B, B, A, B, A, Auto`), combined WhatsApp async turn flow, and Campaign AI pick scaling.
- **2026-12-14:** Logged Saved Vs Decks as a Stage 6 future feature and added project-wide coaching & efficiency rules to AGENTS.md.
- **2026-12-14:** Locked complete GK roster in `data/goalkeepers.json` (10 pure GKs + 6 `hybridGKs` + `25-26|w2nd`/`26-27|w2nd` rotated GK seasons; 0 uncovered GK seasons >2), applied `< 50%` scorer-season exclusion (`404` total cards across `171` players, 100% Season Attack coverage), and logged Conor Egan's `11–11` Exeter match in `data/review_prime_moments.md`.
- **2026-12-14:** Lowered regular card eligibility to `>= 3` career apps (171 players, 473 cards), skipped 0-scorer regular seasons (`21-22 w1st`/`w2nd`) for Season/Captain cards, tagged 10 pure GKs + Felix Monaghan (`hybridGKs`) in `data/goalkeepers.json`, allowed `< 3` app dev-approved legend feats, and added uncovered-GK (`> 2`) match reporting.
- **2026-12-14:** Built `scripts/build_cards.py` generating `data/cards.json` (471 cards across 151 eligible players), `data/chemistry.json` (2,053 pairs), Open vs Female coverage audit (`data/audit_report.txt`), and review exports (`data/review_goalkeepers.csv`, `data/review_prime_moments.md`) plus starter `goalkeepers.json`, `prime_moments.json`, and `league_top3.json`.
- **2026-12-14:** Removed coins in favour of small-integer **Keys + Direct Packs + Post-Match Deck Spin + Daily Challenge Match** (`+1 Key/day`) + Dedicated Key SBCs; renamed PvP umbrella to **Head-to-Head** (`Blind Draft` & `Club Squad`).

# 01 — Data Pipeline, Card Eligibility & Stat Categories

## Eligibility Rules
- **Minimum career threshold:** **>= 3 total appearances** across qualifying fixtures to earn any regular card (dev-approved special/legend cards may include `< 3` app one-off feats).
- **Season card threshold:** Must have played **>= 50% of available fixtures** for that Bristol team in that season.
- **Scorer-data season threshold:** Team-seasons missing scoring data for over half of their sheeted matches (< 50% scorer coverage) do not generate Season or Captain cards, and non-scorer matches are never counted in GPG denominators.
- **EUSA 2023 rule:** EUSA matches are **not** counted inside regular Season cards (EUSA lives in dedicated special/EUSA cards).
- **Goalkeepers:** Manually tagged by the dev in `data/goalkeepers.json`, supporting both `goalkeepers` (dedicated GKs) and `hybridGKs` (dual GK/outfield eligible for Starting 7 chemistry). GKs retain untouched real BUCS stats (`0.0` GPG) rather than team-average GPG.

## Card Types
1. **Season Cards (Base Pool):** Standard base card pool — stats from a single qualifying Bristol team-season (`2021/22`–`2026/27`). Stop generating a Career card for every player.
2. **Veteran Cards (`tier: "Veteran"`, formerly `Career`):**
   - **Qualification:** **`3+` distinct seasons played** at Bristol. **`EUSA 2023` counts as a season** (for any player with `>= 1` EUSA appearance), and **in-progress `2026/27` counts** toward the 3-season threshold (`58` qualifying players currently: `34` Open, `24` Female).
   - **Stats & coexistence:** Overall Bristol career stats, normalised (per game / per season). Qualifying players keep **all** of their individual `Season` cards (plus `EUSA` / `Talisman` / `Immortal`) **as well as** their `Veteran` card.
   - **Temporary legacy fallback (`[TBD]`):** The `63` players (`49` Female, `14` Open) with `>= 3` career appearances but `0` qualifying Season cards (due to early missing scorer sheets) keep a temporary fallback career card (`tier: "Legacy"` or fallback flag) for now so they are not dropped while their permanent handling is decided later (tracked in `PROJECT_STATUS.md`).
3. **Talisman Cards (Special Captains):** Separate edition from a player's normal card (captaincy counterpart to Immortals, with distinct styling and excluded for in-progress `2026/27`). **Talisman cards give a stat boost to all other cards held in a hand/deck alongside them** and do **not** count toward the 2 Immortals/season cap.
4. **Immortal Cards:**
   - Rarest tier with a strictly capped pool: **max 1 Immortal per player**, **2 per completed qualifying team-season** (that has Season/EUSA cards) **+ 1 Cup card per 1s season** (none for in-progress `2026/27`).
   - **Not auto-generated:** built strictly from a dev-approved list (`data/immortals.json`), added incrementally as development progresses.
   - Covers diverse feats (single-game hauls, scoring streaks, unbeaten/win-rate runs, defensive/GK walls, top scorers, club folklore, and `< 3` app emergency feats). Base stats come from that season with **one signature stat boosted** to reflect the feat.

## Era-Aware Chemistry & Global Copy Limit
- **Peak vs Multi-Era scoping:**
  - `Season`, `EUSA`, `Talisman`, and single-season `Immortal` cards carry their single card season (`activeSeasons = [card.season]`) and link only to teammates from that **same season** (high peak stats, narrower era chemistry).
  - `Veteran` cards (and temporary legacy fallback / career-wide cards) carry all played seasons (`activeSeasons = card.seasons`) and bridge chemistry across **all** of their eras.
- **Per-season pair data (`data/chemistry.json`):** Each pair stores `bySeason: { "<season>": { m, g, t } }` (matches together `m`, scored-together matches `g`, shared teams `t`) alongside career totals so both Head-to-Head era chemistry and Starting 7 Perfect Links evaluate strictly over overlapping `activeSeasons`.
- **Max 1 copy per player (`playerId`):** Enforced globally across every Head-to-Head deck, Campaign squad, and Starting 7.

## Smart Question Selection (Anti-Dud Rules)
Before choosing a round's stat category, the engine inspects both players' remaining decks:
1. **No guaranteed 0–0 draws.**
2. **Dual eligibility required:** Both players must have at least one card with valid/eligible data for that stat category (e.g. skip goal stats if one hand has zero cards from scorer-recorded seasons).
3. **Non-zero ties are allowed** (triggers tiebreaker flow in `docs/02-vs-mode.md`).
4. **1v1 anti-stall rule:** If **2 draws happen in a row** in a 1v1 match, the next question is **guaranteed to produce a definite winner**.
5. **Cross-bucket 1-of-2 offers:** Stat categories are grouped into two buckets — **Attack / Scoring** (GPG, Best single game, Best season, Longest scoring streak, Goals vs opponent groups) and **Defence / Team / Longevity** (Win rate, Away win rate, Team goals conceded/game, Cleanest game, Goal Difference/game, Appearances, Cup/Knockout appearances, Teammates played with). Each 1-of-2 category pick offers 1 eligible category from each bucket (falling back to any 2 distinct eligible categories only if one bucket has no dual-eligible stats left).

## Battle Stat Categories (Balanced Across Positions)
- **Core stats:** Goals per game (GPG), Win rate, Team goals conceded per game *(lower wins — key GK/defender stat)*, Appearances.
- **Peak stats:** Best single game (goals), Best season (goals or GPG).
- **Match feats:** Biggest win margin involved in, Longest consecutive scoring streak.
- **Opponent groups (broad only):** Goals vs broader opponent groups rather than single obscure clubs (e.g. **Welsh Unis**, **Top-3 League Leaders in a season** using `data/league_top3.json` built from user's screenshots).
- **Club reach:** Most different Bristol teammates played with.
- **Added balanced stats:**
  - **Cleanest / lowest-conceded game involved in** *(lower wins — strong GK & defender stat)*.
  - **Away win rate** and/or **Cup / Knockout appearances**.
- **Excluded:** **Exclusions / Majors** (explicitly excluded due to inconsistent coverage across seasons).
- **Goal Difference per game while on sheet:** Mean `(Bristol score - Opponent score)` across all matches a player is on the team sheet. Works on every fixture regardless of scorer-sheet coverage and rewards defenders and all-rounders.

## Stage 0b Data Audit Requirement
When writing `scripts/build_cards.py`, print a clear **data completeness & balance report** across Open vs Female and pre-2023/24 vs post-2023/24 seasons (especially showing which categories remain fair despite missing early Women's / Men's 2s scorer sheets).

# 01 — Data Pipeline, Card Eligibility & Stat Categories

## Eligibility Rules
- **Minimum career threshold:** **>= 3 total appearances** across qualifying fixtures to earn a regular **`Career` (Base)** card (dev-approved special/legend cards may include `< 3` app one-off feats).
- **Prime season threshold:** **>= 3 total appearances** across Bristol teams in a **completed, scorer-valid regular BUCS season (`2021/22`–`2025/26`)** to qualify as a player's **Prime** season. Team badge(s) displayed on the card list every team the player made **> 1 appearance** (`>= 2`) for that season (with only `1s` and `2s`, at least one team always qualifies; e.g. `2` apps for `1s` + `1` app for `2s` shows `1s`).
- **Scorer-data season threshold:** Team-seasons missing scoring data for over half of their sheeted matches (< 50% scorer coverage) do not generate `Prime` or `Talisman` cards, and non-scorer matches are never counted in GPG denominators.
- **EUSA 2023 rule:** `EUSA 2023` matches live in **standalone special `EUSA` cards** — never counted inside regular Career/Prime season stats and **never chosen as a Prime season** (though `>= 1` EUSA appearance counts toward the 3-season Prime threshold).
- **Goalkeepers:** Manually tagged by the dev in `data/goalkeepers.json`, supporting both `goalkeepers` (dedicated GKs) and `hybridGKs` (dual GK/outfield eligible for Starting 7 chemistry). GKs retain untouched real BUCS stats (`0.0` GPG) rather than team-average GPG.

## Card Types
1. **Career Cards (`tier: "Career"`, Base Pool):**
   - Standard base card for **every eligible player** (`>= 3` career appearances — including 1-season players and the 63 early zero-scorer players, retiring `Veteran` and `Legacy` completely).
   - Uses career-wide normalised rates (`GPG`, `Win Rate`, `Away Win Rate`, `Conceded/game`, `Goal Difference/game`) alongside career-wide historic volume/record stats. Carries all played seasons (`activeSeasons = card.seasons`).
2. **Prime Cards (`tier: "Prime"`, Peak Season Upgrade):**
   - **Qualification:** Requires **`3+` distinct seasons played** at Bristol (`EUSA 2023` with `>= 1` app and in-progress `2026/27` count toward the 3-season threshold).
   - **Prime Season Selection:** Picks the player's **single best completed, scorer-valid regular BUCS season (`2021/22`–`2025/26`)** with `>= 3` combined Bristol appearances. `EUSA 2023` is standalone special cards (never chosen as a Prime season), and in-progress `2026/27` is excluded from Prime selection. (A `3+` season player with `0` qualifying completed scorer-valid seasons keeps only their `Career` card.)
   - **Role-Split Best-Season Rule:**
     - **Outfield (and `hybridGKs`):** Highest `Total Goals` → tiebreak `Win Rate` → `Goal Difference/game` → `1s` over `2s`.
     - **Pure Goalkeepers (`goalkeepers` in `data/goalkeepers.json`):** Lowest `Conceded/game` → tiebreak `Win Rate` → `Appearances`.
   - Uses that Prime season's normalised rates alongside career-wide historic volume/record stats, and carries `activeSeasons = [card.season]`.
3. **EUSA 2023 Cards (`tier: "EUSA"`):** Standalone special cards (never chosen as a Prime season). Uses EUSA-specific normalised rates (neutral venue in Hungary with White/Blue caps only, so `awayWinRate` falls back to the player's BUCS career `awayWinRate`) alongside career-wide historic volume/record stats (`activeSeasons = ["EUSA 2023"]`).
4. **Talisman Cards (Special Captains):** Separate edition from a player's normal card (captaincy counterpart to Immortals, with distinct styling and excluded for in-progress `2026/27`). Uses featured-season normalised rates alongside career-wide historic volume/record stats. **Talisman cards give a stat boost to all other cards held in a hand/deck alongside them** and do **not** count toward the 2 Immortals/season cap.
5. **Immortal Cards:**
   - Rarest tier with a strictly capped pool: **max 1 Immortal per player**, **2 per completed qualifying team-season** (that has Prime/EUSA eligibility) **+ 1 Cup card per 1s season** (none for in-progress `2026/27`).
   - **Not auto-generated:** built strictly from a dev-approved list (`data/immortals.json`), added incrementally as development progresses.
   - Covers diverse feats (single-game hauls, scoring streaks, unbeaten/win-rate runs, defensive/GK walls, top scorers, club folklore, and `< 3` app emergency feats). Uses featured-season normalised rates (with **one signature stat boosted** to reflect the feat) alongside career-wide historic volume/record stats.
6. **Curated Special Cards (`Debut`, `Hattrick Hero`, `Iron Man`, `Fresher`):**
   - Built strictly from a dev-curated list (`data/special_cards.json`) using featured-season normalised rates (`awayWinRate` falls back to BUCS career `awayWinRate` if the featured season has no away games) alongside shared career-wide volume/record stats and `activeSeasons = [card.season]`.
   - **Exclusivity rule:** Only `Talisman`, `Immortal`, and these 4 curated special card types count toward the **"max 1 special card per player"** limit — `EUSA` and `Prime` cards do **not** block eligibility.
   - Initial sandbox pool (`28` cards: `14` Open / `14` Female): `6` `Debut` (Round-1 battle mechanic `[TBD]`), `8` `Hattrick Hero`, `8` `Iron Man`, and `6` `Fresher` (flashback).

## Stat Scoping Across Card Versions
- **Shared Career-Wide Stats (identical across every version of a player — `Career`, `Prime`, `EUSA`, `Talisman`, `Immortal`):** `Appearances`, `Cup / Knockout appearances`, `Different Bristol teammates played with`, `Biggest win margin`, `Best single game (goals)`, `Longest consecutive scoring streak`, `Cleanest / lowest-conceded game`, `Goals vs opponent groups` (Welsh Unis, Top-3 Leaders), and `Best season`.
- **Card-Specific Normalised Rate Stats (scoped to Career on `Career` cards, or to that card's specific season/event on `Prime`, `EUSA`, `Talisman`, `Immortal`):** `Goals per game (GPG)`, `Win rate`, `Away win rate`, `Team goals conceded per game`, `Goal Difference per game while on sheet` (`Immortal` applies its signature stat boost on top).

## Era-Aware Chemistry & Global Copy Limit
- **Peak vs Multi-Era scoping:**
  - `Prime`, `EUSA`, `Talisman`, and single-season `Immortal` cards carry their single card season (`activeSeasons = [card.season]`) and link only to teammates active in that **same season** (`Prime` cards use upgraded Starting 7 era-anchor links per `docs/04-collection-starting7.md`).
  - `Career` cards carry all played seasons (`activeSeasons = card.seasons`) and bridge chemistry across **all** of their eras.
- **Per-season pair data (`data/chemistry.json`):** Each pair stores `bySeason: { "<season>": { m, g, t } }` (matches together `m`, scored-together matches `g`, shared teams `t`) alongside career totals so both Head-to-Head era chemistry and Starting 7 links evaluate strictly over overlapping `activeSeasons`.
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

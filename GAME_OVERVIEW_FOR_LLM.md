# UBSWPC Dream Team — Complete System & Balance Overview (LLM Prompt)

Paste this entire file into any LLM to brainstorm **balance, future features, and current issues** with full context.

---

## 1. High-Level Vision & Stack
- **Game:** UBSWPC Dream Team — a web-based card-collecting and Top Trumps-style battle game for the **University of Bristol Water Polo Club (UBSWPC)**, built on real historic BUCS Play & EUSA 2023 match data.
- **Architecture:** Pure JS game engine (`src/engine/`, zero DOM/network dependencies) shared by a local Dev Sandbox (`src/ui/`) and future Cloudflare Workers/D1 backend (`src/worker/`).
- **Card Pool:** `280` total cards across `171` eligible players (`>= 3` career appearances):
  - `171 Career` (base card for every eligible player)
  - `54 Prime` (`34` Open, `20` Female — best completed scorer-valid regular season for `3+`-season players)
  - `12 EUSA` (EUSA 2023 squad; neutral-venue `awayWinRate` falls back to BUCS career `awayWinRate`)
  - `15 Talisman` (captain cards across completed seasons + EUSA)
  - `28` dev-curated specials: `6 Debut`, `8 Hattrick Hero`, `8 Iron Man`, `6 Fresher` (`14` Open / `14` Female)
- **Historic Match Pool:** `204` real Bristol match-day sheets (`110` Open across `7` eras incl. `EUSA 2023`, `94` Female across `6` eras incl. `26-27`). `194/204` have a match-sheet GK.

---

## 2. Core Battle Engine (Head-to-Head & Campaigns)
- **Formats:** Best of 5 (`5` cards) or Best of 7 (`7` cards).
- **Global Max 1 Copy / `playerId`:** Never allow two versions of the same player (e.g. `Career` + `Prime`) in the same active deck/squad.
- **Pre-Battle Arrange (`arrange_deck`):**
  - Before Round 1's category is drawn, both sides order their straight-row hand (`stats` stay hidden).
  - AI uses exact permutation optimization (`5!` / `7!`) + collapsing-row lookahead.
- **Unified Straight-Row Adjacency Chemistry (`0/3`–`3/3`):**
  - Each adjacent pair in the straight-row hand scores `+0`, `+1`, or `+2`:
    - Overlapping `activeSeasons`, both-scored (`g >= 1`), GK (`isGK && m >= 1`), or Campaign A `Chemistry Drill` (`+2` run-only link).
  - **Talisman Aura:** Team-wide `+1` aura from Talisman cards (`bySeason[season].m >= 1` & `.t` includes `team`), which vanishes when the Talisman card is played.
  - **Tier Boosts (`DEFAULT_CONFIG.chemTierBoosts`):**
    - `0/3`: `+0%`
    - `1/3`: `+5%`
    - `2/3`: `+10%`
    - `3/3`: `+15%`
  - **Collapsing Row:** When a card is played, it leaves the row and its two neighbours become adjacent, dynamically forming new links mid-match.
- **Category Selection (Snake + Neutral Decider):**
  - **Bo5:** `A, B, B, A, auto`
  - **Bo7:** `A, B, B, A, B, A, auto`
  - Picker chooses 1 of 2 cross-bucket stat categories.
- **Tiebreakers & Anti-Stall:**
  - Ties return both cards to hand (preserving index).
  - After `2` consecutive draws, anti-stall activates a guaranteed-winner mode.
- **Stat Direction & Scaling:**
  - Higher wins for attack/win-rate/appearances; lower wins for `concededPerGame`.
  - Percent-capped stats (`winRate`, `awayWinRate`) cap at `100%`. Signed stats (`goalDiffPerGame`) scale toward better values.

---

## 3. Solo Campaign Modes (Implemented)

### Campaign A: Monthly Calendar Campaign (Draft / Roguelike)
- **Format:** `6` matches, **Best of 7**, **sudden-death** (`1` life by default; tunable).
- **Starting Draft:**
  - **Pick #1:** Mandatory `1-of-2` Goalkeeper (`isGK`). GK slot is **locked** for the entire run (cannot be subbed out, removed by Social, or replaced by a non-GK).
  - **Picks #2–#7:** `1-of-3` outfield picks (pure GKs excluded; hybrid GKs allowed).
  - **Bench:** `3` randomly dealt outfield/hybrid-GK subs.
- **Calendar & Pacing (28-day month):**
  - `Draft (Day 1) -> Match 1 -> Match 2 -> Training Shop #1 -> Match 3 -> Match 4 -> Training Shop #2 -> Match 5 -> Wednesday Social -> Match 6 Final`
  - Pool training weekdays: Open (`Mon/Fri/Sun`), Female (`Mon/Tue/Fri`), Mixed (`Mon/Tue/Fri/Sun`).
- **Opponents (Cross-Era Ladder):**
  - `6` real historic Bristol match sheets from **6 strictly distinct seasons**.
  - Stages 1–2: `Career` cards (`campaign_easy` AI — random category pick).
  - Stages 3–4: `Prime` / `Career` cards (`campaign_medium` AI).
  - Stages 5–6: `EUSA` / `Talisman` / `Prime` / `Career` cards (`campaign_hard` AI — picks category favouring own remaining hand, no peeking at player's hand).
  - Every opponent starting 7 is guaranteed a real match-sheet GK.
- **In-Run Mechanics & Persistence:**
  - **Line Order Persistence:** Arranged deck order (`initialDeckA`) is saved across matches; swaps/subs replace the target card in-place.
  - **Pre-Match & In-Arrange Swaps:** Free swaps between outfield starters and bench subs.
  - **Mid-Match Tactical Sub:** `1` per match — swap an outfield hand card with a bench sub *after* seeing the round's stat question.
- **Run-Exclusive Currency & Training Shops:**
  - Wins earn **`+3` BUCS Points** (expires when run ends).
  - **4 Active Drills** (all shown each shop, multi-buy):
    1. `Individual Re-spin` (`2` pts): re-spin 1 squad player (keep or swap).
    2. `Trial Specific Rarity` (`Prime`: `4`, `EUSA`: `4`, `Talisman`: `5`, `Immortal`: `5` pts): draw 1 random card of that rarity and replace any eligible squad slot (or discard).
    3. `Chemistry Drill` (`3` pts): add a permanent run-only `+2` adjacency link between 2 squad players.
    4. `Bench Upgrade` (`2` pts): re-roll a bench sub via a `1-of-3` choice.
- **Post-Win Roster Spin (Campaign A only, Matches 1–5):**
  - After winning Matches 1–5, click **Spin Beaten Roster** for `1` free spin from the beaten team's **full match-day sheet** (`rosterPlayerIds`, not limited to the 7 cards in the opponent's hand), excluding duplicate `playerId`s already in your squad.
  - Swap into any eligible starter or bench slot (GK-lock enforced) or skip.
- **Wednesday Social (before Match 6):**
  - Pay `2` BUCS Points to skip, or attend (lose `1` random outfield/bench player and auto-respin into a replacement).
- **Account Rewards:** `+1` Campaign Pack per win; winning Match 6 unlocks an **Exclusive Special Player Card**.

### Campaign B: Collection Campaign
- **Format:** `6` games, **Best of 5**, **sudden-death**.
- **Eligibility:** Requires `>= 20` distinct `playerId`s owned.
- **Drafting:** Every `2` games (`3` draft blocks), draft a fresh `5`-card team via `5` random `1-of-2` choices from your collection (**no GK guarantee**).
- **Reward:** All-or-nothing **`+2` Keys** for clearing all `6` games against `5`-card cross-era historic ladders.

### Campaign C: Daily Challenge Match
- **Format:** **Best of 7**, quick Blind Draft, `1` attempt/day against a rotating pool of `14` iconic real Bristol games (`7` Open + `7` Female, interleaved).
- **Rewards:** `4–0`/`4–1`: `+1 Key + 1 Bonus Pack`; `4–2`/`4–3`: `+1 Key`; `3–4`: `1 Consolation Pack`; `0–4`..`2–4`: none.

---

## 4. Planned Systems & Open Balance Questions
- **Stage 3:** Collection Browser & Starting 7 Builder (water polo formation link map + historic comparison).
- **Stage 4 (Economy):** Keys, Direct Packs, Post-Match Deck Spin, Key-Unlocked Rotating Store, SBCs (incl. Key SBCs), Daily Spin, Key Roulette (`EV < 1.0`).
- **Stage 5 (Backend & Async PvP):** Cloudflare Pages + Workers + D1, Google Auth, WhatsApp async Head-to-Head, Key/Card wagers.
- **Stage 6 (Polish):** Named Power-Ups, Saved Club Squad Decks, Procedural Campaigns, Mastermind Daily Codes, Retro vs Modern visual skin.
- **Open Decisions:**
  1. Water polo names for Campaign A Training Drills + mechanics for deferred shop upgrades (`Upgrade to Immortal`, `Designate Talisman`, single-use `Match Power-Up`).
  2. Whether `Prime` cards are SBC-only or also pack-pullable (Stage 4).
  3. Post-release Daily Draft rating formula, reward thresholds, and draft rarity odds.

---

**Your task:** Help me audit **balance, future features, and current issues** across these systems. Ask clarifying questions where needed, and keep recommendations practical for a small-playerbase club game.

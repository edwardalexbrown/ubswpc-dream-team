# 03 — Campaign Modes (Solo)

Built as a core pillar of the game so solo players and alumni always have deep, rewarding progression without needing another person online.

## Campaign A: Monthly Calendar Campaign (Draft / Roguelike)
- **Match format:** **Best of 7** Vs-style games.
  - Uses the same **Snake + Neutral Decider** 1-of-2 category selection (`A, B, B, A, B, A, Auto`), creating a natural AI difficulty curve: early ladder opponents pick randomly between their 2 categories, while late/boss squads pick the category that best favours their own remaining hand (no peeking at the player's cards).
- **Starting squad:**
  - Draft **7 starters** via `1 of 3` random choices.
  - Receive a **3-player subs bench** randomly selected to save time.
  - Players may swap subs freely between matches, plus use **1 mid-match tactical sub per match** (swap a bench player in *after* seeing the round's stat question).
  - **Max 1 copy per player (`playerId`):** Draft offers and bench slots never allow two versions of the same player in a Campaign squad.
- **Calendar & schedule:** Presented as a **1-month calendar** (squad inspectable anytime from a menu):
  - **6 matches** on **Wednesdays and Saturdays**.
  - **Trainings = in-campaign shop** on fixed days per pool:
    - Men: Monday / Friday / Sunday
    - Women: Monday / Tuesday / Friday
    - Mixed: blend of both
  - **Pacing:** `2 games -> Training Shop -> 2 games -> Training Shop -> final 2 games`.
- **Run-exclusive currency:** Wins earn **BUCS Points** (exclusive to that run and lost when the run ends) to spend inside Training Shops.
- **Training Shop options:**
  - Re-spin an individual player (get a **keep or swap** choice).
  - Upgrade a player into a **Prime** card.
  - Designate a player as **Captain**.
  - Buy a random player of a **specific rarity** (opportunity to trial **EUSA** or **Prime Moments** cards).
  - **Chemistry Drill** — add a permanent run-only link between two squad players.
  - **Bench Upgrade** — re-roll a weak sub via a `1 of 3` choice.
  - **Match Power-Up** — buy a single-use power-up for upcoming tough fixtures *(hooked up in Stage 6 once power-ups are finalised)*.
- **Opponents & ladder:**
  - Historic Bristol squads (7 random players from real historic lineups, stats extrapolated across career), ranked by aggregated difficulty so challenge escalates.
  - Fixed campaign ladder in the initial build; **procedurally generated campaigns** in Stage 6.
- **Team-Stat Comparison:** Pure Best-of-7 individual card rounds; aggregated team stats are shown as the **pre-match Difficulty & Scouting Forecast** and **post-match squad comparison**.
- **Account rewards:** Winning matches awards **Packs** directly; winning the monthly campaign unlocks an **exclusive special player card**.

## Campaign B: Collection Campaign
- Uses players' **own collection** (requires a minimum number of distinct players so tiny decks cannot be gamed).
- Every **2 games**, the player drafts a fresh **5-card active team** via **5 random choices of 2 players** pulled from their collection (prevents spamming the exact same 5 OP cards).
- Enforces the global **Max 1 copy per player (`playerId`)** rule across each 5-card active team.

## Campaign C: Daily Challenge Match (1/Day)
- A single daily curated solo match against a featured historic/themed AI squad.
- First win each day awards **`+1 Key`** (primary daily Key faucet; enforced 1x/day in `daily_claims`).

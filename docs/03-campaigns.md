# 03 — Campaign Modes (Solo)

Built as a core pillar of the game so solo players and alumni always have deep, rewarding progression without needing another person online.

## Campaign A: Monthly Calendar Campaign (Draft / Roguelike)
- **Match format:** **Best of 7** Vs-style games.
  - Uses the same **Snake + Neutral Decider** 1-of-2 category selection (`A, B, B, A, B, A, Auto`), creating a natural AI difficulty curve: early ladder opponents pick randomly between their 2 categories, while late/boss squads pick the category that best favours their own remaining hand (no peeking at the player's cards).
- **Power-Ups (All Campaigns):** In every Campaign match (**A, B, and C**), both the player and the AI opponent start each game with power-up(s) from the 15-power-up roster (`docs/02-vs-mode.md`). Every AI opponent uses the same smartest situational power-up AI regardless of stage/difficulty (strict no-peeking rule: AI only sees hidden player cards if it legitimately plays `Score Sheet` or `Game of Questions`).
- **Loss rule:** **Sudden-death** — losing a match ends the monthly run immediately.
- **Starting squad:**
  - **Pick #1 (Mandatory GK):** The first of the 7 starters is always a **`1 of 2` Goalkeeper** pick (`isGK === true`). The goalkeeper slot is **locked** and **cannot be subbed out** (blocked from pre-match bench swaps, mid-match tactical subs, Wednesday Social removal, and non-GK replacements).
  - **Picks #2–#7 & Bench Sub:** Remaining 6 starters (`1 of 2` choices) and **`1` bench sub** (`1 of 2` choice) exclude pure GKs (`!isGK || isHybridGK`).
  - Players may swap **outfield** subs inside the match (`arrange_deck`), plus use **1 mid-match tactical sub per match** (swap an outfield hand card with a bench player *after* seeing the round's stat question).
  - **Max 1 copy per player (`playerId`):** Draft offers and bench slots never allow two versions of the same player in a Campaign squad.
- **Calendar & schedule:** Presented as a **rolling vertical 7-day planner** on the pub wall chalkboard starting from the current day (no BUCS Points, win count, or squad inspector on the calendar; single `PLAY` / `TRAIN` button at the bottom):
  - **Pre-match Historic Match-Sheet Blackboard:** Pressing `PLAY` (or `Kick Off Match`) opens a second pub-wall chalkboard screen displaying the real match result (`Bristol <score> - <score> <Opponent>` + season/team/year/cup subtitle), the full historic match-day squad with captains marked `(c)` and goals next to scorers (e.g. `Edward Brown (c) x2`), ordered **goalkeeper first** (pure GK preferred, else hybrid GK) then alphabetically by surname, and a `CONTINUE` button that proceeds into the match (`arrange_deck`).
  - **6 matches** on **Wednesdays and Saturdays**.
  - **Trainings = poolside whiteboard shop** on fixed days per pool:
    - Men: Monday / Friday / Sunday
    - Women: Monday / Tuesday / Friday
    - Mixed: blend of both
  - **Wednesday Social (Day 24, triggered inside Match 6 pre-battle):** Shown on Week 4 of the calendar and resolved on the pub table right before finalising your Match 6 deck (`arrange_deck`). Unless you bought **Skip social** during Training (`2` pts, max 1/run), **1 random non-GK squad player** misses the Final — if a **starter** is hit, your bench sub automatically replaces them in the Starting 7; if the **bench sub** is hit, your Starting 7 stays unchanged.
  - **Pacing:** `2 games -> Training Shop -> 2 games -> Training Shop -> Game 5 -> Game 6 Final (Wednesday Social resolved before deck lock)`.
- **Run-exclusive currency:** Wins earn **`+3` BUCS Points** (exclusive to that run and lost when the run ends) to spend inside Training Shops (default shop item costs `2–5` pts, tunable).
- **Post-Win Roster Spin (Campaign A / Draft Campaign only):**
  - After winning **Matches 1–5** (before advancing to the next calendar node; not triggered after the Match 6 Final since the run ends), the player may click **"Spin Beaten Roster"** for **1 free spin** from the **beaten team's full match-day roster** (all players on that historic match sheet, not limited to the 7 cards drawn into the opponent's hand).
  - **Card edition:** Resolved using that match's stage tier priority (Stages 1–2: `Career`; Stages 3–4: matching-season `Prime` / `Career`; Stages 5–6: `EUSA` / `Talisman` / `Prime` / `Career`).
  - **Duplicate protection:** Any `playerId` already in the player's Campaign A squad (starters or bench) is excluded from the spin pool (if no eligible players remain on the beaten roster, the spin is skipped automatically).
  - **Swap or Skip:** The player may **swap the spun card into their active Campaign A squad** (replacing any eligible starter or bench slot) or **skip** and keep their current squad.
  - **GK-Lock compatibility:**
    - Non-GK spun cards may replace any outfield starter (`#2–#7`) or bench sub (cannot replace the locked GK slot `#1`).
    - Pure GK spun cards may only replace the locked GK slot (`#1`).
    - Hybrid GK spun cards may replace either the locked GK slot (`#1`) or any outfield starter/bench sub.
  - **Mode restriction:** Strictly exclusive to **Campaign A (Monthly Calendar / Draft Campaign)** — never triggered in Campaign B (Collection) or Campaign C (Daily Challenge).
- **Training Shop options** *(shown on the **Poolside Whiteboard** with marker-style `BUCS PTS`; players may buy as many as they can afford)*:
  - **Active Retro UI options:**
    - **Give it a go** (`2` BUCS Pts) — re-spin an individual player (keep or swap).
    - **Skip social** (`2` BUCS Pts, max 1/run) — buy immunity from Match 6's Wednesday Social (only purchasable at Training).
    - **Pre-training Balloon Bar** (`2` BUCS Pts) — grant 1 squad player `+1` permanent chemistry for the rest of the run (stackable up to the normal `3/3` cap; persists across card upgrades).
    - **Tie Acquisition** (`2` BUCS Pts) — immediately upgrade an eligible non-Prime squad player to their `Prime` card (players who are already `Prime` or have no `Prime` card are greyed out).
  - **Hidden / parked legacy Stage 2 options** *(kept in engine while additional drills are designed)*:
    - Trial specific rarity (`Prime`, `EUSA`, `Talisman`, `Immortal`).
    - Chemistry Drill (`+2` permanent run-only link).
    - Bench Upgrade (`1 of 3` sub re-roll).
  - **Deferred (`[TBD]` — do not implement in Stage 2):**
    - Upgrade a player into an **`Immortal`** card.
    - Designate a player as **`Talisman`**.
    - **Match Power-Up** — buy an extra or chosen power-up from the 15 finalised power-ups (`docs/02-vs-mode.md`) for upcoming tough fixtures *(implementation deferred to the Power-Ups Spoke)*.
- **Opponents & ladder:**
  - Specific real historic Bristol match-day lineups (`campaignMatches` in `data/cards.json`, e.g. `24-25 Men's 1s vs Bath Open 1`, `22-23 Women's 2s vs Aberystwyth Women's 1`), drawing 7 random players from that exact game's sheet per run (stats extrapolated across career). Every opponent starting 7 is guaranteed a real match-sheet GK (drawn from the `194/204` GK-covered sheets; `10` missing-GK games excluded).
  - **Cross-era guarantee:** Every 6-match ladder draws 1 real match from each of 6 escalating difficulty stages across **6 strictly distinct seasons** (including `26-27` so `Men`, `Women`, and `Mixed` all avoid same-year repeats); Stages 1–2 use `Career` cards, Stages 3–4 upgrade eligible players to matching-season `Prime`, and Stages 5–6 upgrade to `EUSA` / `Talisman` / `Prime`.
  - **Pool matching:** `Men` (`Open`) faces Men's games, `Women` (`Female`) faces Women's games, and `Mixed` faces real single-gender Men's & Women's match squads.
- **Team-Stat Comparison:** Pure Best-of-7 individual card rounds; aggregated team stats are shown as the **pre-match Difficulty & Scouting Forecast** and **post-match squad comparison**.
- **Account rewards:** Winning matches awards **Packs** directly; winning the monthly campaign unlocks an **exclusive special player card**.

## Campaign B: Collection Campaign
- **Format & length:** **Best of 5**, **6 games** per run (`3` drafts of `2` games each).
- **Minimum collection:** Uses players' **own collection** — requires **`>= 20` distinct `playerId`s owned** (same as Club Squad).
- **Drafting:** Every **2 games**, the player drafts a fresh **5-card active team** via **5 random `1 of 2` choices** pulled from their collection (**no guaranteed GK/hybrid pick**; prevents spamming the exact same 5 OP cards).
- **Max 1 copy per player (`playerId`):** Enforced across each 5-card active team.
- **Loss & rewards:** Sudden-death loss rule; **all-or-nothing `+2 Keys` reward** for beating all 6 games against 5-card versions of the `Men / Mixed / Women` real match-day cross-era ladders.

## Campaign C: Daily Challenge Match (1/Day)
- **Format & deck:** **Best of 7** using a **quick Blind Draft** against a daily featured match-day squad from a **rotating pool of 14 iconic real historic Bristol games** (`7` Men's + `7` Women's, interleaved across eras).
- **Attempts:** **1 attempt per day** (no retries on loss; enforced 1x/day in `daily_claims` in production).
- **Rewards (Result-based tiers, Best of 7):**
  - **Dominant Win (`4–0` / `4–1`):** `+1 Key` + `1 Bonus Pack`
  - **Standard Win (`4–2` / `4–3`):** `+1 Key`
  - **Close Loss (`3–4`):** `1 Consolation Pack`
  - **Heavy Loss (`0–4` / `1–4` / `2–4`):** No reward

## Stage 2 Dev Sandbox Controls
- Include a Dev Sandbox reward counter/inventory (**Keys**, **Packs**, **Exclusive Card**), **"Skip to Next Match" / "Reset Daily / Simulate Next Day"** test buttons, and controls to **manually add Keys and add/remove cards in the test collection**.

# UBSWPC Dream Team — Ideas Backlog

Unscheduled ideas parked here so active Spokes stay focused. Review matching tags in the Hub right before launching each Spoke.

## `[Spoke 3: Collection & Starting 7]` + `[Spoke 4/6: Rewards]`
- **Starting 7 Historic Comparison (`[Spoke 3/6]`):**
  - Compare the player's Starting 7 lineup (using the chemistry-scaled Win Rate, Goals Per Game, and Goals Conceded Per Game metrics) against historic Bristol squads.
- **Season Team Completion Sets (Panini Sticker-Album Style):**
  - View each Bristol team-season as a collectible squad set (e.g. `Men's 1s — 2024/25: 10/13 collected`).
  - **Completion rule (cleanest fit):** Every player who hit the team-season threshold is a slot in that team-season's album, and **any card version of that player** (`Career`, `Prime`, `Talisman`, `Immortal`, or `EUSA`) satisfies their slot (e.g., `Ben Naish Prime 22/23` still counts for `1s 23/24` as long as he played for `1s` in `23/24`). Optional historic **"Squad Cameos"** list displayed underneath the team sheet for players with `1+` appearance who did not hit the threshold.
  - **Milestone reward (non-consumable — players keep their squad cards):** Completing a team-season unlocks a special **Talisman** or **Immortal** card (or exclusive set reward).
- **Duos Cards in Starting 7 & Head-to-Head (`[Spoke 1/3]`):**
  - Rare 1-per-team-season pair cards using combined shared-match averages (`gpg / 2`).
  - In **Starting 7**, a Duo card occupies **1 slot** (blocking both `playerId`s elsewhere in the 7) and forms links if **either** player in the pair shares a season/match/goal with the connected slot.

## `[Spoke 4: Economy, Packs & SBCs]`
- **Prime Upgrade SBC:**
  - Trade in a qualifying `3+` season player's `Career` card + club/era fodder to craft/unlock their **`Prime`** card.
  - **Open balance question for Spoke 4:** Decide whether `Prime` cards remain pack-pullable alongside the SBC, or become **SBC-exclusive** earned upgrades (respecting the `input > output` anti-loop rule).
- **FUT-Style Special Promo Cards (`[Spoke 4/6: SBCs, Packs & Engine Boosts]`):**
  - Target players who do **not** already hold a `Talisman`, `EUSA`, or `Immortal` card, giving each promo a slight, thematic gameplay boost (kept below `Talisman` aura / `Immortal` flagship power). *(Dynamic Duos is already tracked under **Duos Cards** above.)*
  - **Dream Debut:** Scored on their very first Bristol appearance (`+10%` stat boost on Round 1).
  - **Future Stars:** Active first-season rookies (`26-27` newcomers ineligible for `Prime` yet; `+5%` Attack stats).
  - **Iron Man:** Played 100% of a team's sheeted fixtures in a season (`+10%` Appearances & Apps/Season; Campaign A Wednesday Social immunity).
  - **2s Hero (Silver Stars):** Standout 2nd-team stalwarts (`>= 70%` apps in `2s`; `+8%` boost when linked to another `2s` player).
  - **Flashback:** Comeback players who missed a gap season (year abroad/break) and returned (bridges chemistry across pre-gap and post-gap eras).
  - **Road to the Knockouts (RTTK):** Cup / Championship / Trophy knockout specialists (`+10%` Cup Apps + `+5%` in Campaign Final Match 6).
  - **Hat-Trick Hero:** Celebrates unexpected / lower-tier players who scored a hat-trick (`3+` goals) in a single match (e.g. Freddy Moorman; `+8%` Best Single Game & GPG).
  - **Shapeshifters:** Outfield players who played in goal for a one-off match (e.g. Conor Egan vs Exeter) as well as `hybridGKs` (no GK out-of-position penalty; valid in both GK and Outfield slots).
  - **Import (`[Spoke 1/6]`):** Special card for exchange students. Players and their countries will be inputted manually; potential for a 3-colour card design tailored to each player's country in Stage 6.

## `[Post-Release]` (Originally pitched for Spoke 2)
- **Daily Draft (Starting 7 Draft Mode — Deferred Post-Release):**
  - **Separate pools:** Men's Draft & Women's Draft (no Mixed). Runs **alongside** the Daily Challenge Match (Key balance tuned later in Spoke 4).
  - **Draft flow:** Randomly seeded per run (not shared across players). Pick **7 starters + 1 sub (8th pick)**, filling slots in **any order** by tapping a position. Each outfield pick = **1 of 5** (consider reducing below 5 per pick later if needed); the **GK slot** shows only GKs/hybrid GKs as **1 of 2**. Sub pick = 1 of 5 from any card (keepers allowed; ideally guarantee `>= 1` GK/hybrid among the 5).
  - **Placement:** Players can swap freely between outfield slots (incl. empty ones); only GK/hybrid GKs may occupy the GK slot. The sub doesn't count towards rating but can be swapped into the 7 to replace a weak link.
  - **Pool:** Every card in the game (all tiers, for hype). Draft odds: uniform random for now. Global Max 1 copy/`playerId` applies (picked players never reappear).
  - **Modes:** 1 rewarded run/day + unlimited unrewarded **Practice** (Practice doesn't count towards high score).
  - **High score:** Personal all-time best only (no leaderboard).
  - **Rewards:** Rating thresholds unlock up to 3 reward tiers (base = 1 random card; higher tiers e.g. Keys/packs) — `[TBD]`.
  - **Overall rating:** `[TBD]` — candidates: GPG + Chemistry, Goal Diff + Chemistry, or blended slot-percentile (`60%` stat percentile + `40%` chem `/24`). Note: team stats (GD, win rate) are skewed by small-sample seasons.

## `[Unassigned / Raw Ideas]`
- **Chemistry Explainer (`[Spoke 3/6: UI]`):**
  - Add a chemistry explanation button / visual diagram in the final release showing how `0/1/2/3` links and chemistry-scaled squad stats work.
- Separate image pool for women's cards - produce on a separate llm
- **GPG vs Somerset Unis (Bath, UWE)** (`[Spoke 1: Data & Cards]`): New stat category / filter for Goals Per Game against Somerset universities (Bath & UWE).
- **Power-up: Upgrade to Prime** (`[Spoke 2: VS Mode]`): Power-up that upgrades a player's active card to their `Prime` card for the round/match.
- **Power-up: Respin Both Cards** (`[Spoke 2: VS Mode]`): Played **before reveal** to sacrifice a bad card. Both players lose their originally played card, and both cards are respinned from each player's remaining cards (the card landed on in the respin remains in the deck).
- **Power-up: Swap Played Cards** (`[Spoke 2: VS Mode]`): Swaps your and your opponent's chosen players for the current round.

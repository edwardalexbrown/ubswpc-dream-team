# 02 — Head-to-Head (PvP: Blind Draft & Club Squad)

## Match Creation & Modes
- **WhatsApp codes only:** No public matchmaking queue and **no** public async "beat submitted decks" gauntlet (prevents the app ever looking visibly dead).
- **Play styles:** Supports both **live friend duels** and **turn-based (async)** games via shareable WhatsApp code.
- **Two Head-to-Head modes:**
  1. **Blind Draft:** Draft blindly from the club pool (hidden stats). Eligible after the match for **Deck Spin** (spend Key(s) to claim a random card from the deck you just played with).
  2. **Club Squad:** Select a **10-card Comp Deck** from your own owned cards (**minimum 20 cards** in collection required); **5** (Best of 5) or **7** (Best of 7) cards are drawn at random from that 10-card Comp Deck for the match (5-card games are higher-level; 7-card games are more varied).
     - *Future feature (Stage 6):* **Saved Decks** — save custom 5-card / 7-card decks from your collection to bring straight into Club Squad (encourages growing your overall collection while keeping strong, ready-to-play lineups).
- **Match length:** Player choice of **5-card (Best of 5)** or **7-card (Best of 7)**.
- **Pools:** Men's (Open), Women's (Female), or Mixed.
- **Max 1 copy per player:** A deck may contain at most **one version of any player (`playerId`)** (enforced in both `Blind Draft` and `Club Squad`).

## Round Flow & Tactical Hand Play
1. Draft/select deck **without seeing card stats** (rewards club knowledge).
2. Choose Power-Ups after picking decks.
3. **1-of-2 Category Selection (Snake + Neutral Decider):** Instead of pure random categories every round, players take turns choosing 1 of 2 cross-bucket categories (1 Attack/Scoring vs 1 Defence/Team/Longevity, both passing anti-dud rules) in balanced snake order with an auto-drawn final decider:
   - **Best of 5:** `A, B, B, A, Auto` (2 picks each; Round 5 auto-drawn).
   - **Best of 7:** `A, B, B, A, B, A, Auto` (3 picks each; Round 7 auto-drawn).
   - Keeping the 1-card-left final round auto-drawn eliminates unfair last-round ambushes.
4. **Question-before-card & WhatsApp async flow:** Once the round's category is set, each player picks any remaining card from their hand. In async turn-based play, the category picker chooses the category **and** locks their card in one visit; the opponent then locks their card to resolve the round immediately and, if it is their turn to pick next, picks the next category + card in the same visit (zero extra round-trips).

## Dynamic Hand Chemistry & Captain Boosts
- **Era-aware chemistry scoping & triggers:** Links evaluate strictly across the two cards' overlapping `activeSeasons` (`Prime` / `EUSA` / `Talisman` / single-season `Immortal` = single card season; `Career` = all played seasons) using per-season match counts from `chemistry.json` *(existing `1/4/8` single-season and `1/5/12` multi-season thresholds are intentionally kept as-is for now and will be tuned after playtesting the new `Career`/`Prime` pool)*:
  - **Same-season scoped link (`1` overlapping season):** Tier 1 = `1+` match, Tier 2 = `4+` matches, Tier 3 = `8+` matches in that season (or GK Perfect `5+` matches on Defence, or same-season Talisman squadmate).
  - **Multi-season scoped link (`Career + Career`, `2+` overlapping seasons):** Tier 1 = `1+` match, Tier 2 = `5+` matches or `2` overlapping seasons, Tier 3 = `12+` matches or `3+` overlapping seasons or (`10+` matches & `2` seasons).
  - **Zero overlapping seasons:** `0` regular/GK chemistry (a Talisman's global Captain Aura `+1 tier` still applies across eras, while Tier 3 `captain_squadmate` requires same-season squadmate overlap).
- **Auto-selection & re-selection:** For each stat bonus (goals, wins, etc.), the engine automatically picks the **strongest chemistry link available with another card currently left in your hand**.
- **Hand depletion rule:** Once a card is played, it **no longer grants chemistry bonuses** to the cards left in your hand, and remaining cards automatically re-select their next-best active partner.
- **Role bonuses:** Specific chemistry bonuses are tied to **Goalkeeper cards** (incentivising drafting a GK), and **Captain cards** boost other players in hand.
- **UI indicator:** Shown either as chemistry points (`1/2/3`) or by hovering/tapping a chemistry icon on each card.
- **Stat authenticity & boost formula:** Always display the card's real BUCS stat untouched, showing chemistry separately as a round modifier (`Real Stat (+X% Chem) -> Battle Score`). Uniform percentage boost by tier (initial baseline `+5% / +10% / +15%` for Tiers 1/2/3, tunable in Stage 1): higher-is-better stats use `base * (1 + pct)` (so `0` stays `0` — never invents fake goals); lower-is-better stats (`Conceded/game`, `Cleanest game`) use `base * (1 - pct)`; signed stats (`Goal Difference/game`) use `base + Math.abs(base) * pct`; `Win Rate` is capped at `100%`.

## Tiebreakers
- Applies to **all ties**:
  1. Tied cards are **returned to each player's remaining deck** (stay in play).
  2. A **new stat category is auto-drawn** immediately for the next round (not re-picked, preventing pick-farming on ties).
  3. **1v1 anti-stall rule:** If **2 draws happen in a row**, the next question is **guaranteed to have a definite winner**.

## Rewards & Wagers
- **Hard protection rule:** Players **never lose a card** from their collection unless they explicitly wager it or submit it into an SBC.
- **Match rewards:** Winning Head-to-Head matches awards **Packs** directly (no coins).
- **Post-Match Deck Spin (`Blind Draft` only):** After playing a **Blind Draft** match, players may spend **Key(s)** (baseline `1 Key`, or more for higher-tier decks) to spin the exact deck they just played with and permanently claim **1 random player card** from it into their collection.
- **Wagers:** Optional player-to-player **Key** or **card** wagers between consenting friends.

## Power-Ups (Designed & Named in Stage 6)
- Chosen after drafting decks; usable at any point in a match; must add strategy without guaranteeing an instant win.
- **Excluded:** *Next-Question Peek* (redundant because players already see the question before picking a card).
- **Candidate shortlist (names & exact numbers TBD later):**
  1. **Own-Team Stat Peek** — reveals your drafted cards' hidden stats for 1 round.
  2. **Opponent Hand Peek** — reveals the opponent's remaining cards (strong endgame tool).
  3. **Prime Form** — temporarily uses 1 card's best-ever game/season stat for 1 round.
  4. **Winter Form** (*"Winter Soldier"* concept) — boosts stats using Nov–Feb fixture records.
  5. **Chaos / Gamble** (*"VK"* concept) — high-risk stat modifier (e.g. double/halve or randomise).
  6. **Distraction** (*"Vuvuzela"* concept) — cancels opponent's chemistry bonus for 1 round.

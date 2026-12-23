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
2. **Pre-Battle Arrange (`arrange_deck`):** After drafting/selecting your deck and before Round 1's category options or auto-category are drawn/revealed, arrange your cards into a straight horizontal row (`5` or `7` slots) with live adjacency link indicators (`+1` / `+2`) and Talisman `+1` aura badges visible while stats remain hidden. Once both sides lock their order, Round 1 begins.
3. Choose Power-Ups after picking decks.
4. **1-of-2 Category Selection (Snake + Neutral Decider):** Instead of pure random categories every round, players take turns choosing 1 of 2 cross-bucket categories (1 Attack/Scoring vs 1 Defence/Team/Longevity, both passing anti-dud rules) in balanced snake order with an auto-drawn final decider:
   - **Best of 5:** `A, B, B, A, Auto` (2 picks each; Round 5 auto-drawn).
   - **Best of 7:** `A, B, B, A, B, A, Auto` (3 picks each; Round 7 auto-drawn).
   - Keeping the 1-card-left final round auto-drawn eliminates unfair last-round ambushes.
5. **Question-before-card & WhatsApp async flow:** Once the round's category is set, each player picks any remaining card from their hand. In async turn-based play, the category picker chooses the category **and** locks their card in one visit; the opponent then locks their card to resolve the round immediately and, if it is their turn to pick next, picks the next category + card in the same visit (zero extra round-trips).

## Straight-Row Adjacency Chemistry & Talisman Aura
- **Unified `0/3–3/3` card tier (replaces Attack/Defence split):** Each card in your current remaining hand gets a single chemistry tier (`0` to `3`, capped at `3/3`) equal to `min(3, leftEdgePts + rightEdgePts + talismanBonusPts)` based on its immediate neighbours in the straight row (`index - 1` and `index + 1`; row ends have `1` neighbour).
- **Adjacency edge points (`+0 / +1 / +2`):** Evaluated strictly between adjacent remaining cards using each player's **Career card full season/match history** across **all card types** (`Career`, `Prime`, `EUSA`, `Talisman`, `Immortal`, `Debut`, `Hattrick Hero`, `Iron Man`, `Fresher`, etc.) — not restricted to a card's single displayed season:
  - **`+0`:** Zero overlapping Career seasons.
  - **`+1`:** `1+` overlapping Career seasons (works across `1s`/`2s` and Men's/Women's in Mixed mode).
  - **`+2`:** `1+` shared game where **both scored** (`bySeason[sk].g >= 1` across overlapping Career seasons), **OR** either card is a Goalkeeper (`isGK === true`) with `1+` shared match (`bySeason[sk].m >= 1` across overlapping Career seasons), **OR** an active Campaign A run-only **Chemistry Drill** link (`config.runLinks`).
- **Talisman (`isCaptainCard`) across-deck boost (`+1`):** While a Talisman remains in the deck/hand, any teammate in the same hand who **appeared in that captain's team during the season they were captain** (evaluated against the teammate's full player history, regardless of which card type/season version of that teammate is in the deck and regardless of position) gains `+1` chemistry point (`min(3, leftEdgePts + rightEdgePts + talismanBonusPts)`). Once the Talisman is played, its boost leaves the hand.
- **Collapsing row & slot preservation:**
  - Playing a card in a decisive round removes it from the row so its left and right neighbours slide adjacent and immediately form a new link.
  - **Ties** return cards at their **original row index** (never reordered to the end).
  - **Campaign A mid-match Tactical Subs** replace the subbed-out card **in-place** at its current row index.
- **UI indicator:** Shown as `0/3–3/3` pips/tiers on each card plus live `+1`/`+2` connectors between adjacent cards and Talisman `★` / `+★` aura badges.
- **Stat authenticity & boost formula:** Always display the card's real BUCS stat untouched, showing chemistry separately as a round modifier (`Real Stat (+X% Chem) -> Battle Score`). Uniform percentage boost by tier (baseline `+0% / +5% / +10% / +15%` for Tiers `0/1/2/3`): higher-is-better stats use `base * (1 + pct)` (so `0` stays `0` — never invents fake goals); lower-is-better stats (`Conceded/game`, `Cleanest game`) use `base * (1 - pct)`; signed stats (`Goal Difference/game`) use `base + Math.abs(base) * pct`; `Win Rate` is capped at `100%`.

## Tiebreakers
- Applies to **all ties**:
  1. Tied cards are **returned to each player's remaining deck at their original straight-row index** (stay in play).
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

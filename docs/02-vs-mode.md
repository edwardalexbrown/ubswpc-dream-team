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
3. **Pre-Game 1-of-2 Power-Up Draft (`choose_powerup`):** After both sides lock their arranged deck order in `arrange_deck` (and before Round 1's category options or auto-category are drawn), both the player and the AI are independently offered **2 distinct random power-ups** and each chooses **1 of 2**. Each player gets **1 power-up per match** across all modes (Blind Draft, Club Squad, Campaigns A/B/C).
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
  - **Duo cards (`isDuo: true`, `playerIds`):** Evaluated against **both** constituent players and awarded the single best edge (`max` across both players — never stacking points if a criterion applies to both). Duo cards also occupy both `playerIds` for max-1-copy-per-player enforcement and cannot be placed in Starting 7.
- **Talisman (`isCaptainCard`) across-deck boost (`+1`):** While a Talisman remains in the deck/hand, any teammate in the same hand who **appeared in that captain's team during the season they were captain** (evaluated against the teammate's full player history, regardless of which card type/season version of that teammate is in the deck and regardless of position) gains `+1` chemistry point (`min(3, leftEdgePts + rightEdgePts + talismanBonusPts)`). Once the Talisman is played, its boost leaves the hand.
- **Anchor (`tier === "Anchor"`) adjacent full-chemistry aura (`3/3`):** While an **Anchor** card remains in the hand, it puts **itself and both immediate neighbours** (`index - 1` and `index + 1`) on **`3/3` full chemistry (`+15%`)**, unconditionally across seasons and genders. Once the Anchor is played in a decisive round, its aura leaves the hand and former neighbours recalculate normally. Does **not** apply in Starting 7 mode, and **`Vuvuzela`** still overrides the opponent's chemistry boost to `0%`.
- **Collapsing row & slot preservation:**
  - Playing a card in a decisive round removes it from the row so its left and right neighbours slide adjacent and immediately form a new link.
  - **Ties** return cards at their **original row index** (never reordered to the end).
  - **Campaign A mid-match Tactical Subs** replace the subbed-out card **in-place** at its current row index.
- **UI indicator:** Shown as `0/3–3/3` pips/tiers on each card plus live `+1`/`+2` connectors between adjacent cards and Talisman `★` / `+★` aura badges.
- **Stat authenticity & boost formula:** Always display the card's real BUCS stat untouched, showing chemistry separately as a round modifier (`Real Stat (+X% Chem) -> Battle Score`). Uniform percentage boost by tier (baseline `+0% / +5% / +10% / +15%` for Tiers `0/1/2/3`): higher-is-better stats use `base * (1 + pct)` (so `0` stays `0` — never invents fake goals); percentage-capped stats (`Win Rate`, `Away Win Rate`, `% Games Scored`) scale the remaining gap toward `100%` via `base + (100 - base) * pct` (`0` stays `0`, clamped to `100%`) so high-percentage cards stay separated instead of tying at `100%`; lower-is-better stats (`Conceded/game`, `Cleanest game`) use `base * (1 - pct)`; signed stats (`Goal Difference/game`) use `base + Math.abs(base) * pct`.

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

## Power-Ups (15 Finalised)
### Core Rules
- **Loadout (Pre-Game 1-of-2 Draft):** After drafting and arranging decks (and before Round 1's category is drawn), both player and AI are each offered **`2` distinct random power-ups** (`offerSize: 2`) and choose **`1` of `2`**. Every player gets **1 power-up per match** across all modes (`loadoutSize: 1`; tunable in `src/engine/config.js`).
- **Usage & consumption:** Max **1 power-up per player per round**; consumed even if the round ends in a tie.
- **Explicit timing metadata:** Every power-up declares `turnScope` (`own_pick` | `opp_pick` | `all`) and `categoryPhase` (`before_category` | `after_category` | `all`).
- **Async WhatsApp compatibility:** Zero extra round-trips (`Timeout` cannot be counter-vetoed; `opp_pick` power-ups fire on the responder's visit after the picker has already locked the category and face-down card).
- **Excluded:** *Next-Question Peek* (redundant because players already see the question before picking a card).

### Finalised 15-Power-Up Roster
| # | Name | `turnScope` | `categoryPhase` | Mechanic & Edge Cases |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **BUCS Play App** | `all` | `after_category` | Reveal the active stat for your held cards for 1 round. |
| 2 | **Score Sheet** | `own_pick` | `all` | Reveal opponent's remaining card names and tiers for 1 round. |
| 3 | **Vuvuzela** | `all` | `after_category` | Set opponent's Chemistry boost to 0 for 1 round. |
| 4 | **Timeout** | `opp_pick` | `after_category` | Choose a new category after opponent has locked their category and card (no counter-veto; scraps chosen category and deals a fresh 1-of-2 pair). |
| 5 | **VK** | `all` | `after_category` | Equal chance of doubling or halving stat for 1 round (respects effective direction, signed `goalDiffPerGame`, `100%` cap on `winRate`/`awayWinRate`; `0` stays `0`). |
| 6 | **Bomb Squad** | `all` | `all` | Swap 1 card from a lost round into a chosen hand slot (requires ≥1 lost played card; match-only). |
| 7 | **Reverse Social** | `own_pick` | `after_category` | Change direction of winning stat for chosen category (visible before opponent locks; `null` wins against numeric; `0` beats `> 0`; chemistry boosts toward flipped direction). |
| 8 | **1.5s Team** | `all` | `all` | Replace 1 chosen card in hand with a 1-of-2 (fresh blind draft from club pool, no duplicate `playerId`). |
| 9 | **1 Team 1 Dream** | `all` | `after_category` | Set played card's stat to the mean of all other cards in deck (hand + discard, excluding `null`s, before chemistry applies). |
| 10 | **Exchange Student** | `own_pick` | `all` | Swap 1 card in hand with opponent's card in the same slot. |
| 11 | **Double Pit** | `all` | `after_category` | Played card uses stat from left adjacent card in hand (requires ≥2 cards in hand; left neighbour stays in hand; chemistry uses played card's slot). |
| 12 | **Mirror Blocking** | `all` | `after_category` | Copy opponent's played raw stat this round (decided by chemistry + `VK`). |
| 13 | **Empty Vessel** | `own_pick` | `after_category` | Hide exact stat name until reveal. Opponent sees only Attack or Defence. |
| 14 | **Chairman** | `all` | `all` | Turn 1 card in hand into a Talisman for this match (`+1` chemistry to teammates in hand sharing ≥1 Career season until played). |
| 15 | **Game of Questions** | `opp_pick` | `after_category` | Reveal exact score and Chemistry of opponent's locked card. |

### Deterministic Clash Resolution Order
`Category Phase` → `Timeout` / `Game of Questions` → Pre-Lock Hand/Info (`Chairman`, `Exchange Student`, `1.5s Team`, `Bomb Squad`, `BUCS Play App`, `Score Sheet`, `Reverse Social`, `Empty Vessel`, `Double Pit`, `1 Team 1 Dream`) → `Mirror Blocking` raw-stat copy → `Vuvuzela` (`opp chem → 0%`) → Chemistry boost (toward effective direction) → `VK` (`×2`/`÷2` flip) → Compare (`eff_lower` respects `Reverse Social`, where `null` beats numeric).

### AI Power-Up Rules
- Every AI opponent uses the **same smartest situational power-up AI** regardless of stage/difficulty.
- **Pre-game draft:** AI also picks `1` of its `2` offered power-ups during `choose_powerup` using a smartest situational no-peek heuristic based solely on its own arranged hand.
- **Strict no-peeking rule:** AI never inspects hidden player cards (or player power-up offers/picks) unless it legitimately plays `Score Sheet` or `Game of Questions`.

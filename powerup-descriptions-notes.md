# Power-Up Descriptions — Current vs. Proposed (Balatro Style)

Review and edit the **Proposed** descriptions below. Once approved, we will update `src/engine/powerups.js` (`POWERUP_CATALOG`) and `docs/02-vs-mode.md`.

> **Note on UI tags:** In the Battle UI (`battle-mobile.js`, `sandbox.js`, `campaigns.js`), `turnScope` and `categoryPhase` are already displayed as separate badges next to each power-up, so descriptions focus purely on the mechanical effect and edge cases.

---

### 1. BUCS Play App
- **Timing:** `all` · `after_category`
- **Current:** Reveals the active round's exact raw stat on your own remaining hand for 1 round.
- **Proposed:** Reveal the active stat for your held cards for 1 round.

### 2. Score Sheet
- **Timing:** `own_pick` · `all`
- **Current:** Reveals the opponent's remaining card names and tiers (no stats) for 1 round; usable before or after picking category.
- **Proposed:** Reveal opponent's remaining card names and tiers for 1 round.

### 3. Vuvuzela
- **Timing:** `all` · `after_category`
- **Current:** Sets the opponent's chemistry boost to 0% for this clash.
- **Proposed:** Set opponent's Chemistry boost to 0 for 1 round.

### 4. Timeout
- **Timing:** `opp_pick` · `after_category`
- **Current:** Opponent's locked card stays locked face-down; scraps their chosen category; deals a fresh cross-bucket 1-of-2 pair excluding the scrapped category; user picks the new category and locks their card. No counter-veto.
- **Proposed:** Choose a new category after opponent has locked their category and card.

### 5. VK
- **Timing:** `all` · `after_category`
- **Current:** 50/50 coin flip on user's post-chemistry Battle Score (×2 or ÷2, respecting effective win direction, signed goalDiffPerGame, and 100% cap on winRate/awayWinRate; 0 stays 0).
- **Proposed:** Equal chance of doubling or halving stat for 1 round.

### 6. Bomb Squad
- **Timing:** `all` · `all` · *Target*
- **Current:** Requires ≥1 lost played card. Swaps 1 card from a lost round back into a chosen slot in your remaining hand (updates straight-row chemistry & Talisman aura immediately; match-only).
- **Proposed:** Swap 1 card from a lost round into a chosen hand slot.

### 7. Reverse Social
- **Timing:** `own_pick` · `after_category`
- **Current:** Visible before opponent locks. Flips the active stat's win direction (higher ↔ lower). null (N/A) wins against any numeric value (and ties another null); 0 already beats >0 when flipped to lower. Chemistry boosts toward the flipped winning direction.
- **Proposed:** Change direction of winning stat for chosen category.

### 8. 1.5s Team
- **Timing:** `all` · `all` · *Target*
- **Current:** Replaces 1 chosen card in your hand with a fresh 1-of-2 blind draft from the club pool (no duplicate playerId) in that exact slot.
- **Proposed:** Replace 1 chosen card in hand with a 1-of-2.

### 9. 1 Team 1 Dream
- **Timing:** `all` · `after_category`
- **Current:** Replaces your played card's raw stat with the arithmetic mean of the rest of your full match deck (all other cards in hand + discard, excluding nulls) before chemistry applies; played card is still discarded on decisive rounds.
- **Proposed:** Set played card's stat to the mean of all other cards in deck.

### 10. Exchange Student
- **Timing:** `own_pick` · `all` · *Target*
- **Current:** Swaps one of your edge cards (first or last slot in hand) with 1 random card from the opponent's remaining hand into each other's exact row slot.
- **Proposed:** Swap first or last card in hand with 1 random card from opponent's hand.

### 11. Double Pit
- **Timing:** `all` · `after_category` · *Target*
- **Current:** Requires ≥2 cards in hand. Play and discard a card while borrowing an adjacent neighbour's raw stat for the clash (neighbour stays in hand; chemistry uses the played card's slot).
- **Proposed:** Needs ≥2 cards in hand. Play a card using an adjacent neighbour's raw stat (neighbour stays in hand; Chemistry uses played card's slot).
- **Note (to implement later):** Change to borrow the raw stat of the card **to the left** of the played card (instead of choosing an adjacent neighbour), to balance better and reduce clicking.
- **Description once changed:** Played card uses stat from left adjacent card in hand.

### 12. Mirror Blocking
- **Timing:** `all` · `after_category`
- **Current:** Copies the opponent's played card's raw stat for this clash, deciding the round by chemistry (+ VK if played).
- **Proposed:** Copy opponent's played raw stat this round.

### 13. Empty Vessel
- **Timing:** `own_pick` · `after_category`
- **Current:** Hides the exact stat name from the opponent until reveal; opponent only sees the bucket (Attack or Defence).
- **Proposed:** Hide exact stat name until reveal. Opponent sees only Attack or Defence.

### 14. Chairman
- **Timing:** `all` · `all` · *Target*
- **Current:** Designates 1 card in your hand as a temporary Talisman for the rest of the match (+1 chemistry to every teammate in hand sharing ≥1 Career season until played).
- **Proposed:** Turn 1 card in hand into a Talisman for this match.

### 15. Game of Questions
- **Timing:** `opp_pick` · `after_category`
- **Current:** Reveals the exact active Battle Score (and chemistry tier) of the opponent's locked face-down card before you pick yours.
- **Proposed:** Reveal exact score and Chemistry of opponent's locked card.

# 05 — Store, Packs, SBCs, Casino & Economy

## Core Economy Rules
- **Zero coins, 100% virtual:** No coins and no real-money purchases or cash-outs ever. **Keys** are the single account currency, kept intentionally small (whole numbers, e.g. `1–5 Keys` per item).
- **Direct pack rewards:** Head-to-Head and Campaign match wins award **Packs** directly.
- **Consistent pack weights:** Existing collection never skews drop rates; duplicates occur naturally and feed SBCs or Trading (no quick-sell needed).
- **Gender toggle:** Quick draggable horizontal toggle `Men | Mixed | Women` (defaults to `Mixed` in the centre for new users; each section remembers the user's last setting).

## Earning Keys (Strictly Controlled Faucets)
- **Daily Challenge Match (1/day):** Beat today's curated solo match → **`+3 Keys`**.
- **Dedicated Key SBCs:** Submit fodder/duplicates meeting requirements → **`+1 Key`** (or **`+2 Keys`** for harder era/high-stat Key SBCs). *Anti-loop rule: input card count must always exceed max cards obtainable from spending those Keys.*
- **Daily Spin:** Free daily spin awarding bonus packs, with a rare **`+1 Key`** jackpot tile.
- **Mastermind Daily Codes (Stage 6):** Redeem daily code from UBSWPC Mastermind (1/user/day) for a bonus pack or Key reward *(Mastermind edits stay strictly in `UBSWPCquiz`)*.

## Spending Keys & Pack Ladder (Lowest -> Highest, baseline tunable in Stage 4)
1. **Regular Single Pack** (1 player — earned directly from matches / Standard Bin SBCs)
2. **Deck Spin** (`5 Keys` — post-match in **Blind Draft**; randomly claim 1 player's **`Career`** card from the deck you just played with, rather than special/talisman versions; includes a **spin animation**)
3. **Regular Player Pick (1 of 3)** (`1 Key` or match/SBC reward)
4. **Regular Player Pick (1 of 5)** (`2 Keys`)
5. **Goalkeeper Pack** (1 GK, no choice — **always Mixed-only**, e.g. `2 Keys`)
6. **Captains Pack** (1 Captain, no choice — **always Mixed-only**, e.g. `2 Keys`)
7. **Special Pack** (1 special player, no choice, e.g. `3 Keys`)
8. **Prime Upgrade SBCs (SBC-Only):** **`Prime`** cards are **not pack-pullable** — earned exclusively by upgrading a player's `Career` card + club/era fodder via SBC.

## Pack & Spin Animations (Planned)
- **Deck Spin Animation:** Visual wheel/reel spin landing on the claimed player's **`Career`** card.
- **Pack Reveal Animation (Stat Tease):** Reveals clues sequentially (**4 seconds each**, each replacing the previous) before revealing the card:
  1. **Appearances** (4s)
  2. **Teams & Seasons** (4s)
  3. **GPG** — or **Average Goals Conceded** for Goalkeepers (4s)
  4. **Card Reveal**

## Squad Building Challenges (SBCs — Temporary Name)
- Primary sink for duplicates and unwanted fodder (accepts **both duplicates and non-duplicates**).
- **Fixed for everyone** and stays locked/unchanged once completed.
- **Rewards:** Completing an SBC awards either **Packs to unlock** (some packs are **SBC-exclusive**) or **Keys** (Dedicated Key SBCs).
- **Tiers & rules:**
  - **Standard Bin:** Submit 3 players -> 1 random pack.
  - **Dedicated Key SBCs:** Submit fodder/duplicates -> **`+1 Key`** (or **`+2 Keys`** for harder challenges; input count strictly > Key output value).
  - **Era Challenges (~5 players):** Split seasons into two balanced 3-year eras:
    - *Early Era (`2021/22–2023/24`)* — requirements must lean on appearances/win rate because Women's 1s/2s & Men's 2s lack full early goal sheets.
    - *Modern Era (`2024/25–2026/27`)* — full stat requirements available.
  - **Daily Single-Shot SBCs:** Fixed daily challenges for targeted reward packs or Keys (e.g. 1s player, 20+ goals player, rare Prime Moments odds). Requirements scale with card desirability (total apps, min GPG) without requiring exact player combos.
  - **GK & Captain SBCs:** Pricier than regular bins and **always Mixed-only** (both submitted players and reward packs use the Mixed pool).
  - **Top-Tier SBCs (Prime Moments, EUSA):** Highest requirements (e.g. 1s appearances, high GPG).

## Other Economy Features
- **Rotating Store:** Rotating featured/special players unlocked directly with **Keys** (e.g. `2–5 Keys`).
- **Daily Spin:** Free daily spin for bonus packs (plus rare `+1 Key` tile).
- **Key Casino Mini-Games (e.g. Key Roulette):** Whole-number Key wagers (`1+ Key`) tuned strictly as a **Key sink (`EV < 1.0`)**, e.g. 20-slot roulette (9 Red / 9 Black / 2 Green → `1 Key` bet pays `2 Keys` on Red/Black for `0.90` EV).
- **Player-to-Player Trading:** Swap cards with friends; every trade is written to a **Dev/Admin Trade History Log** (with anti-alt guardrails in Stage 5).
- **Mastermind Daily Codes:** Redeem daily codes earned from UBSWPC Mastermind dailies (1/user/day for bonus pack/Key rewards; Mastermind edits stay strictly in `UBSWPCquiz`).

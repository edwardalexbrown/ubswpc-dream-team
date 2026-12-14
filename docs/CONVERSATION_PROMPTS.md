# Conversation Prompts & Model Guide (Low-Token Playbook)

Use **1 Main Hub conversation** + **1 focused Spoke conversation per stage**. Start a fresh Spoke chat for each stage so context stays tiny and accurate.

## Quick Workflow Cheat-Sheet
- **Parallel safety:** While a Spoke is actively running, keep other chats discussion-only (no file edits or git commits) until the Spoke commits.
- **Random ideas:** Drop ideas into the Main Hub anytime; between Spokes they get filed in `docs/IDEAS_BACKLOG.md` tagged by target Spoke.
- **Closing a Spoke:** Ask the Spoke to *"Update `PROJECT_STATUS.md`, commit cleanly, and give me a 3-line Hub Handoff."*
- **Save turns & quota:** Batch small edits as `1. ... 2. ... 3. ...`, downshift to **Gemini 4 Hydrogen (Medium)** for quick edits, and run `/compact` when the Hub gets long.

---

## Which Antigravity Model to Pick (Save Quota, Keep Quality)
| Conversation Type | Best Model Choice | Why |
| :--- | :--- | :--- |
| **Main Hub** (rules, game balance, planning next step) | **Gemini 4 Neon (Medium)** or **Claude Opus 5.5** | Sharp reasoning & balance checks; Claude uses a separate quota pool from Gemini. |
| **Spoke Coding Stages** (building engine, backend, campaigns) | **Orchestrator** (Neon/Claude Planner + Hydrogen Executor) | High-tier model plans cleanly; fast Hydrogen writes/tests code cheaply. |
| **Quick Edits & Plain UI** (doc tweaks, GK list, CSS, pack weights) | **Gemini 4 Hydrogen (Medium)** | Fastest and uses ~8x less shared Gemini quota than top reasoning tiers. |
| **Hard Architecture / Security** (Stage 5 D1 schema, atomic trades) | **Gemini 4 Neon (High)** or **Orchestrator** | Prevents subtle economy bugs and race conditions before deploying. |

---

## 1. Main Hub Conversation (Starter Prompt)
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, and `docs/00-overview-and-arch.md`. Do not read the rest of `docs/` unless I ask about a specific system. Summarise where UBSWPC Dream Team stands, list our open `[TBD]` decisions, and wait for my direction.

---

## 2. Spoke 0 — Data Pipeline & Card Audit
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, `data/README.md`, and `docs/01-data-and-cards.md`. Using `data/raw/bucs_play_raw.json` and `data/raw/corrections.json`, write `scripts/build_cards.py` to enforce the eligibility rules, calculate normalised stats and chemistry pairs, print a complete Open vs Female data-coverage report, and export a simple list of players for me to tag Goalkeepers and approve Prime Moments. Keep UI/code token-light.

---

## 3. Spoke 1 — Dev Sandbox & Core Head-to-Head Engine
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, and `docs/02-vs-mode.md`. Build the pure JS Head-to-Head engine in `src/engine/` (Blind Draft & Club Squad, 5 or 7 cards, hidden-stat draft, 1-of-2 cross-bucket snake categories, question-before-card rounds, dynamic 3-tier hand chemistry + GK/Captain boosts, tiebreaker deck-return + 2-draw guarantee) and a super plain, zero-art Dev Sandbox HTML page in `src/ui/` so I can inspect all cards and playtest vs AI locally.

---

## 4. Spoke 2 — Solo Campaigns
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, and `docs/03-campaigns.md`. Build the Monthly Calendar Campaign (1-of-3 7-card draft + 3 random subs, Wed/Sat matches, gender-specific Training Shop days, run-only BUCS points, fixed historic ladder first), the Collection Campaign (5 choices of 2 every 2 games), and the Daily Challenge Match (+1 Key/day) in `src/engine/` with a plain test UI in `src/ui/`.

---

## 5. Spoke 3 — Collection & Starting 7
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, and `docs/04-collection-starting7.md`. Build the Collection browser and Starting 7 lineup builder in `src/engine/` and `src/ui/` with the Chemistry View vs Position View toggle, water polo link map, Orange/Green/Perfect links, out-of-position GK penalty, and Historic Bristol Squad stat comparison.

---

## 6. Spoke 4 — Economy, Packs, SBCs & Casino
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, and `docs/05-economy-packs-sbcs.md`. Build the Keys + Direct Packs economy engine (no coins) (`src/engine/`) and plain-UI test tools (`src/ui/`): Men/Mixed/Women draggable toggle, pack opening + Deck Spin + Dev Free Pack Tester, Key-unlocked Rotating Store, SBC validator (Standard Bin, Dedicated Key SBCs, 2 Eras, Daily, Mixed-only GK/Captain, Prime/EUSA), Daily Spin, and Key Roulette tuned to EV < 1.0.

---

## 7. Spoke 5 — Cloudflare Backend, Auth & WhatsApp Head-to-Head
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, and `docs/06-backend-hosting.md` (plus `docs/02-vs-mode.md` only for match/trade endpoints). Scaffold Cloudflare Pages + Workers + D1 (`src/worker/`), Google OAuth + usernames, server-authoritative Keys/packs/Deck Spins/SBCs/trades, mobile app-switch resilient WhatsApp live & turn-based Head-to-Head codes, Key/card wagers, and the Dev Trade History Log.

---

## 8. Spoke 6 — Power-Ups, Procedural Campaigns & Visual Polish
> Read only `AGENTS.md`, `PROJECT_STATUS.md`, `docs/00-overview-and-arch.md`, and `docs/02-vs-mode.md`. Let's finalise the named Power-Ups, Saved Club Squad Decks, enable procedural Monthly Campaigns, hook up Mastermind Daily code redemption, and apply the chosen card & UI visual theme (Retro or Modern).

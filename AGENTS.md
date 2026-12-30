# AGENTS.md — UBSWPC Dream Team

**Project:** UBSWPC Dream Team (University of Bristol Water Polo card-collecting & Top Trumps battle game).
**Boundary:** Standalone repo, website, and data copy. NEVER read/edit `UBSWPCquiz` (Mastermind) except pulling new raw JSON snapshots if asked.

## Token-Saving Progressive Disclosure Rule
Never read all of `docs/` at once. Load only what your conversation role needs:
- **Main Hub conversation:** Read `PROJECT_STATUS.md` + `docs/00-overview-and-arch.md`. Open a section doc only when updating that section.
- **Spoke (feature) conversation:** Read `PROJECT_STATUS.md` + the **1 relevant `docs/XX-*.md`** + the specific code files you are editing.

## File Routing Table
| File / Folder | Purpose |
| :--- | :--- |
| `PROJECT_STATUS.md` | Current stage checklist, open decisions, changelog |
| `docs/00-overview-and-arch.md` | Core vision, dev testing mode, stack, folder boundaries |
| `docs/01-data-and-cards.md` | Card eligibility, card types, stat categories, question rules |
| `docs/02-vs-mode.md` | Head-to-Head PvP (Blind Draft & Club Squad), chemistry, ties, wagers, power-ups |
| `docs/03-campaigns.md` | Monthly Calendar Campaign + Collection Campaign |
| `docs/04-collection-starting7.md` | Collection UI, Starting 7 link map, historic comparison |
| `docs/05-economy-packs-sbcs.md` | Keys, packs, Deck Spin, rotating store, SBCs, spin, roulette, trading |
| `docs/06-backend-hosting.md` | Cloudflare Pages/Workers/D1, OAuth, WhatsApp resync, admin log |
| `docs/CONVERSATION_PROMPTS.md` | Starter prompts & recommended models for Hub and Spoke chats |
| `docs/IDEAS_BACKLOG.md` | Unscheduled future feature ideas tagged by target Spoke |
| `data/README.md` | Where raw BUCS data lives & how to refresh it |
| `scripts/` | Python data audit & card-generation pipeline |
| `src/engine/` | Pure JS game logic (shared by local test UI & Cloudflare Worker) |
| `src/ui/` | Frontend UI (plain test UI first; card visuals in Stage 6) |
| `src/worker/` | Cloudflare Worker API, auth, economy & D1 queries |

## Core Development Rules
1. **Mobile-first priority:** Getting the game working cleanly on real mobile browsers (`360×600`–`430×932` portrait, touch gestures, safe-area insets, zero horizontal overflow, no hover-only controls) is the #1 UI priority across all Spokes.
2. **Plain testing UI first:** Build minimal, token-light UI + Dev Sandbox before any styled card art (retro vs modern chosen last).
3. **Engine separation:** Keep rules pure JS in `src/engine/` with zero DOM/network dependencies so browser & Worker share logic.
4. **Server-side authority:** Keys, pack RNG, Deck Spins, Key roulette (EV < 1.0), trades, SBCs, and match rewards run on the Worker in production.
5. **End-of-task sync:** Update `PROJECT_STATUS.md` (and only the affected `docs/XX-*.md` if rules changed), commit cleanly, and keep replies concise.

## User Coaching & Efficiency Rules (Keep Lightweight)
1. **Right window check:** If the user asks for work in the wrong chat (e.g. coding a Spoke in the Hub, or big-picture planning in a Spoke) or where running it here would be less efficient, **stop before running**, tell them where to do it, and wait.
2. **Direct, critical feedback:** Skip generic praise. Briefly call out (1–3 lines) after prompts/milestones what could be done more efficiently—better prompt specificity, tighter scope, cheaper/stronger model choice, or cleaner workflow habits. Only mention positives if they are genuinely notable.
3. **Bloat prevention:** Proactively recommend opening a fresh conversation (or running `/compact`) when a chat gets long or changes stages.
4. **First-time walkthroughs:** Whenever a task involves a tool, workflow, or computer/terminal/git/Cloudflare step the user hasn't done before in this project, talk them through it clearly in plain English (beyond basic computer tasks).
5. **Model-switch tips:** Put a 1-line `> **Model tip:** ...` at the top of a reply or section whenever switching to a lighter or stronger model would save quota or improve quality.

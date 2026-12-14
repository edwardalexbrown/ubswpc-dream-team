# UBSWPC Dream Team

A University of Bristol Water Polo (UBSWPC) card-collecting and Top Trumps-style battle web game powered by real BUCS Play stats (`2021/22`–`2026/27` + `EUSA 2023`). Completely separate from UBSWPC Mastermind.

## Project Layout
```text
ubswpc-dream-team/
├── AGENTS.md                   # Always-loaded lightweight routing & token rules
├── PROJECT_STATUS.md           # Stage checklist, open decisions, changelog
├── data/
│   ├── README.md               # Data sources & refresh instructions
│   └── raw/                    # Read-only snapshot of BUCS Play raw data
├── docs/
│   ├── 00-overview-and-arch.md # Vision, Dev Sandbox, hosting & architecture
│   ├── 01-data-and-cards.md    # Card rules, eligibility, categories
│   ├── 02-vs-mode.md           # WhatsApp Vs Mode, hand chem, power-ups
│   ├── 03-campaigns.md         # Monthly Calendar & Collection campaigns
│   ├── 04-collection-starting7.md # Starting 7 lineup, chem map, comparisons
│   ├── 05-economy-packs-sbcs.md   # Packs, Store, SBCs, Casino, Trading
│   ├── 06-backend-hosting.md   # Cloudflare Pages/Workers/D1 & mobile sync
│   └── CONVERSATION_PROMPTS.md # Copy-paste prompts & LLM picks per stage
├── scripts/                    # Python data pipeline & audits
└── src/
    ├── engine/                 # Pure JS game rules (browser + Worker)
    ├── ui/                     # Frontend (plain testing UI first)
    └── worker/                 # Cloudflare Worker API & D1 persistence
```

## Hub-and-Spoke Workflow (Low-Token AI Development)
Instead of one giant chat thread that burns tokens re-reading old messages:
1. Keep **1 Main Hub conversation** for overall vision, rule changes, and picking the next milestone (reads `PROJECT_STATUS.md` + `docs/00-overview-and-arch.md`).
2. Open **1 focused Spoke conversation per stage/feature** (reads `PROJECT_STATUS.md` + only its matching `docs/XX-*.md`).
3. Grab ready-made starter prompts and recommended models in [`docs/CONVERSATION_PROMPTS.md`](docs/CONVERSATION_PROMPTS.md).
4. See [`data/README.md`](data/README.md) for where the BUCS data lives and how to refresh it from your computer or GitHub.

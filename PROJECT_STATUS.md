# UBSWPC Dream Team — Project Status

**Current Stage:** Stage 0a Complete — Spec Modularised & Repo Initialised (Ready for Stage 0b: Data Pipeline & Audit)

## Build Roadmap
- [x] **Stage 0a:** Create standalone repo, thin `AGENTS.md`, section docs, and copy raw BUCS data snapshot
- [ ] **Stage 0b:** Data audit & `scripts/build_cards.py` (eligibility, stat coverage report, GK tagging list, top-3 league table screenshots, approved Prime Moments list)
- [ ] **Stage 1:** Plain-UI Dev Sandbox + Core Vs Mode engine (local browser, zero backend; test balance & packs for free)
- [ ] **Stage 2:** Solo Campaigns (Monthly Calendar Draft + Collection Campaign)
- [ ] **Stage 3:** Collection Browser & Starting 7 Builder (water polo link map + historic comparison)
- [ ] **Stage 4:** Economy, Packs, Rotating Store, SBCs, Daily Spin, Roulette (EV < 1.0) & Dev Pack Tester
- [ ] **Stage 5:** Cloudflare Pages + Workers + D1 Backend, Google Auth, Mobile-Resilient WhatsApp Vs Mode, Wagers & Dev Trade Log
- [ ] **Stage 6:** Named Power-Ups, Procedural Campaigns, Mastermind Daily Coin Codes & Retro/Modern Visual Skin

## Open Decisions Queue (`[TBD]`)
1. **Goal Difference stat:** Confirm whether to keep or drop *Average Goal Difference per game while on sheet* (see `docs/01-data-and-cards.md`).
2. **Campaign Vs Team Stats:** Choose **Option A** (pure Best-of-7 individual rounds; team stats shown as pre-match rating) vs **Option B** (6 individual rounds + 1 full-squad comparison round) in `docs/03-campaigns.md`.
3. **Training Shop & Subs:** Pick extra Training Shop items and extra subs bench functionality in `docs/03-campaigns.md`.
4. **GK & Captain Pack Gender Rule:** Confirm both GK and Captain packs/SBCs stay strictly gender-specific (`docs/05-economy-packs-sbcs.md`).
5. **GK Perfect Link Edge Case:** Confirm how a GK earns a "Perfect Link" in Starting 7 since GKs rarely score (`docs/04-collection-starting7.md`).
6. **Card & UI Aesthetic:** Choose **Retro** vs **Modern** style in Stage 6 (after core gameplay is tested and locked).
7. **Custom Domain:** Decide later in Stage 5/6 whether to stay on free `*.pages.dev` or buy a club domain.

## Changelog
- **2026-12-14:** Initialised standalone `ubswpc-dream-team` repo with Hub-and-Spoke `.md` docs and raw BUCS Play data snapshot.

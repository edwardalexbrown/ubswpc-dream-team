# Data Sources & Refresh Guide

## Included Snapshot (Ready to Use)
Raw BUCS data is already copied into `data/raw/` so this repo is 100% self-contained:
- `data/raw/bucs_play_raw.json` (882 KB — 214 played matches, 224 players, `2021/22`–`2026/27` + `EUSA 2023`, 192 fixtures with opponent sheets)
- `data/raw/corrections.json` (58 KB — hand-entered team sheets, captains, `notCaptains`, player aliases, `displayNames`, `EUSA 2023`)

## Upstream Source (Read-Only Reference)
- **GitHub repository:** `https://github.com/edwardalexbrown/UBSWPCquiz`
- **Key upstream paths:** `data/bucs_play_raw.json`, `data/corrections.json`, `scripts/scrape_bucs_play.js`
- **Important:** Never modify `UBSWPCquiz` from this project. Only copy updated files *out* into `ubswpc-dream-team/data/raw/`.

## How to Refresh Data From Your Computer or GitHub
1. **From GitHub (`UBSWPCquiz`):** Download updated `data/bucs_play_raw.json` and `data/corrections.json` from `edwardalexbrown/UBSWPCquiz` (or copy them from your local `UBSWPCquiz/data/` folder) and overwrite the files in `data/raw/`.
2. **Fresh BUCS Play scrape:** Run `scripts/scrape_bucs_play.js` from `UBSWPCquiz` in Chrome DevTools while logged into `bucs.playwaze.com`, save the downloaded JSON as `data/raw/bucs_play_raw.json` (with `corrections.json` kept in sync).
3. **Rebuild cards (Stage 0b+):** Run `python3 scripts/build_cards.py` to regenerate card pools, chemistry matrices, and campaign squad data.

## Club Metadata Files (Created in Stage 0b)
- `data/goalkeepers.json` — manual GK (and optional position) tags approved by dev
- `data/league_top3.json` — top-3 teams per division/season from user's league-table screenshots
- `data/immortals.json` — dev-approved Immortal cards & boosted stat overrides (added incrementally; max 1 per player)

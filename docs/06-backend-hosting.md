# 06 — Backend, Hosting & Mobile Resilience

## Hosting Stack (£0/month, Zero Card Required)
- **Frontend:** **Cloudflare Pages** (static SPA + `src/engine/` shared JS, starts on free `*.pages.dev`; custom domain optional later).
- **API & Auth:** **Cloudflare Workers** (`100,000` free requests/day, hard-capped free tier so no surprise bills).
- **Database:** **Cloudflare D1** (serverless SQLite — `5M` reads/day, `100k` writes/day, `5 GB` storage free; **never pauses** on inactivity).

## Authentication & Admin Access
- **Google OAuth 2.0** handled in the Worker (signed HTTP-only session cookie / JWT).
- On first login, player chooses a unique custom **username**.
- **Dev/Admin access:** Controlled via `DEV_EMAILS` environment variable on Cloudflare (unlocks the Trade History Log, economy tuning, and live card inspection).

## Core D1 Schema (Built in Stage 5)
- `users` (`id`, `google_sub`, `email`, `username`, `keys`, `prefs_json`, `created_at`)
- `inventory_cards` (`id`, `user_id`, `card_id`, `source`, `locked_in_sbc_or_wager`, `acquired_at`)
- `starting_seven` (`user_id`, `pool_mode`, `slots_json`, `updated_at`)
- `matches` (`code`, `mode`, `pool`, `deck_size`, `is_live`, `wager_json`, `status`, `p1_id`, `p2_id`, `state_json`, `updated_at`)
- `campaign_runs` (`id`, `user_id`, `type`, `state_json`, `updated_at`)
- `trades` (`id`, `from_user_id`, `to_user_id`, `offer_json`, `status`, `created_at`) — powers the Dev Trade History Log
- `sbc_completions` (`user_id`, `sbc_key`, `completed_at`)
- `daily_claims` (`user_id`, `claim_type`, `date_key`, `created_at`) — enforces 1x/day Daily Challenge Match (+1 Key), Daily Spin, Daily SBC, and Mastermind Daily Code
- `audit_log` (`id`, `user_id`, `action`, `delta_keys`, `meta_json`, `created_at`)

## Mobile App-Switching & WhatsApp Code Resilience
- **Problem:** Mobile browsers pause JS timers/WebSockets when switching to WhatsApp.
- **Solution:**
  1. Every draft pick, round move, power-up, and match code is persisted to **D1 immediately**.
  2. Browser caches the active `match_code` and tab state in `localStorage`.
  3. On `document.visibilitychange` (`visible`) and `window.pageshow`, the client immediately calls `GET /api/matches/:code` to snap seamlessly back to the latest server state (while polling every `1.5–2s` during active turns).

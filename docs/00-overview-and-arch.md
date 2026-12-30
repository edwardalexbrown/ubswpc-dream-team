# 00 — Overview & Architecture

## Vision & Identity
- **Game:** **UBSWPC Dream Team** — University of Bristol Water Polo card-collecting & Top Trumps-style battle game.
- **Data:** Real BUCS Play stats (`2021/22` onwards + `EUSA 2023`).
- **Separation:** 100% separate repo, website, and data copy from UBSWPC Mastermind. Never edits Mastermind.
- **Visuals:** Custom digital cards with **no real player photos**. Final visual style (**Retro vs Modern**) chosen in Stage 6.
- **Global deckbuilding rule (Max 1 copy per player):** Players may only field **one version of any player (`playerId`)** at a time in any Head-to-Head deck, Campaign squad, or Starting 7.

## Dev / Testing Mode First (Token-Light Build Strategy)
- **Stage 1–4 UI rule:** Build a **minimal, plain, token-light testing UI** displaying all real stats, inputs, and buttons before spending effort/tokens on styled card art or animations.
- **Dev Sandbox (local / admin-only):**
  - Browse and inspect every generated card, eligibility decision, and stat value.
  - Open any pack for free to test drop weights, pool distribution, and feel.
  - Manually add/remove cards in a test collection and tweak economy/Key & pack values.

## Shared Profile & Gender Modes
- **Auth & profile:** Google Sign-In + custom player username.
- **Shared account:** One account, collection, pack inventory, and virtual Key balance across every mode.
- **Mode / Pool separation:** Separate pools and modes for **Men's (Open)**, **Women's (Female)**, and **Mixed**.
- **Horizontal pool toggle (Shop & SBCs):** Quick draggable 3-way switch `Men | Mixed | Women`:
  - `Mixed` sits in the centre and is the default for new users.
  - Each section saves the user's last choice persistently.

## Hosting, Anti-Cheat & Mobile Resilience
- **Hosting:** **Cloudflare Pages** (frontend) + **Cloudflare Workers** (API) + **Cloudflare D1** (SQLite database) — **£0/month**, no credit card required, never pauses on inactivity. Starts on `*.pages.dev`; custom domain optional later.
- **Server-authoritative economy:** Keys, pack rolls, Deck Spins, Key roulette, SBCs, trades, and match rewards are validated server-side (never trusted from browser memory/DevTools).
- **Mobile app-switching:** Players must be able to switch from the browser to WhatsApp to send/copy match codes and return without disconnecting or losing match state (handled via immediate D1 saves + tab-focus resync).

### Mobile-First Priority
- **Top UI priority:** Making the game work reliably and smoothly on real mobile browsers (`360×600` to `430×932` portrait, including short heights when browser chrome/address bars are visible) takes precedence over desktop polish.
- **Touch-first rules:** No hover-only controls or information, `env(safe-area-inset-*)` padding for notched phones, `overscroll-behavior: none` / `contain` to prevent accidental pull-to-refresh during card drags, proper `touch-action` discipline (`none` on draggable card docks, `manipulation` on tap UI), and `-webkit-tap-highlight-color: transparent` for crisp 8-bit feedback.
- **Fullscreen mobile entry:** Use `?play=1` (and `?play=1&mode=campaign-a` / `?play=1&tab=campaign-a&autostart=1`) to launch straight into zero-scroll fullscreen mobile play without Dev Sandbox chrome.

## Code Boundaries
- `src/engine/` — Pure JS game rules (card eligibility, question picker, hand chemistry, tiebreakers, campaign generator, SBC validator). Zero DOM/browser/Worker APIs so tests, local Dev Sandbox, and Cloudflare Worker share the exact same logic.
- `src/ui/` — Frontend views & state sync.
- `src/worker/` — HTTP routes, Google OAuth, D1 persistence, admin/dev tools.
- `scripts/` — Offline Python data builder (`build_cards.py`) exporting clean JSON for `src/`.

---
name: route
description: >-
  Route a UBSWPC Dream Team task to the right Spoke/Hub conversation, model tier,
  and progressive-disclosure starter prompt without executing the task. Trigger
  when the user invokes /route <task> or asks which spoke, model, and prompt to use.
---

# `/route` — Spoke, Model & Prompt Router

Use this skill whenever the user invokes `/route <task>` or asks which Spoke, model, and starter prompt to use for a task.

## Hard Rules
1. **Do NOT execute the task.** Do not edit project files, run tests, or perform the requested investigation.
2. **Do NOT read full target files or all of `docs/`.** Only check for an exact filename or path if the user named one loosely (e.g., checking casing/extension).
3. **Keep the response compact and directly copy-pasteable.**

---

## Spoke & Model Routing Table

| Spoke / Conversation | Primary Docs & Paths | Use For | Recommended Model |
| :--- | :--- | :--- | :--- |
| **Main Hub** | `AGENTS.md`, `PROJECT_STATUS.md`, `docs/00-overview-and-arch.md`, `docs/IDEAS_BACKLOG.md` | Big-picture rules, balance, roadmap, cross-stage decisions | **Gemini 4 Neon (Medium)** or **Claude Opus 5.5** |
| **Spoke 0 — Data & Cards** | `docs/01-data-and-cards.md`, `data/`, `scripts/build_cards.py` | Card eligibility, BUCS audits, special card candidates | **Gemini 4 Neon (Medium)** for research/design; **Orchestrator** or **Gemini 4 Hydrogen (Medium)** for script edits |
| **Spoke 1 — Head-to-Head Engine & Sandbox** | `docs/02-vs-mode.md`, `src/engine/`, `src/ui/` | Core battle rules & sandbox | **Orchestrator** |
| **Spoke 2 — Solo Campaigns** | `docs/03-campaigns.md` | Campaigns A/B/C | **Orchestrator** |
| **Spoke 3 — Collection & Starting 7** | `docs/04-collection-starting7.md` | Collection browser, Starting 7 builder | **Orchestrator** |
| **Spoke 4 — Economy, Packs & SBCs** | `docs/05-economy-packs-sbcs.md` | Keys, packs, store, SBCs, roulette | **Orchestrator** |
| **Spoke 5 — Backend, Auth & WhatsApp H2H** | `docs/06-backend-hosting.md`, `src/worker/` | Cloudflare D1/Workers, OAuth, atomic trades | **Gemini 4 Neon (High)** or **Orchestrator** |
| **Spoke 6 — Power-Ups & Visual Polish** | `docs/00-overview-and-arch.md`, `docs/02-vs-mode.md` | Power-ups, procedural campaigns, Retro/Modern skin | **Orchestrator** (or **Gemini 4 Hydrogen (Medium)** for CSS/small UI) |
| **Quick Edits / Plain UI / Docs** | Active Spoke's relevant doc + target files | CSS, copy, config tweaks, small bugfixes | **Gemini 4 Hydrogen (Medium)** in the Active Spoke |

---

## Required Output Format

Reply with these 4 sections in order:

1. **Recommended Spoke:** State whether to use a **new** or **existing** Spoke/Hub chat and give a 1-line reason.
2. **Recommended Model:** Name the model tier from the table above and give a 1-line reason.
3. **Copy-Paste Starter Prompt:** Provide a fenced blockquote or prompt enforcing:
   - Progressive disclosure (`Read only AGENTS.md, PROJECT_STATUS.md, ...` — never all of `docs/`).
   - Exact verified filenames/paths.
   - Whether to stay **read-only** (research/Q&A first) or **edit & test**.
4. **Quick feedback:** Include 1–2 lines **only if** something in the request was ambiguous or could save a turn. Omit if everything is already clear.

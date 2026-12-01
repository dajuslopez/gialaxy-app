---
name: scrum-standard
description: Runs Standard Scrum workflow with automated risk classification, mandatory real-app click-through + screenshot QA, Risk-Based Guided UAT, and Owner-only Claude audit checkpoints.
---
# Workflow: Standard Scrum (`/scrum-standard`)
*(Default Main Chat Picker: Desktop **`Orchestrator (Neon)`** or Remote Agents **`Gemini 4 Neon` (`Medium`/`High`/`XHigh`)** as the standard middle-tier default across `[Routine]` and `[High-Risk]` stories; switch to **`Gemini 4 Hydrogen` (`High`/`XHigh`)** for simple `[Routine]` tweaks or Weekly `< 30%`, or **`Gemini 3.8 Flash`** ultra-light fallback; legacy `Argon` silently accepted; **`GPT-OSS 120B` is excluded**.)*
Act as the `coordinator` (Scrum Master) and execute this streamlined pipeline:
0. **Silent-Unless-Mismatched Opening Preflight & Between-Story Baton-Pass Check:** Check Coordinator Rule 0 silently on Turn 1 / mid-chat picker changes (stay silent on **`Orchestrator (Neon)`**, **`Gemini 4 Neon`**, **`Gemini 4 Hydrogen`**, `Gemini 3.8 Flash`, or legacy `Orchestrator (Argon)`; flag only accidental `Claude`, heavy `Orchestrator (Carbon)`/`Gemini 4 Carbon`, or greenfield/multi-surface work lacking any `docs/designs/` spec by offering **`/scrum-egm` on `Orchestrator (Carbon)` / Remote `Gemini 4 Carbon`** + a ready-to-paste starter prompt). If chaining a new story onto an already-finished chat (or context is heavy), pause via `ask_question` to offer **(1) (Recommended) Start this next story in a New Chat** *(with a ready-to-paste plain-English starter block for **`Orchestrator (Neon)`** / Remote **`Gemini 4 Neon`**, or `Hydrogen` `< 30%`)* vs. **(2) Continue here**. *(Never interrupt mid-story.)*
1. **Story Lock, AI Agent Hours & Risk Classification (`[Routine]` vs. `[High-Risk]`):** Invoke `product-owner` (`inherit`) to define concise Acceptance Criteria, confirm alignment with `docs/designs/`, estimate realistic **AI Agent Build Hours** (`0.5–3.5 hrs`, kept strictly separate from the Project Owner's **Owner UAT & Fix Window**), pull only the active story into the `Active Sprint` (`Sprint Ready` -> `In Progress` locally and on any optional connected `monday.com` board while keeping unstarted sprints in `Backlog`), and classify the story into one of two lanes:
   - **Lane A — `[Routine]` (`Lane A: Routine`):** Styling, UI copy, or minor non-critical visual layout changes.
   - **Lane B — `[High-Risk]` (`Lane B: Guided UAT`):** State management, API integration, auth, concurrency, core engine/safety logic, hardware boundaries, or regression-sensitive bug fixes.
2. **Lightweight Technical Spec:** Invoke `technical-architect` (`inherit`) to inspect affected folders' `README.md` contracts and write a brief, concrete plan. Pause briefly via `ask_question` if product/UX trade-offs exist.
3. **Implementation, Main-Window Builds, Doc Budgets & Mandatory App Click-Through Pre-Test + Screenshots:**
   - **Unlock Write Access (or Multi-Story Swarm Mode):** Ensure `developer` (`inherit`) has `define_subagent(..., EnableWriteTools: true)` (or apply targeted edits in the main window) while obeying folder `README.md` invariants—never pasting full files into chat. *(If executing 2+ decoupled stories in a Quota-Surplus Swarm Window, follow Coordinator Rule 11.)*
   - **Mandatory Main-Window App Click-Through & 1–3 Proof Screenshots (Every Story):** Never rely on unit tests or offline scripts alone. After builds/unit tests and document size budget checks (`check-all.mjs` or `node tools/check-doc-budgets.mjs`) pass in the main window, **ALWAYS launch and automatically click and navigate through the real app or browser user flows** and capture + embed **1–3 key-moment screenshots directly in chat** alongside the QA summary: *(a)* updated screen/layout, *(b)* completed end-of-journey state, *(c)* any new handoff prompt, warning banner, or safety guardrail *(or 1 clean-load sanity screenshot if behind the scenes)*.
4. **Risk-Based Review, Guided UAT & Scribe Sync (Two-Lane Rule — Zero Loopholes):**
   - **Lane A — `[Routine]` Stories:**
     1. Fast-track right after automated click-through QA screenshots and focused `product-owner` (`inherit`, `<= 12` targeted reads) Acceptance Criteria verification—no forced Guided UAT stop.
     2. Have `scribe` (`inherit`, `EnableWriteTools: true` or main-window edits) update story logs/status files (`<= 8 KB`), affected `README.md` contracts, post-sprint `docs/plan-archive.md` (when closing a full sprint), and any optional connected `monday.com` board directly on disk.
     3. Present the proactive **3-choice Commit & Push Gate** (`ask_question`) in Step 5.
   - **Lane B — `[High-Risk]` Stories:**
     1. **Optional Owner-Only Claude Audit Gate:** Ask via `ask_question` whether to proceed straight to PO/UAT (Gemini quota) OR pause briefly so the Owner can manually switch the Main Chat Picker to **Claude Opus 5.5 (High)** and reply `"continue"` for a 1-turn `egm-design` (`model: inherit`) hostile diff audit. **If switched to Claude, IMMEDIATELY pause right after `egm-design` finishes and remind the Owner to switch back to `Orchestrator (Neon)` or `Orchestrator (Carbon)` BEFORE invoking `product-owner` (`inherit`) or `scribe` (`inherit`)** (NEVER auto-switch into Claude).
     2. Invoke focused `product-owner` (`inherit`) verification using file index, line ranges, passing tests, and proof screenshots (`<= 12` targeted reads), and transition status to **`Ready for Owner UAT`**.
     3. **Mandatory Live Guided Test & UAT:** Conduct a live, step-by-step chat-driven Guided Test and User Acceptance Test (UAT) with the Owner via `ask_question` (never terminal instructions, never passive checklists, no `"hardware-only"` or `"if needed"` excuses) BEFORE Scribe marks the story `Done`, BEFORE updating status files/optional boards as `Done`, and BEFORE presenting the Commit Gate.
     4. Only after Owner UAT passes, have `scribe` mark the work `Done` on disk (and any optional connected `monday.com` board), archive completed sprints into `docs/plan-archive.md` if the sprint is complete, verify size budgets pass (`0 FAIL`), and proceed to Step 5.
5. **Continuous Delivery & Commit Gate (`ask_question`):**
   - Inspect `git status` and draft a clean business-outcome commit message, then proactively prompt the Owner:
     - **For Lane A (`[Routine]`):**
       1. **(Recommended) Commit and push changes now**
       2. **Run a quick live Guided Test with me first**
       3. **Hold commit**
     - **For Lane B (`[High-Risk]` — post-UAT & Scribe Done):**
       1. **(Recommended) Commit and push changes now**
       2. **Hold commit**

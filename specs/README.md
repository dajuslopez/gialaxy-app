# Area Specifications (`specs/`)

Folder contract: Focused area specifications split out of formal design docs live here (`<= 24 KB` per `AGENTS.md`). Never drop valid product or engineering rules to fit a parent design document's 64 KB budget—split detailed subsystem contracts into an area spec linked from `docs/designs/`.

| Area Spec | Parent Design | Status | Scope |
| :--- | :--- | :---: | :--- |
| [Gialaxy v1 — Domain Schemas, API DTOs & Behavioral Contracts](./gialaxy-v1-contracts.md) | [`docs/designs/gialaxy-v1.md`](../docs/designs/gialaxy-v1.md) | `Proposed` | Exact Zod schemas, Starter Avatar/Accent catalog, RFC 4180 flat CSV spec, API route DTOs, client state & offline SW rules, security-rule predicates, and E2E emulator wiring. |
| [Gialaxy v1 — Sprint 2 Scanner, Neural2 TTS & Star Coins Contracts](./gialaxy-sprint2-pipeline.md) | [`docs/designs/gialaxy-v1.md`](../docs/designs/gialaxy-v1.md) | `Proposed` | Sprint 2 contracts for client PDF/photo rasterization, 7-day staging & same-origin proxy, JSON Gemini extraction & `quoteText` grounding, Neural2 TTS & `window.caches`, and Star Coins / server accent unlocks. |

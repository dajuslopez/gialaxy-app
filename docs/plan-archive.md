# Plan Archive

> **Archival Rule:** Completed Sprints and Bundles are moved here by `scribe` **only after** Project Owner Guided UAT passes and the Sprint/Bundle is marked `Done`. Permanent product requirements, architecture decisions, and system invariants remain in `specs/`, `docs/designs/`, and folder-level `README.md` contracts.

## Sprint 1 — Core Bilingual Study Loop (`Done`)

* **Completed:** 2026-12-01
* **Branch:** `feature/gialaxy-v1-sprint1` (branched from `feature/gialaxy-v1-design` @ `bcbb4fe`)
* **Design Spec:** [`docs/designs/gialaxy-v1.md`](./designs/gialaxy-v1.md) & [`specs/gialaxy-v1-contracts.md`](../specs/gialaxy-v1-contracts.md)
* **AI Agent Build Hours:** `21.5 hrs` *(separate from Owner Guided UAT & Fix Window)*
* **Risk & UAT Lane:** `Lane B: Guided UAT` — **Passed Project Owner Guided UAT**

### Delivered Stories (`S1-1`–`S1-8`)
* `S1-1` (2.5 hrs) — Next.js 15.5 + Tailwind v4 scaffold, ESLint 9, Vitest (`jsdom` + Node rules), Firebase Hosting/Rules/Indexes configs, `/api/health`, CI, doc budget gates, and folder contracts.
* `S1-2` (3.0 hrs) — Pure Core 4 domain layer (`schemas`, `scoring`, `fsrs`, `star-cards`, `glossary`, `i18n`) passing `>= 85%` branch coverage (`85.95%` branches / `98.79%` statements).
* `S1-3` (3.0 hrs) — Private family Google SSO allowlist, outsider rejection/deletion, bootstrap starter-deck seeding, offline WebCrypto PBKDF2-SHA256 Parent PIN, shared-tablet profile switcher, and English `/parent` hub.
* `S1-4` (2.5 hrs) — Runtime cache-on-visit Service Worker (`public/sw.js`), learner-scoped offline checkpoints, segmented Academic Core batch commits, bilingual `LocaleToggle`, XSS-safe `GlossaryText`, and Learner Shelf (`/`).
* `S1-5` (3.0 hrs) — Core 4 question renderers (`SingleChoice`, `MultiSelect`, `FillBlank`, two-tap + drag `PairMatch`, Move Up/Down + sortable `Reorder`) with Testing Library coverage.
* `S1-6` (3.0 hrs) — `StarCardsRunner` (`First Look`, `Memory Check`, `Swap`, 4-slot requeue, `Ctrl/Cmd+Z` undo, atomic Pair Match cards) and `CosmicQuizRunner` (untimed default, pausing optional timer, offline mid-quiz refresh, isolated Accuracy vs. Game Points).
* `S1-7` (2.5 hrs) — Two bilingual starter decks, Manual Deck Editor (with two-tap delete guard), RFC 4180 flat CSV & JSON backup importers/exporters, and `/publish` + `/delete` API routes.
* `S1-8` (2.0 hrs) — `/parent/progress` (sessions, accuracy, due counts, stubborn leech concepts), Node API & Emulator security-rules suites, and Playwright real-browser E2E across `390x844`, `1440x900`, `320x568`, and `200%` text zoom with 3 proof screenshots.

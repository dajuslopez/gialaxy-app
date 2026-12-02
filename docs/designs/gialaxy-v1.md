# Gialaxy v1 — Private Family Study & Quiz Platform

* **Author:** Darrell Justin Lopez (`dajuslopez`)
* **Status:** Proposed
* **Date:** 2026-12-01

## Overview

Gialaxy v1 is a private household bilingual English/Filipino (`en`/`fil`) study and quiz web application built on **"One Deck, Many Engines."** One parent-authored or scanned deck powers **Star Cards** (active-recall flashcards with spaced repetition) and **Cosmic Quiz** (untimed-by-default quizzes), sharing one mastery store while isolating **Academic Accuracy** from **Game Points** and **Star Coins**.

Access is restricted to allowlisted household Google accounts, paired with an offline-capable **Child Profile Switcher** behind a **Parent PIN** for shared tablets. Learner screens run in English or Filipino with a deck glossary; parent authoring menus stay English. Budgeted under \$5/month, v1 ships across **Sprint 1** (private access, bilingual study loop, manual/JSON/CSV decks) and **Sprint 2** (AI worksheet scanner, Review Studio, Mistake Coaching, cached Neural2 Text-to-Speech, Star Coins + Starter Avatars). Detailed schemas, API payloads, and Sprint 2 operational contracts live in [`specs/gialaxy-v1-contracts.md`](../../specs/gialaxy-v1-contracts.md) and [`specs/gialaxy-sprint2-pipeline.md`](../../specs/gialaxy-sprint2-pipeline.md).

## The Problem

Turning school worksheets into steady English and Filipino home study stalls from parent prep work and child friction:

* **Classroom tools clash with home study:** Public sign-ups, leaderboards, and default countdown timers penalize children who pause for translations, glossary hints, or read-aloud. Built-in browser speech also has inconsistent or missing Filipino voices across devices.
* **Authoring drains parent evenings:** Re-typing one lesson for flashcards and quizzes doubles work, mandatory translations slow manual decks, and phone-only photo apps trap editing long scans on small screens.
* **Single-login apps stall shared tablets:** Young children without Google accounts cannot switch profiles on a shared family tablet without adult logins.
* **Monolithic v1 scope delays validation:** Nine question families, proctored exams, five arcades, and multi-tenant classrooms expand Sprint 1 scope, UI complexity, and delivery time before daily household study is proven.

**v1 Solution:** Parents author or scan a deck once to power **Star Cards** and untimed-by-default **Cosmic Quiz**. Children tap their profile on a shared tablet (or sign in on a personal device) and study in English or Filipino using plain-English labels (`First Look`, `Memory Check`, `Accuracy`, `Game Points`, `Why That's Tricky`) and deck hints. Parents keep English authoring menus in Sprint 1 and gain phone-to-laptop scanning, cached read-aloud, non-spoiling coaching, and cosmetic Starter Avatars in Sprint 2.

## Goals

* **Measurable Two-Week Household Adoption:** Within two weeks of launch, a child completes >= 4 sessions/week across Star Cards and Cosmic Quiz on a family deck, finishing >= 80% of sessions without adult troubleshooting.
* **Sub-\$5/Month Operating Ceiling:** Keep total monthly cloud spend under \$5/month (\$0 idle web compute), enforced by monthly server caps (`250` scanned pages, `850,000` Text-to-Speech [TTS] characters) and advisory \$2 / \$4 / \$5 Google Cloud Platform (GCP) billing alerts.
* **Sprint 1 — Core Bilingual Study Loop:**
  * Private allowlisted Google Single Sign-On (SSO) (`PARENT_ADMIN` / `LEARNER`), hidden drafts, and an offline-capable Parent-PIN Child Profile Switcher on shared tablets.
  * **Core 4** deck model (4 interaction families spanning 5 question types: Choice [`SINGLE_CHOICE` incl. True/False, `MULTI_SELECT`], Fill-in-Blank [`FILL_IN_BLANK` single-text], Pair Match [`MATCH_DRAG_DROP` `PAIR_MATCH`], and Reorder [`REORDER_SEQUENCE`]) with tap, drag, and keyboard parity.
  * Bilingual (`en`/`fil`) learner UI, starter + deck glossary (prompts/explanations only), offline study continuity including offline page refresh via runtime Service Worker caching, **Star Cards**, untimed-by-default **Cosmic Quiz** (opt-in pausing timer), English Manual Editor, 2 bilingual starter decks, JSON + flat CSV import, and Household Progress.
* **Sprint 2 — Worksheet Scanner, Coaching, Audio & Engagement:**
  * Phone-to-laptop Portable Document Format (PDF, `<= 25` pages / `25 MB`) and photo capture into private 7-day auto-deleting staging previews, resumable JSON Gemini extraction, side-by-side Review Studio + browser cropper, and a zero-unresolved-flag publish lock.
  * Non-spoiling 2-step Mistake Coaching (`Why That's Tricky`) with single Reattempt preserving first-attempt accuracy.
  * Cached Filipino (`fil-PH`) and English (`en-US`) Neural2 read-aloud on published decks (`0.75x–1.25x`), an explicit **"Save Deck Offline"** audio/diagram pack, and a safe offline Filipino notice.
  * Isolated Star Coins unlocking 3 cosmetic accents across 6 Starter Avatar presets.
* **Accessibility Baseline (WCAG 2.2 AA):** Semantic ARIA landmarks, keyboard parity, `>= 7:1` reading text contrast (`>= 4.5:1` UI chrome), `>= 44 px` controls, `>= 56 px` answer targets, `prefers-reduced-motion`, and zero horizontal overflow (`320 px–1440 px`, 200% zoom).

## Non-Goals

* **Deferred to v2+:**
  * *Focus Exam & Proctoring:* Timed Focus Exam mode, Universal Assessment Toolbar (calculators, line reader, PDF overlay), integrity tracking, and hard-lock timers.
  * *Arcades & Deep Gamification:* All 5 Arcades (`Orbit Climb`, `Galaxy Grid`, `Nebula Arena`, `Gravity Tug`, `Star Vault`), Brain Lounge, synthetic AI bots, 3-Slot Power-Up Belt, Redemption Questions, Summit Mastery, Quests, and the 8-category Avatar Shop.
  * *Remaining 5 Question Families & Sub-Variants:* Image Hotspot, Image Labeling, Passage Group / Hot Text / Multi-Part, Math Equation (LaTeX / Computer Algebra System [CAS]), Audio Response, letter-box / dropdown / math-expression blanks, and categorize / inline-cloze / table-grid matching.
  * *Accommodations, Admin Localization & Document Converters:* Sensory Focus Mode UI, dyslexia fonts, reduced choices (`2–3`), leveled prompts, extra-time multipliers, Filipino parent admin menus, general offline Filipino dictionaries, and server-side `.docx`/`.pptx` conversion.
* **Permanently Out of Scope:** Multi-tenant classrooms, teacher rosters, 35-student live join-code lobbies, overnight exam suspension jobs, public sign-ups, and public deck marketplaces.

## Open Questions

None. Resolved prior to design: **Firebase App Hosting** (`asia-southeast1`), co-located **`asia-southeast1`** Cloud Firestore and Cloud Storage, and **`ts-fsrs@^5`** Free Spaced Repetition Scheduler (FSRS).

## Critical User Journeys (CUJs)

### CUJ 1: Parent Allowlist, Shared-Tablet Profiles & Deck Publishing (Sprint 1)
* **Given**: A private Gialaxy app with a bootstrap Parent account, 2 bilingual starter decks, and an uninvited Google account.
* **When**: The uninvited user attempts login; the Parent signs in with Google, adds family emails, sets a 4–6 digit Parent PIN, creates shared-tablet child profiles, previews a starter deck, and publishes a Core 4 deck via Manual Editor, JSON, or flat CSV.
* **Then**: The uninvited account is rejected and removed; Parent lands on `/parent` with one-tap Switch to Kid Mode (`/`), while Kid Mode hides drafts and gates editing behind the Parent PIN; published decks open in Star Cards and Cosmic Quiz.

### CUJ 2: Bilingual Study, Offline Refresh & Untimed Quiz (Sprint 1)
* **Given**: A child opens a published bilingual (or partial-bilingual) Core 4 deck on a personal device or shared tablet.
* **When**: The child toggles `en`/`fil` UI, taps glossary words inside prompts/explanations, studies in Star Cards (`First Look` then `Memory Check` with flip, swap, undo, and requeue), starts an untimed Cosmic Quiz (or enables the opt-in pausing timer), goes offline, refreshes the browser mid-quiz, and finishes.
* **Then**: Missing translations display a per-card fallback notice; glossary taps never trigger answer buttons; the runtime-cached app shell and checkpoint restore the exact next question offline; all 5 types work via tap, drag, and keyboard; and Academic Accuracy stays isolated from Game Points.

### CUJ 3: Phone-to-Laptop AI Worksheet Scanner & Review Studio (Sprint 2)
* **Given**: A signed-in Parent has a PDF (`<= 25` pages / `25 MB`) or worksheet photos under the 250-page monthly cap.
* **When**: The Parent captures pages on a phone into private 7-day staging previews, runs resumable 1–2 page JSON extraction generating bilingual Core 4 drafts, glossary terms, and distractor hints, opens the draft on a laptop in side-by-side Review Studio, resolves flags and unsupported stubs, crops a diagram, and publishes.
* **Then**: Publishing remains blocked while any review flag or unsupported stub exists; approved decks keep permanent cropped diagrams while staging previews auto-delete after 7 days; and children never see unvetted AI drafts.

### CUJ 4: Neural2 Read-Aloud, Offline Deck Pack, Mistake Coaching & Starter Avatars (Sprint 2)
* **Given**: A child studies a published bilingual deck under the 850,000-character monthly TTS cap and optionally taps **"Save Deck Offline"** while online.
* **When**: The child plays Star Card audio (`0.75x–1.25x`), flips in `Memory Check`, replays a saved deck offline, taps audio on an uncached Filipino card without a local Filipino voice, picks a wrong Cosmic Quiz answer, reads `Why That's Tricky`, submits a Reattempt, and completes Star Cards -> Cosmic Quiz.
* **Then**: Audio plays only on the visible prompt side in `Memory Check`, replays cached audio and diagrams offline, and displays *"Filipino voice unavailable offline"* instead of English speech; Coaching gives a non-spoiling clue with timers off; one Reattempt updates post-reattempt accuracy without altering first-attempt accuracy or Game Points; and server-verified Star Coins unlock Starter Avatar accents without affecting accuracy or review intervals.

### CUJ 5: Multi-Day Due Cards & Parent Progress Check-In (Sprint 1 -> Sprint 2)
* **Given**: A child has multi-day Star Cards and Cosmic Quiz history, including due cards, decomposed Pair Match cards, Reattempt fixes, and concepts missed `>= 6` times.
* **When**: The child clears `Due Cards` and the Parent opens Household Progress (via Parent login or after unlocking the tablet PIN).
* **Then**: Spaced repetition schedules solely from first-pass recall (tracking each Pair Match card independently), unaffected by Game Points or Star Coins; the Parent views per-child recent sessions, due counts, first-attempt vs. post-reattempt accuracy, and stubborn concepts.

## Technical Plan (Architecture)

Gialaxy v1 runs as a single Next.js App Router application on **Firebase App Hosting** in **`asia-southeast1` (Singapore)**, co-located with **Cloud Firestore** and **Cloud Storage** in **`asia-southeast1`** and powered by **`ts-fsrs@^5`** spaced repetition.

### 1. Runtime Topology & Hosting Configuration

```text
+---------------------------------------------------------------------------+
| Browser Client (Phone / Shared Tablet / Laptop — Next.js App Router)      |
|  UI: 'use client' App Shells | Star Cards (FSRS) | Cosmic Quiz | Editor   |
|  Offline: runtime Service Worker shell + Firestore persistentLocalCache   |
|           + learnerId checkpoints + Sprint 2 window.caches media pack     |
|  Sprint 2: client PDF/photo downscale + EXIF strip + browser WebP cropper |
+-------------------+-------------------------------+-----------------------+
                    | HTTPS (Bearer idToken)        | Signed PUT / SDK Blob
                    v                               v
+---------------------------------------+  +--------------------------------+
| Firebase App Hosting (asia-southeast1)|  | Cloud Storage (asia-southeast1)|
| Cloud Run: 1 vCPU, 512 MiB, Node 22   |  | - ingestion-staging/{jobId}/   |
| minInstances: 0, maxInstances: 2      |  |   (7-day auto-delete rule)     |
| concurrency: 20                       |  | - decks/{deckId}/media/*.webp  |
| Route Handlers (/api/*) via ADC       |  | - tts-cache/{sha256}.mp3       |
| Secrets (<=2): BOOTSTRAP_ADMIN_EMAILS,|  |   (90-day auto-delete rule)    |
|                GEMINI_API_KEY (S2)    |  +--------------------------------+
+----------+------------------+---------+
           |                  |
           v                  v
+-------------------+  +----------------------------------------------------+
| Firebase Auth &   |  | Paid-Tier External AI & Speech APIs (Server-Only)  |
| Cloud Firestore   |  | - @google/genai: gemini-2.5-flash (no training)    |
| (asia-southeast1) |  | - @google-cloud/text-to-speech: Neural2 allowlist  |
+-------------------+  +----------------------------------------------------+
```

**Runtime & Hosting Invariants:**
* **Scale-to-Zero Compute:** Deploys in `asia-southeast1` with `cpu: 1`, `memoryMiB: 512`, `minInstances: 0`, `maxInstances: 2`, and `concurrency: 20` on Node 22 (\$0 idle compute; capping concurrency at `20` bounds peak memory across concurrent API routes).
* **Identity & Access Management (IAM) & Secrets:** Firestore, Google Cloud Storage (GCS), and Cloud TTS authenticate via `firebase-app-hosting-compute` Application Default Credentials (ADC) with zero static JSON keys. Signing GCS V4 upload URLs via ADC requires granting Service Account Token Creator (`signBlob`) and enabling the IAM Credentials API. Cloud Secret Manager stores `BOOTSTRAP_ADMIN_EMAILS` in Sprint 1 and adds `GEMINI_API_KEY` in Sprint 2 (`<= 6` free-tier secrets).
* **Auth Headers & Crawler Privacy:** Because App Hosting strips cookies other than `__session`, all `/api/*` routes verify `Authorization: Bearer <idToken>` with token revocation checks enabled, and every response emits `X-Robots-Tag: noindex, nofollow`.
* **Cost Hygiene:** Co-locating hosting, Firestore, and Storage in `asia-southeast1` avoids cross-region hops for Philippine (PH) users. Artifact Registry prunes beyond **2 images** (`<= 0.5 GB` free tier), and advisory GCP billing alerts fire at \$2 / \$4 / \$5.

### 2. Private Family Auth, Allowlist & Shared-Tablet Profiles

Household isolation treats `familyAllowlist/{normalizedEmail}` as the **single source of truth** (zero duplicate Custom Claims drift):

1. **Allowlist & Bootstrap:** Stores lowercased family emails with `role` (`PARENT_ADMIN` or `LEARNER`) and `enabled` flag. On first run when empty, `/api/auth/session` seeds bootstrap parent emails and idempotently creates the 2 published starter decks via Admin SDK.
2. **Session Gate & Outsider Deletion:** `POST /api/auth/session` verifies the Google ID token (verified email, non-revoked) against the live allowlist. Valid `LEARNER` logins automatically bind `linkedUid` on the matching `learners/{learnerId}` profile carrying `linkedEmail`. Uninvited, unverified, or disabled accounts have tokens revoked and their Auth user deleted (`403`).
3. **Server-Managed Allowlist:** `GET` and `POST /api/admin/allowlist` list and mutate family entries server-side, blocking disabling or demoting the last enabled `PARENT_ADMIN` and revoking refresh tokens immediately on disable or demote.
4. **Fail-Closed Database & Storage Rules:** Every client access checks a verified Google session against an enabled lowercased allowlist record. `LEARNER` tokens read decks, published questions, and deck media only when `publishState == 'PUBLISHED'`, access only their own `learners/{learnerId}` tree, and may update only `preferredLocale` and `avatarPresetId` on their profile doc. Authoring writes target `draftQuestions/*` while published `questions/*` and `publishState` transitions are Admin-only via `/api/decks/[deckId]/publish`. `householdConfig/default` is `PARENT_ADMIN` read-only; `systemQuotas/`, `tts-cache/`, and `ingestion-staging/` deny all direct client access. `LEARNER` users land on `/`; `PARENT_ADMIN` users land on `/parent` with one-tap Switch to Kid Mode (`/`).

**Shared-Tablet Switcher & Offline Child-Guard Parent PIN:**
* All learner progress and local checkpoints scope by `learnerId` (never raw `auth.uid`). Personal-device kids use `linkedUid` + `linkedEmail`; shared-tablet kids without Google accounts use managed profiles under a signed-in `PARENT_ADMIN` session.
* **Explicit Threat Model:** On a shared tablet, the 4–6 digit PIN is an **offline-capable child-proofing guardrail** preventing young children from entering `/parent` (not a cryptographic defense against browser DevTools; personal-device `LEARNER` accounts provide cryptographic isolation). Kid Mode queries filter `publishState == 'PUBLISHED'`.
* **Offline Verification & Protected Reset:** `householdConfig/default` stores one salted `PBKDF2-SHA256` hash (`100,000` iterations, 16-byte salt), cached locally via Firestore persistence so WebCrypto verifies the PIN offline (5 failed tries -> 15-minute cooldown; unlocked flag clears on Switch to Kid Mode). Setting or resetting a forgotten PIN calls `POST /api/parent-pin/set`, requiring `currentPin` or fresh Google login (< 5 min) once initialized.

### 3. Firestore Collection Layout & Core Domain Contracts

Decks separate lightweight metadata (`decks/{deckId}`), mutable authoring drafts (`draftQuestions/*`), and immutable published snapshots (`questions/*`) so editing a published deck never disrupts active learner study or bypasses publish gates. Exact Zod schemas, field constraints, and Avatar/Accent catalogs live in [`specs/gialaxy-v1-contracts.md`](../../specs/gialaxy-v1-contracts.md#1-core-domain-zod-schemas--catalogs-srcdomainschemasts).

| Collection Path | Access Scope | Purpose |
| :--- | :--- | :--- |
| `familyAllowlist/{normalizedEmail}` | Server read/write; Rules lookup | Household allowlist (`role`, `enabled`) |
| `householdConfig/default` | Parent read (offline cache); Server write | Salted `PBKDF2-SHA256` Parent PIN hash |
| `learners/{learnerId}` | Parent read/write; Kid read + locale/avatar update | Child profile, linked email/UID, 6 avatar presets, 3 server-unlocked accents |
| `decks/{deckId}` | Parent draft edits; Kid read (`PUBLISHED`) | Deck metadata, `deckVersion`, `primaryLocale`, `defaultTimeLimitSec`, glossary, flags |
| `decks/{deckId}/draftQuestions/{questionId}` | Parent read/write only | Mutable Core 4 authoring/review items + draft-only unsupported stubs |
| `decks/{deckId}/questions/{questionId}` | Server write on publish; Family read (`PUBLISHED`) | Immutable validated snapshot replaced atomically on publish |
| `learners/{learnerId}/srsCards/{cardId}` | Scoped Kid / Parent read/write | `ts-fsrs@^5` schedule keyed by question or atomic Pair Match card |
| `learners/{learnerId}/attempts/{attemptId}` | Create-once (no update/delete) | Immutable session accuracy, Game Points, and per-item results |
| `learners/{learnerId}/coinLedger/{ledgerKey}` | Create-once (bounded; unlocks server-only) | Aggregated session reward, `Asia/Manila` daily streak, server accent unlocks |
| `ingestionJobs/{jobId}` | Parent read; Server write (Sprint 2) | Resumable scanner state, 7-day staging pages, bounded extracted PDF texts |
| `systemQuotas/{yyyy-mm}` | Server Admin SDK only | Atomic monthly caps (`America/Los_Angeles`): `250` pages, `850,000` TTS chars |

**Core 4 Taxonomy, Bilingual Blanks & Star Cards Projection:**
* **"Core 4"** groups 4 learner interaction families spanning **5** active question types (leaving 5 deferred families out of 9 total): **Choice** (`SINGLE_CHOICE` incl. True/False, `MULTI_SELECT`), **Fill-in-Blank** (`FILL_IN_BLANK` `TEXT_SINGLE`, 1–3 blanks using `{{blankId}}` markers across `en`/`fil` prompts), **Pair Match** (`MATCH_DRAG_DROP` `PAIR_MATCH`, 2–6 pairs), and **Reorder Sequence** (`REORDER_SEQUENCE`, 3–6 items, `EXACT` or `POSITIONAL`), plus draft-only `UNSUPPORTED_TYPE_FALLBACK`.
* **Symmetric Fallback & Glossary:** Missing text in the active locale renders `primaryLocale` text with a once-per-card banner in English or Filipino. Starter + deck glossary entries (deck overriding starter on collision) render via XSS-safe longest-match word-boundary tokenization inside prompts and explanations only, skipping blank markers.
* **Star Cards Projection:** Flashcards derive dynamically with zero duplicate storage: Choice maps prompt -> right option(s) + explanation; Fill-in-Blank renders blanks -> primary answers + explanation; Pair Match decomposes into 1 atomic card per pair with independent FSRS tracking; Reorder shows prompt, direction, and shuffled items -> canonical order + explanation.

### 4. Study Mechanics, Scoring Math, Spaced Repetition & Coaching

Pure shared domain functions execute all grading, Star Cards state transitions, and FSRS scheduling identically across UI and unit tests:

* **Star Cards Modes:** `First Look` is ungraded browse mode (audio allowed on both sides, zero FSRS/attempt writes). `Memory Check` runs active recall (`Got It` / `Needs Review`, `Ctrl/Cmd+Z` undo, audio limited to the visible first side) over due + unstudied cards (offering "Practice All Cards" at 0 due). `Swap` toggles which side shows first for the session. `4-Card Intra-Session Requeue` re-inserts a missed card 4 slots ahead (or at queue end) until recalled in-session without altering its first-pass FSRS verdict.
* **Per-Item Credit (`r_i` in `[0, 1]`):** `SINGLE_CHOICE` (`1.0` / `0.0`); `MULTI_SELECT` net partial credit (`|C| >= 1`): `r = max(0, (|S ∩ C| - |S \ C|) / |C|)`; `FILL_IN_BLANK` (Unicode `NFD` accent-stripped, trimmed, single-spaced, lowercased) & `PAIR_MATCH`: `r = B_accurate / B_total`; `REORDER_SEQUENCE`: `1.0` / `0.0` (`EXACT`) or `B_accurate / B_total` (`POSITIONAL`).
* **Academic Accuracy vs. Cosmic Quiz Game Points Isolation:**
  * **Academic Accuracy** computes solely from Attempt #1 (`w_i > 0`, default `1`): `AcademicAccuracy = (sum(r_i * w_i) / sum(w_i)) * 100%`.
  * **Cosmic Quiz Game Points** default to **`OFF` (untimed)** (`S_speed = 0`). With opt-in **`SOFT_ALLOW_LATE`** (`g = 2.0s` grace; `T_eff = question.timeLimitSec ?? deck.defaultTimeLimitSec ?? 30`, validated `> 2.0s`; late answers accepted with `S_speed = 0`), active time `t` pauses during TTS, locale toggles, and glossary popovers: `S_base = round(600 * r_i)`, `S_speed = 400` (`r_i = 1, t <= g`) or `round(400 * (1 - (t - g) / (T_eff - g)))` (`r_i = 1, g < t < T_eff`) else `0`, `S_streak(k) = min(300, (k - 1) * 100)` (`k >= 2, r_i = 1`, where `k` counts consecutive `r_i = 1` Attempt-#1 answers and resets on `r_i < 1`), and `S_item = S_base + S_speed + S_streak`.
* **Spaced Repetition (`ts-fsrs@^5`):** Pinned FSRS-5 (`fsrs-5-v1`, 0.9 target retention, 365-day max interval, short-term disabled) mapped bijectively to Firestore (preserving `learning_steps`), updated solely from first-pass recall (`isLeech = lapses >= 6`), filtering deleted question/pair orphans from due counts and preferring higher `lastReview` timestamps across offline devices.
* **Two-Step Mistake Coaching (Sprint 2):** Fires on any Cosmic Quiz item with `r_i < 1` (disabling timer for that item). Step 1 shows wrong-option `distractorExplanation` -> `subtleHint` -> generic cue. Step 2 allows 1 Reattempt updating `postReattemptAccuracyPercent` via `max(r_1, r_reattempt)` without altering `firstAttemptAccuracyPercent` or `Game Points`. (In Sprint 1 prior to Sprint 2 Coaching, missed answers show a simple non-punitive feedback panel.)

### 5. Offline App Shell, Sync & Segmented Idempotent Writes

* **Runtime App-Shell Service Worker & Client Shells:** All study and parent routes are `'use client'` shells using Firestore local persistence (zero SSR Firestore reads). A zero-dependency `public/sw.js` uses **runtime cache-on-visit** for visited `/_next/static/*` chunks and network-first HTML fallback strictly for document navigations (`request.mode === 'navigate'`) on `/` and `/study/*`, explicitly bypassing Next.js flight (`RSC`/`Next-Router-*`) and `/api/*` requests while preserving `gialaxy-media-v1` across cache cleanups.
* **Committed Store & Degraded Mode:** Client Firestore uses `persistentLocalCache` (multi-tab manager), degrading to `memoryLocalCache` with a warning banner in Safari Private Browsing. Mid-session checkpoints save to `learnerId`-scoped browser storage (resetting on `deckVersion` mismatch). Only when degraded to `memoryLocalCache` does browser storage retain a full serialized replay payload with per-phase completion flags.
* **Segmented Failure Domains (Zero Batch Bricking, Zero 20-Lookup Breaches):**
  * Create-only Firestore rules use `allow create` with `allow update, delete: if false` (never `!exists(...)`, avoiding Firestore's 20-lookup per-batch limit).
  * **Academic Core Batch (Isolated):** Commits `srsCards` updates (preceding chunks `<= 400` ops if large) and `attempts/{attemptId}` in a standalone batch with zero gamification writes.
  * **Sprint 2 Coins & Streak (Decoupled):** Writes one bounded session doc `coinLedger/{attemptId}` (`10 <= delta <= 2500`) separately, submits `coinLedger/{yyyyMmDd}_DAILY_STREAK` (`delta == 50`, `Asia/Manila`) as an independent best-effort create (ignoring duplicate-day rejection), derives balance via Firestore `sum('delta')` aggregation, and server-gates accent unlocks via `/api/learners/[learnerId]/unlock-accent`.

### 6. Sprint 2 AI Worksheet Scanner & Neural2 TTS Pipelines

Full operational contracts, signed PUT headers, flat Gemini DTO, GCS `inlineData` passing, `quoteText` grounding formula, Day-8 expired preview UX, TTS canonical lookup, browser `window.caches` tuple keying, and Star Coins payout rules live in [`specs/gialaxy-sprint2-pipeline.md`](../../specs/gialaxy-sprint2-pipeline.md):

* **Scanner:** Unified client `<canvas>` downscale + EXIF/GPS strip for PDFs (`<= 25` pages / `25 MB`) and photos (rejecting `.heic`); 7-day auto-deleting `ingestion-staging/` uploads via 10-min V4 signed PUTs; same-origin preview proxy avoiding `<canvas>` CORS tainting; plain JSON 1–2 page extraction batches with abort propagation, transactional per-page `250`-page quota, deterministic draft replacement, per-page continuity snapshots, paid `gemini-2.5-flash` (no model training), `quoteText` grounding, and zero-flag publish lock.
* **Neural2 TTS:** Isomorphic 4-voice allowlist (`fil-PH-Neural2-A/D`, `en-US-Neural2-F/J`), server-resolved canonical text from `PUBLISHED` decks, singleflight cache in 90-day `tts-cache/{sha256}.mp3`, flat `850,000` chars/month cap, native `window.caches` tuple keying (`deckVersion`-busted, zero client hashing) + 2-card online lookahead + **"Save Deck Offline"** pack, and *"Filipino voice unavailable offline"* notice.

### 7. API Route Surface, Test Doubles & Observability

Exact JSON request/response payloads and status codes for all 12 handlers live in [`specs/gialaxy-v1-contracts.md`](../../specs/gialaxy-v1-contracts.md#3-exact-api-route-contracts-srcappapi). Summary surface (all except `/api/health` require Bearer `idToken` + `checkRevoked` + enabled allowlist):

* **Health & Auth:** `GET /api/health`, `POST /api/auth/session` (bootstrap allowlist + starter-deck seed + `linkedUid` bind + outsider delete), `GET`/`POST /api/admin/allowlist` (last-admin guard + token revocation), `POST /api/parent-pin/set` (PIN hash update w/ re-auth guard).
* **Decks & Profiles:** `POST /api/decks/[deckId]/publish` (zero-flag lock + atomic `questions/*` snapshot + `deckVersion++`), `POST /api/decks/[deckId]/delete` (cleans subcollections + Storage media), `POST /api/learners/[learnerId]/unlock-accent` (Sprint 2 server transaction).
* **Scanner & TTS (Sprint 2):** `POST /api/ingest/presign`, `GET /api/ingest/[jobId]/pages/[pageIndex]`, `POST /api/ingest/batch`, `POST /api/tts`.
* **Test Doubles & Logging:** Server factories switch only paid external Gemini and Cloud TTS to deterministic local fixtures under `GIALAXY_USE_MOCKS=true` (end-to-end tests run against real Firebase Auth/Firestore/Storage Emulators at \$0 external spend). Structured Cloud Logging emits only an explicit non-PII metadata allowlist (`severity`, `route`, `status`, `durationMs`, `code`, `trace`).

## Alternatives Considered

* **A. Direct Cloud Run or Vercel Hobby vs. Firebase App Hosting (`asia-southeast1`):** Direct Cloud Run adds Dockerfile/Workload Identity CI upkeep; Vercel Hobby splits IAM outside GCP (static keys) and adds cross-cloud latency. *Rejected:* App Hosting deploys from GitHub to scale-to-zero Cloud Run with native ADC and rollbacks, while Bearer tokens and 1–2 page JSON batches avoid cookie-stripping and timeout pitfalls.
* **B. `us-west1` Always Free Storage vs. `asia-southeast1` Cloud Storage:** `us-west1` offers 5 GB Always Free storage, but splitting Storage from `asia-southeast1` compute/Firestore adds ~150–220 ms estimated Philippine Round-Trip Time (RTT) and inter-region egress. *Rejected:* Co-locating in `asia-southeast1` keeps low latency while `window.caches`, 7-day staging delete, and 90-day TTS lifecycle keep estimated spend < \$0.50/month.
* **C. Custom Binary SM-2 vs. `ts-fsrs@^5`:** Hand-rolled SM-2 (~60 lines) adds zero deps, but traps tough cards at a `1.3` ease floor and shifts edge-case math onto app code. *Rejected:* `ts-fsrs@^5` reduces redundant reviews on Node 22 alongside first-pass grading, 4-card requeue, and 6-lapse leech tracking.
* **D. Full 9-Family Spec & Classrooms vs. Two-Sprint Private Household MVP:** Shipping all 9 families, Focus Exam, 5 Arcades, and classroom lobbies upfront covers the full source spec, but expands auth risk, scope, and cost past \$5/month before validating daily study. *Rejected:* Two private-household sprints validate core study while subcollections keep v2+ additive.
* **E. Server Media Container vs. Client Bounded Rasterizer + 7-Day Staging:** Server LibreOffice/Poppler handles `.docx`/`.pptx`, but creates >1 GB container bloat and breaks 512 MiB limits. *Rejected:* Unified client `<canvas>` downscale + EXIF strip eliminates server containers, and 7-day staging enables phone-to-laptop review.
* **F. Background Cloud Tasks Worker vs. Foreground JSON Batches:** Cloud Tasks finishes scans if a phone locks immediately, but adds queue provisioning, OIDC verification, dead-letter handling, and mock queue infra for a single household. *Rejected:* Plain JSON 1–2 page batches with per-page idempotency and resume-on-reopen avoid streaming complexity and double billing with zero extra GCP queues.
* **G. Vertex AI (`asia-southeast1` ADC) vs. Paid Gemini Developer API:** Vertex AI avoids API key secrets and supports enterprise Zero Data Retention (ZDR), but adds regional quota/IAM onboarding friction. *Rejected:* Paid Gemini Developer API (`gemini-2.5-flash`, no model training) ships cleanly under < \$5/month; migrating to Vertex AI stays a 1-file swap if strict ZDR is needed later.
* **H. Firebase Auth Blocking Functions vs. `/api/auth/session` Gate:** `beforeUserCreated` stops uninvited accounts before creation, but requires upgrading to Google Cloud Identity Platform (metered tiers) and separate Cloud Functions. *Rejected:* `/api/auth/session` stays inside App Hosting at \$0 idle cost, revoking/deleting outsiders (`403`) while fail-closed Rules block all data access.
* **I. Cryptographic `TABLET_KIOSK` Token vs. Offline Child-Guard Parent PIN:** A scoped `TABLET_KIOSK` Custom Token enforces `PUBLISHED`-only rules at the database layer in Kid Mode, but requires online `waitForPendingWrites()` and server re-elevation to exit—locking parents out offline. *Rejected:* An offline WebCrypto `PBKDF2-SHA256` PIN cached via Firestore persistence (plus server-guarded `/api/parent-pin/set` and filtered Kid Mode queries) works 100% offline on family tablets, while personal-device kids use isolated `LEARNER` accounts.
* **J. `TEXT_LETTER_BOXES`, Offline Filipino Dictionary & Browser-Only Speech vs. `TEXT_SINGLE`, Deck Glossary & Cached Neural2:** Letter boxes break mobile Input Method Editors (IMEs); offline EN/FIL dictionaries add 5–20 MB bloat and miss Filipino affixes (*sumisipsip* -> *sipsip*); browser speech lacks consistent `fil-PH` voices. *Rejected:* Normalized `TEXT_SINGLE`, lightweight deck glossaries, and cached Neural2 (`850k` cap + safe offline notice) solve all three within budget.

## Risks & Mitigations

### Itemized Monthly Cost Estimate (< \$5/month Ceiling)

| Component | Baseline (~40 pages, ~100k TTS) | Cap Worst-Case (250 pages, 850k TTS) | Guardrail |
| :--- | :---: | :---: | :--- |
| App Hosting (`minInstances: 0`) | \$0.00 | \$0.00–\$0.25 | Inside Cloud Run free tier (180k vCPU-s, 360k GiB-s/mo). |
| Cloud Firestore (`asia-southeast1`) | \$0.00 | \$0.00–\$0.15 | Aggregated `coinLedger/{attemptId}` + `sum()` stays under 50k reads/day free tier. |
| Cloud Storage (`asia-southeast1`) | \$0.05–\$0.15 | \$0.25–\$0.50 | `window.caches`, 7-day staging & 90-day TTS lifecycle delete. |
| Artifact Registry (2-image pruning) | \$0.00 | \$0.00–\$0.05 | Pruned to 2 standalone images (`<= 0.5 GB` free tier). |
| Gemini `gemini-2.5-flash` (paid) | \$0.25–\$0.50 | \$1.80–\$3.50 | Hard server 250-page/month cap + per-page idempotent quota. |
| Cloud Text-to-Speech (Neural2) | \$0.00 | \$0.00 | Flat 850,000 chars/month cap stays under 1,000,000/month free Neural2 tier. |
| **Estimated Monthly Total** | \$0.30–\$0.65 | \$2.05–\$4.45 | Under \$5/month (GCP \$2/\$4/\$5 alerts are advisory; server caps hard-stop). |

### Operational, Privacy & Technical Risks

* **Timezone Mismatch (`Asia/Manila` vs. Billing):** UTC midnight splits Philippine days at 08:00 AM. *Mitigation:* Daily streaks use `Asia/Manila`; monthly `systemQuotas/{yyyy-mm}` aligns to `America/Los_Angeles` (GCP billing) with a 15% cap buffer.
* **Cold Starts (`minInstances: 0`):** Idle API cold starts can take 2–5s. *Mitigation:* Study, checkpoints, cached audio, and offline PIN run locally; online TTS uses 2-card lookahead prefetch.
* **Safari 7-Day ITP Eviction & Private Mode:** Safari may evict caches after 7 idle days or block IndexedDB. *Mitigation:* Firestore is the cloud backup; degraded `memoryLocalCache` warns users and retains per-phase attempt replay in `localStorage`; **"Save Deck Offline"** re-warms media in one tap.
* **Paid Gemini Retention & Model Drift:** Paid API opts out of training (not enterprise ZDR), and unpinned aliases drift. *Mitigation:* Parents review/crop scans (no PII needed), `gemini-2.5-flash` is pinned in config, and the ingestion adapter isolates Vertex AI migration.
* **Handwritten / Noisy Scans:** Messy layouts yield low-confidence items. *Mitigation:* Grounding flags and unsupported stubs lock publish until verified in Review Studio, with manual editing always available.
* **Accidental Deletion, Last-Admin Lockout & Forgotten PIN:** *Mitigation:* JSON deck export backs up decks; `/api/admin/allowlist` blocks disabling the last `PARENT_ADMIN`; forgotten PINs reset via fresh Google login (< 5 min).
* **Retry Loops / Abuse:** *Mitigation:* Per-UID in-memory rate limits on `/api/ingest/*`, `/api/tts`, and `/api/parent-pin/set` backstop monthly quotas.

## Non-Functional Requirements

* **Security & Privacy:** Fail-closed Firestore/Storage Rules re-verify enabled lowercased allowlist entries; `/api/*` checks token revocation; drafts stay hidden from `LEARNER` tokens; photos strip EXIF/GPS client-side; staging auto-deletes after 7 days; allowlisted non-PII logs only; `X-Robots-Tag: noindex, nofollow`.
* **Performance Targets:** Design targets under typical Philippine broadband/4G (~40–70 ms regional RTT to `asia-southeast1`): offline checkpoint resume `< 500 ms` and cached audio replay `< 50 ms` from `window.caches`.
* **Rollout, Compatibility & Rollback:** Writing `schemaVersion: 1`, `deckVersion`, `srsPolicyVersion: 'fsrs-5-v1'`, and `learnerId` from Sprint 1 allows Sprint 2 features to deploy without schema migrations; stale checkpoints reset on `deckVersion` mismatch. App Hosting supports instant revision rollback alongside Git reverts.

## Additional Resources

* [Clean-Room Quiz Engine Specification](https://docs.google.com/document/d/162OL-H5xikSCvZXtF8RiLxyjg5_I9lxjsKByB77wLR4/edit?usp=drivesdk) — source pedagogy, grading math, and multi-engine requirements.
* [Domain Schemas, API DTOs & Behavioral Contracts](../../specs/gialaxy-v1-contracts.md) — exact Zod schemas, CSV spec, API route payloads, client state rules, security predicates, and E2E emulator wiring.
* [Sprint 2 Pipeline Area Spec](../../specs/gialaxy-sprint2-pipeline.md) — detailed Sprint 2 scanner, Neural2 TTS, `window.caches`, and Star Coins contracts.
* [AGENTS.md](../../AGENTS.md) — repository governance, 64 KB design / 24 KB area-spec ceilings, and Scrum/EGM workflows.
* [CI Workflow](../../.github/workflows/ci.yml) — baseline Node 22 pipeline (updated in `S1-1` to add `npm run build` and Firebase Emulator rules tests).
* [Document Budget Gate](../../tools/check-doc-budgets.mjs) — automated budget checker (updated in `S1-1` to add `docs/designs/*.md <= 64 KB` and `specs/*.md <= 24 KB` enforcement).
* [Feature Spec Standard](../../.agents/resources/document_standards/feature-spec-standard.md) — quality bar for the feature specification sections above.

## Future Improvements

All deferred v2+ roadmap items (Focus Exam & Assessment Toolbar, 5 Earn-to-Play Arcades & AI Bots, Power-Ups & Avatar Shop, remaining 5 question families, and per-learner accommodations) are itemized under **Non-Goals -> Deferred to v2+** and attach additively to v1's subcollection schema and `AttemptDoc` records.

## Detailed Implementation Plan

Work partitions into **Sprint 1 (`S1-1`–`S1-8`, 21.5 AI Agent Build Hours)** and **Sprint 2 (`S2-1`–`S2-6`, 16.5 AI Agent Build Hours)**—measuring spec, coding, unit tests, and automated click-through QA separately from the Project Owner's **Guided User Acceptance Testing (UAT)** window. Both sprints are `[High-Risk]` (requiring live Owner Guided UAT before closing). Every story leaves `lint`, `typecheck`, `build`, and applicable tests green.

### Story Order, AI Agent Build Hours & Exit Checkpoints

| Story | AI Hours | Scope & Green Exit Checkpoint |
| :--- | :---: | :--- |
| `S1-1` | 2.5 | Scaffold Next.js 15.5, ESLint 9 (`FlatCompat`), Vitest (`vitest.config.ts` + `vitest.rules.config.ts` + `vitest.setup.ts`), `.firebaserc`, minimal `'use client'` root `layout.tsx`/`globals.css`/`page.tsx`, `/api/health`, rules + baseline `security-rules.test.ts`, CI & doc budgets -> `check-doc-budgets`, `lint`, `typecheck`, `build`, `test:rules` pass. |
| `S1-2` | 3.0 | Pure domain modules (`schemas.ts`, `scoring.ts`, `fsrs.ts`, `star-cards.ts`, `glossary.ts`, `i18n.ts`) + `tests/domain/*` -> `npm test` passes with `>= 85%` branch coverage on `src/domain/**`. |
| `S1-3` | 3.0 | Firebase client/admin, `auth-guard.ts`, `pin-crypto.ts`, `/api/auth/session` (allowlist bootstrap + starter-deck seed), `/api/admin/allowlist` (`GET`/`POST`), `/api/parent-pin/set`, `AppProviders`, `AuthGate`/`ProfileSwitcher`/`ParentPinModal`, initial `/parent` hub -> `lint`, `typecheck`, `build`, `test`, `test:rules` pass. |
| `S1-4` | 2.5 | Runtime cache-on-visit `public/sw.js`, `offline-store.ts`, `LocaleToggle`, `GlossaryText`, bilingual learner shelf (`src/app/page.tsx`) -> `build` & `test` pass. |
| `S1-5` | 3.0 | Core 4 renderers (`QuestionRenderer`, `SingleChoiceCard`, `MultiSelectCard`, `FillBlankCard`, `PairMatchCard`, `ReorderCard`) + component tests -> `build` & `test` pass. |
| `S1-6` | 3.0 | `StarCardsRunner`, `CosmicQuizRunner`, `/study/[deckId]/star-cards` & `/study/[deckId]/quiz` -> `build` & `test` pass. |
| `S1-7` | 2.5 | `starter-decks.ts`, `importers.ts`, `/api/decks/[deckId]/publish` & `/delete`, `ManualDeckEditor`, `ImportWizard`, `/parent/decks/*` & `/parent/import` -> `build`, `test`, `test:rules` pass. |
| `S1-8` | 2.0 | `/parent/progress`, complete Sprint 1 rules/API tests, `playwright.config.ts`, `tests/e2e/sprint1-study.spec.ts` (Critical User Journeys 1, 2, 5 + `320px`/`200%` WCAG checks + 3 proof screenshots) -> full Sprint 1 verification green. |
| `S2-1` | 3.0 | Add Sprint 2 scanner deps (`pdfjs-dist`, `react-image-crop`, `@google/genai`), `scripts/copy-pdfjs-assets.mjs`, `gcs-lifecycle.json`, `gcs-cors.json`, `pdf-rasterizer.ts`, `/api/ingest/presign`, `/api/ingest/[jobId]/pages/[pageIndex]`, `/parent/scan`, `WorksheetScanner` -> `build`, `test`, `test:rules` pass. |
| `S2-2` | 3.0 | `ai-ingestion.ts` (flat Gemini DTO, GCS `inlineData`, `quoteText` overlap, `MockAiIngestionAdapter`), `/api/ingest/batch`, unit & API tests -> `build` & `test` pass. |
| `S2-3` | 3.0 | `ReviewStudio`, `DiagramCropper` (including Day-8 local file crop), `/parent/review/[deckId]`, `/parent` scan/review links, publish zero-flag verification -> `build` & `test` pass. |
| `S2-4` | 2.0 | `CoachingDrawer`, `CosmicQuizRunner` single-reattempt integration, `/parent/progress` post-reattempt display, unit tests -> `build` & `test` pass. |
| `S2-5` | 3.0 | Add `@google-cloud/text-to-speech`, `src/domain/tts.ts`, `tts-server.ts`, `/api/tts`, `media-cache.ts` (`window.caches` tuple keys, 2-card lookahead, **"Save Deck Offline"** on `/`), Star Cards audio bar, `tests/domain/tts.test.ts` & `tests/lib/media-cache.test.ts` -> `build` & `test` pass. |
| `S2-6` | 2.5 | `/api/learners/[learnerId]/unlock-accent`, `offline-store.ts` coin/streak writes, `AvatarPicker`, `CoinBadge`, complete Sprint 2 rules/API suites, `tests/e2e/sprint2-scanner-tts.spec.ts` (Critical User Journeys 3, 4 + 3 proof screenshots) -> full Sprint 2 verification green. |

### Locked Dependencies & Scripts (`package.json`)

* **Sprint 1 Runtime (`engines.node: ">=22.0.0 <23.0.0"`):** `next@^15.5`, `react@^19`, `react-dom@^19`, `typescript@^5`, `tailwindcss@^4`, `firebase@^11`, `firebase-admin@^13`, `zod@^3.24`, `ts-fsrs@^5.2`, `papaparse@^5.5`, `@dnd-kit/core@^6.3`, `@dnd-kit/sortable@^10.0`, `@dnd-kit/utilities@^3.2`.
* **Added in Sprint 2:** `S2-1`: `pdfjs-dist@^4.10`, `react-image-crop@^11`, `@google/genai@^1` (plus `postinstall`: `node scripts/copy-pdfjs-assets.mjs`); `S2-5`: `@google-cloud/text-to-speech@^6`.
* **Dev:** `vitest@^3`, `@vitejs/plugin-react@^4`, `@vitest/coverage-v8@^3`, `jsdom@^26`, `@testing-library/react@^16`, `@testing-library/jest-dom@^6`, `@firebase/rules-unit-testing@^3`, `@playwright/test@^1.52`, `eslint@^9`, `@eslint/eslintrc@^3`, `eslint-config-next@^15.5`, `@tailwindcss/postcss@^4`, `@types/papaparse@^5.3`, `@types/node@^22`, `@types/react@^19`, `@types/react-dom@^19`.
* **Scripts:** `dev` (`next dev`), `build` (`next build`), `start` (`next start`), `lint` (`next lint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run --coverage`), `test:rules` (`npx --yes firebase-tools@^14 emulators:exec --project demo-gialaxy --only auth,firestore,storage "npx vitest run --config vitest.rules.config.ts"`), `test:e2e` (`npx --yes firebase-tools@^14 emulators:exec --project demo-gialaxy --only auth,firestore,storage "GIALAXY_USE_MOCKS=true NEXT_PUBLIC_USE_EMULATORS=true NEXT_PUBLIC_GIALAXY_E2E_AUTH=true npx playwright test"`).

### Target Files to Create/Modify (Exact Repository-Relative Allowlist)

Every Sprint 1 file (including files modified later in Sprint 2) is listed explicitly below with zero brace globs; Sprint 2-only new files live in [`specs/gialaxy-sprint2-pipeline.md#6`](../../specs/gialaxy-sprint2-pipeline.md#6-sprint-2-target-files-allowlist-exact-repository-relative-paths), and full schemas/route DTOs live in [`specs/gialaxy-v1-contracts.md`](../../specs/gialaxy-v1-contracts.md).

#### 1. Scaffolding, Hosting, Security Rules & Governance

| Exact File Path | Op | Story | Actionable Changes |
| :--- | :---: | :---: | :--- |
| `package.json` | C/M | S1-1/S2-1/S2-5 | S1-1: pin Node 22 + Sprint 1 runtime/dev deps & scripts; S2-1: scanner deps & `postinstall`; S2-5: TTS dep. |
| `next.config.ts` | C/M | S1-1/S2-1/S2-5 | S1-1: `serverExternalPackages: ['firebase-admin']`, `images.unoptimized: true`, `X-Robots-Tag: noindex, nofollow`, `/sw.js` `no-cache, no-store, must-revalidate`; S2-1: webpack `canvas: false`; S2-5: add `'@google-cloud/text-to-speech'`. |
| `tsconfig.json` | C | S1-1 | `strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "bundler"`, alias `@/* -> ./src/*`. |
| `postcss.config.mjs` | C | S1-1 | Register `@tailwindcss/postcss` for Tailwind v4. |
| `eslint.config.mjs` | C | S1-1 | ESLint 9 flat config using `@eslint/eslintrc` `FlatCompat` for `eslint-config-next/core-web-vitals`; ignore `.next/`, `public/pdfjs/`, `coverage/`. |
| `vitest.config.ts` | C | S1-1 | `jsdom` default, `environmentMatchGlobs: [['tests/api/**', 'node']]`, `setupFiles: ['./vitest.setup.ts']`, `@/*` alias, v8 `>= 85%` branch coverage on `src/domain/**`; exclude `tests/e2e` and `tests/rules`. |
| `vitest.rules.config.ts` | C | S1-1 | Dedicated Node-environment Vitest config (`environment: 'node'`, `include: ['tests/rules/**/*.test.ts']`) for `test:rules`. |
| `vitest.setup.ts` | C | S1-1 | Import `@testing-library/jest-dom/vitest`. |
| `.firebaserc` | C | S1-1 | Default project alias `"demo-gialaxy"` for local and CI emulators. |
| `firebase.json` | C | S1-1 | Wire `firestore.rules`, `firestore.indexes.json`, `storage.rules`, emulators (`auth:9099`, `firestore:8080`, `storage:9199`). |
| `apphosting.yaml` | C/M | S1-1/S2-1 | `asia-southeast1`: `cpu: 1`, `memoryMiB: 512`, `minInstances: 0`, `maxInstances: 2`, `concurrency: 20`; env `GIALAXY_REGION`, `GCS_BUCKET_NAME`; S1-1 secret `BOOTSTRAP_ADMIN_EMAILS`; S2-1 adds `GEMINI_API_KEY`. |
| `firestore.rules` | C/M | S1-1/S2-1/S2-6 | `rules_version = '2'` per [`specs/gialaxy-v1-contracts.md#5`](../../specs/gialaxy-v1-contracts.md#5-security-rules-predicates-env-vars--e2e-emulator-wiring): enabled lowercased allowlist, `allow create` without `!exists(...)`, draft/published isolation, `LEARNER` field-restricted update; S2-1 adds `ingestionJobs` Parent read-only; S2-6 adds bounded `coinLedger` (`UNLOCK_*` server-only). |
| `firestore.indexes.json` | C | S1-1 | Composite indexes: `decks(publishState,updatedAt DESC)`, `srsCards(deckId,due)`, `srsCards(isLeech,lapses DESC)`. |
| `storage.rules` | C | S1-1 | `rules_version = '2'` via `firestore.get`: `decks/{deckId}/media/{file}` (`image/webp <= 5 MB`) Parent read and write / `PUBLISHED` Kid read; deny client `ingestion-staging/**` and `tts-cache/**`. |
| `public/sw.js` | C | S1-4 | Runtime cache-on-visit Service Worker (`gialaxy-shell-v1`) per [`specs/gialaxy-v1-contracts.md#4`](../../specs/gialaxy-v1-contracts.md#4-client-state-study-behavior--offline-shell-rules) (bypass `RSC`/`Next-Router-*` & `/api/*`, preserve `gialaxy-media-v1`). |
| `.env.example` | C | S1-1 | Exact 6 `NEXT_PUBLIC_FIREBASE_*` keys plus `NEXT_PUBLIC_USE_EMULATORS`, `NEXT_PUBLIC_GIALAXY_E2E_AUTH`, `GIALAXY_USE_MOCKS`, `GIALAXY_REGION`, `GCS_BUCKET_NAME`, `BOOTSTRAP_ADMIN_EMAILS`, `GEMINI_API_KEY`. |
| `.gitignore` | M | S1-1 | Keep existing entries, track `!.env.example`, ignore `.next/`, `out/`, `coverage/`, `playwright-report/`, `test-results/`, `public/pdfjs/`, `.firebase/`, `*-debug.log`. |
| `.github/workflows/ci.yml` | M | S1-1 | Keep Node 22 + doc budgets; set `GIALAXY_USE_MOCKS=true` + all 6 mock `NEXT_PUBLIC_FIREBASE_*` vars; add `npm run build` + Java 21 (`temurin`) + `npm run test:rules`. |
| `tools/check-doc-budgets.mjs` | M | S1-1 | Skip `.next`, `coverage`, `.firebase`, `out`, `playwright-report`, `test-results`, `public/pdfjs`; enforce `docs/designs/*.md <= 64 KB` and `specs/*.md <= 24 KB`. |
| `README.md` | C | S1-1 | Local setup, mock/emulator commands, links to `AGENTS.md`, `docs/designs/`, `specs/`, and folder contracts. |
| `PLAN.md` | C | S1-1 | Sprint 1 active plan (`S1-1`–`S1-8`, 21.5 AI hours, Lane B Guided UAT) within 40 KB budget. |
| `BACKLOG.md` | C | S1-1 | Sprint 2 (`S2-1`–`S2-6`, 16.5 AI hours) and v2+ backlog within 40 KB budget. |
| `.scrum-team/status.md` | C | S1-1 | Active sprint tracker within 8 KB budget. |
| `src/domain/README.md` | C | S1-1 | Contract enforcing pure domain modules and `>= 85%` branch coverage. |
| `src/lib/README.md` | C | S1-1 | Contract enforcing ADC credentials, allowlist-filtered JSON logging, and segmented offline writes. |
| `src/app/README.md` | C | S1-1 | Contract enforcing `'use client'` study/parent shells and Next.js 15.5 `await params`. |
| `src/app/api/README.md` | C | S1-1 | Contract enforcing Bearer `checkRevoked` auth, live allowlist verification, and per-UID rate limits. |
| `src/components/README.md` | C | S1-1 | Contract enforcing WCAG 2.2 AA contrast, touch targets, keyboard parity, and reduced motion. |
| `tests/README.md` | C | S1-1 | Contract separating unit (`domain`/`lib`/`components`), Node API, Node rules emulator, and Playwright E2E suites. |

#### 2. Domain & Core Lib (`src/domain/`, `src/lib/`)

| Exact File Path | Op | Story | Actionable Changes |
| :--- | :---: | :---: | :--- |
| `src/domain/schemas.ts` | C/M | S1-2/S2-2/S2-6 | Zod schemas, TS types, and Avatar/Accent catalog per [`specs/gialaxy-v1-contracts.md#1`](../../specs/gialaxy-v1-contracts.md#1-core-domain-zod-schemas--catalogs-srcdomainschemasts); S2-2 adds flat Gemini DTO & `normalizeGeminiBox`; S2-6 adds `CoinLedgerDoc`. |
| `src/domain/scoring.ts` | C/M | S1-2/S2-4/S2-6 | `normalizeBlankAnswer`, `gradeQuestion`, `computeAcademicAccuracy`, `computeCosmicPoints`; S2-4 adds `computePostReattemptAccuracy` (`max(r_1, r_reattempt)`) & `resolveCoachingStep`; S2-6 adds `buildSessionCoinBreakdown` (`Asia/Manila`). |
| `src/domain/fsrs.ts` | C | S1-2 | Pin `ts-fsrs@^5.2` (`fsrs-5-v1`), bijective snake_case <-> `SrsCardDoc` mapper (`learningSteps`), `scheduleFirstPass` (`isLeech = lapses >= 6`), `filterActiveSrsCards`, `mergeNewerSrsCard`. |
| `src/domain/star-cards.ts` | C | S1-2 | `projectQuestionsToStarCards` (`PAIR_MATCH` decomposition); reducer for `First Look`, `Memory Check`, flip, `swap`, 4-slot requeue, and stack-based `Ctrl/Cmd+Z` undo. |
| `src/domain/glossary.ts` | C | S1-2 | `STARTER_GLOSSARY`, `mergeDeckGlossary` (deck overrides starter), XSS-safe `tokenizeGlossaryText` (longest-match word-boundary, skipping `{{blankId}}`). |
| `src/domain/i18n.ts` | C | S1-2 | `en`/`fil` learner dictionaries, `resolveLocalizedText`, exact English/Filipino missing-translation banners, and offline Filipino audio notice. |
| `src/domain/starter-decks.ts` | C | S1-7 | Two bilingual (`en`/`fil`) `PUBLISHED` starter decks (Grade 4 Science & PH Geography) covering all 5 Core 4 types, glossary, `distractorExplanation`, and `subtleHint`. |
| `src/domain/importers.ts` | C | S1-7 | `parseDeckJson` (Zod Core 4 + deck backup) and `parseFlatCsv` (RFC 4180 UTF-8 per [`specs/gialaxy-v1-contracts.md#2`](../../specs/gialaxy-v1-contracts.md#2-flat-csv-import-contract-srcdomainimportersts)). |
| `src/lib/logger.ts` | C | S1-1 | Allowlist-filtered Cloud Logging JSON (`severity`, `route`, `status`, `durationMs`, `code`, `trace`). |
| `src/lib/firebase-client.ts` | C | S1-3 | `'use client'` lazy init with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` + `memoryLocalCache()` fallback (`persistenceDegraded`) and emulator wiring. |
| `src/lib/firebase-admin.ts` | C | S1-3 | Lazy Admin SDK singletons (`getAdminAuth`, `getAdminDb`, `getAdminBucket`) using ADC (or `FIREBASE_CONFIG.storageBucket` fallback) and emulator env vars. |
| `src/lib/auth-guard.ts` | C | S1-3 | `verifyRequestAuth(req, role?)`: Bearer `verifyIdToken(token, true)`, `email_verified`, live `familyAllowlist/{email.lower()}.enabled === true`, and per-UID rate limiter. |
| `src/lib/pin-crypto.ts` | C | S1-3 | Isomorphic WebCrypto `PBKDF2-SHA256` (`100,000` iter, 16B salt) 4–6 digit PIN hash/constant-time verify and 5-attempt 15-min cooldown helper. |
| `src/lib/offline-store.ts` | C/M | S1-4/S2-6 | `learnerId` checkpoints (`deckVersion` reset), chunked `commitAcademicAttempt()` (`srsCards` chunks before final `attempts/{attemptId}` batch) + per-phase `memoryLocalCache` replay; S2-6 adds separate `commitSessionCoins()` & `commitDailyStreak()`. |

#### 3. Next.js API Routes (`src/app/api/`)

| Exact File Path | Op | Story | Actionable Changes |
| :--- | :---: | :---: | :--- |
| `src/app/api/health/route.ts` | C | S1-1 | Public `GET` -> `200 { status: 'ok', region: 'asia-southeast1', mocksEnabled }`. |
| `src/app/api/auth/session/route.ts` | C | S1-3 | `POST`: verify Google token, seed empty allowlist + 2 `PUBLISHED` starter decks via Admin SDK, bind `learners.linkedUid` (`409` on duplicate), or reject unallowlisted emails via revoke + `deleteUser` (`403`). |
| `src/app/api/admin/allowlist/route.ts` | C | S1-3 | `PARENT_ADMIN` `GET` (list entries) and `POST` (upsert/disable, `409 LAST_ADMIN` guard, `revokeRefreshTokens`). |
| `src/app/api/parent-pin/set/route.ts` | C | S1-3 | `PARENT_ADMIN` `POST`: 4–6 digit PIN update (initial setup allowed; existing PIN requires `currentPin` or `auth_time < 5 min`). |
| `src/app/api/decks/[deckId]/publish/route.ts` | C/M | S1-7/S2-3 | `PARENT_ADMIN` `POST` (`await params`): validate `1..200` `draftQuestions/*`, enforce 0 flags/stubs, chunked replacement of `questions/*`, reset flags, bump `deckVersion`, set `PUBLISHED`. |
| `src/app/api/decks/[deckId]/delete/route.ts` | C | S1-7 | `PARENT_ADMIN` `POST` (`await params`): chunked delete of deck, subcollections, and `decks/{deckId}/media/*`. |

#### 4. UI Pages & Components (`src/app/`, `src/components/`)

| Exact File Path | Op | Story | Actionable Changes |
| :--- | :---: | :---: | :--- |
| `src/app/layout.tsx` | C/M | S1-1/S1-3/S1-4 | S1-1: accessible shell & skip link; S1-3: wrap `AppProviders`; S1-4: register `/sw.js`. |
| `src/app/globals.css` | C | S1-1 | Tailwind v4 WCAG `>= 7:1` / `>= 4.5:1` palette, `prefers-reduced-motion`, zero overflow `320–1440 px`. |
| `src/app/page.tsx` | C/M | S1-1/S1-4/S2-5/S2-6 | S1-1: placeholder; S1-4: `'use client'` bilingual learner shelf (due counts, launchers, degraded banner); S2-5: **"Save Deck Offline"** button; S2-6: `CoinBadge` & `AvatarPicker`. |
| `src/app/study/[deckId]/star-cards/page.tsx` | C | S1-6 | `'use client'` (`await params`): load `questions/*`, active `srsCards`, checkpoint; mount `StarCardsRunner`. |
| `src/app/study/[deckId]/quiz/page.tsx` | C | S1-6 | `'use client'` (`await params`): load `questions/*` & checkpoint; mount `CosmicQuizRunner`. |
| `src/app/parent/page.tsx` | C/M | S1-3/S1-7/S2-1/S2-3 | `'use client'` English parent hub: S1-3 allowlist, kid profiles, PIN, Switch to Kid Mode; S1-7 decks, starters, JSON export; S2-1/S2-3 scan & Review Studio entry links. |
| `src/app/parent/decks/new/page.tsx` | C | S1-7 | `'use client'` route mounting `ManualDeckEditor` for new draft creation. |
| `src/app/parent/decks/[deckId]/edit/page.tsx` | C | S1-7 | `'use client'` route mounting `ManualDeckEditor` on `draftQuestions/*`. |
| `src/app/parent/import/page.tsx` | C | S1-7 | `'use client'` route mounting `ImportWizard`. |
| `src/app/parent/progress/page.tsx` | C/M | S1-8/S2-4 | `'use client'` per-child sessions, due counts, first-attempt accuracy, and `srsCards.isLeech == true` stubborn concepts; S2-4 adds post-reattempt accuracy column. |
| `src/components/providers/AppProviders.tsx` | C | S1-3 | Auth context (`PARENT_ADMIN` -> `/parent`, `LEARNER` -> `/` + redirect guard), active `learnerId`, `locale`, PIN `sessionStorage` lock, offline banner. |
| `src/components/auth/AuthGate.tsx` | C | S1-3 | Google SSO + `403` private-app block + E2E Auth Emulator test-account login helper (active only when `NEXT_PUBLIC_GIALAXY_E2E_AUTH=true`). |
| `src/components/auth/ProfileSwitcher.tsx` | C | S1-3 | One-tap `>= 56 px` shared-tablet child profile tiles. |
| `src/components/auth/ParentPinModal.tsx` | C | S1-3 | Offline WebCrypto PIN modal with 15-min lockout countdown and Google re-auth reset trigger. |
| `src/components/study/LocaleToggle.tsx` | C | S1-4 | `>= 44 px` `EN` / `FIL` toggle persisting `preferredLocale` and pausing opt-in quiz timers. |
| `src/components/study/GlossaryText.tsx` | C | S1-4 | XSS-safe prompt/explanation glossary popovers (never inside answer buttons), pausing opt-in quiz timers. |
| `src/components/quiz/QuestionRenderer.tsx` | C | S1-5 | Core 4 dispatch, once-per-card missing-translation banner, and optional diagram `<img>`. |
| `src/components/quiz/SingleChoiceCard.tsx` | C | S1-5 | `>= 56 px` single-choice / True-False answer buttons with ARIA radio semantics. |
| `src/components/quiz/MultiSelectCard.tsx` | C | S1-5 | `>= 56 px` multi-select checkboxes with clear submit action. |
| `src/components/quiz/FillBlankCard.tsx` | C | S1-5 | Inline `{{blankId}}` single-text inputs (`1..3` blanks) with accessible labels. |
| `src/components/quiz/PairMatchCard.tsx` | C | S1-5 | `@dnd-kit` drag plus two-tap pairing/unpairing and Enter/Space keyboard parity. |
| `src/components/quiz/ReorderCard.tsx` | C | S1-5 | `@dnd-kit/sortable` plus explicit `>= 44 px` Move Up / Move Down buttons on each row. |
| `src/components/study/StarCardsRunner.tsx` | C/M | S1-6/S2-5 | `First Look`/`Memory Check`, flip, `swap`, `Got It`/`Needs Review`, `Ctrl/Cmd+Z`, 4-slot requeue, isolated academic batch commit; S2-5 adds visible-side audio bar & 2-card lookahead. |
| `src/components/quiz/CosmicQuizRunner.tsx` | C/M | S1-6/S2-4 | Untimed default + pausing `SOFT_ALLOW_LATE`, offline refresh resume, separate `Accuracy` and `Game Points` displays, Sprint 1 simple miss panel; S2-4 wires `CoachingDrawer` + single Reattempt. |
| `src/components/parent/ManualDeckEditor.tsx` | C | S1-7 | Core 4 CRUD editing `draftQuestions/*` + optional `fil`/glossary/hints + publish button. |
| `src/components/parent/ImportWizard.tsx` | C | S1-7 | Deck metadata form + Zod JSON & RFC 4180 flat-CSV upload wizard with line-numbered errors. |

#### 5. Tests (`tests/` & `playwright.config.ts`)

| Exact File Path | Op | Story | Actionable Changes |
| :--- | :---: | :---: | :--- |
| `playwright.config.ts` | C | S1-8 | Launch app under emulators + `GIALAXY_USE_MOCKS=true`; Chromium projects at `390x844` and `1440x900`; traces + screenshots. |
| `tests/domain/schemas.test.ts` | C/M | S1-2/S2-2 | Zod Core 4 refinements, Avatar/Accent catalog; S2-2 adds `normalizeGeminiBox` & flat DTO mapping. |
| `tests/domain/scoring.test.ts` | C/M | S1-2/S2-4/S2-6 | Core 4 grading, accuracy isolation, `T_eff > 2s`, streak `k`; S2-4 adds Coaching & `max(r_1, r_reattempt)`; S2-6 adds `Asia/Manila` coin breakdown. |
| `tests/domain/fsrs.test.ts` | C | S1-2 | `ts-fsrs@^5` mapping (`learningSteps`), 6-lapse leech, orphan pruning, monotonic `lastReview`. |
| `tests/domain/star-cards.test.ts` | C | S1-2 | `::pair::` projection, `First Look`, `Memory Check`, `swap`, 4-slot requeue, and stack undo. |
| `tests/domain/glossary.test.ts` | C | S1-2 | Deck-over-starter precedence, longest-match word boundaries, XSS safety, and `{{blankId}}` skipping. |
| `tests/domain/i18n.test.ts` | C | S1-2 | `resolveLocalizedText` and exact `en`/`fil` missing-translation banner strings. |
| `tests/domain/starter-decks.test.ts` | C | S1-7 | Validates both bilingual starter decks against Core 4 Zod schemas and glossary/hint presence. |
| `tests/domain/importers.test.ts` | C | S1-7 | JSON import/export and RFC 4180 flat CSV (200-row cap, `{{b1}}` pipe answers, line errors). |
| `tests/lib/pin-crypto.test.ts` | C | S1-3 | WebCrypto `PBKDF2-SHA256` hash/verify, wrong-PIN rejection, and 5-attempt 15-min lockout. |
| `tests/components/quiz-cards.test.tsx` | C | S1-5 | Testing Library smoke tests for Core 4 cards, two-tap `PairMatchCard`, Move Up/Down `ReorderCard`, and glossary tap isolation. |
| `tests/rules/security-rules.test.ts` | C/M | S1-1/S1-3/S1-7/S2-1/S2-6 | Node-env `@firebase/rules-unit-testing` Firestore + Storage suites: `.lower()` email, `enabled == false` denial, `draftQuestions` vs. `questions` publish lock, `Parent` read/write on `decks/{deckId}/media/*`, `LEARNER` field-restricted update, 30-item batch without 20-lookup failure, bounded `coinLedger` & standalone daily streak, server-only `UNLOCK_*` & `ingestion-staging`/`tts-cache` denial. |
| `tests/api/routes.test.ts` | C/M | S1-3/S1-7/S2-1/S2-2/S2-5/S2-6 | Node-env mocked `/api/*` tests: health, allowlist bootstrap/starter seed/GET/last-admin guard/`checkRevoked`/`403`, PIN `/set` re-auth guard, publish chunking & `deckVersion++`, `/delete`, rate limits, plus Sprint 2 presign, page proxy, JSON batch, TTS (`400`/`412`/`429`), and server accent unlock tests. |
| `tests/e2e/sprint1-study.spec.ts` | C | S1-8 | Playwright Critical User Journeys 1, 2, 5 under Firebase Emulators: allowlist block, tablet switcher + offline PIN, manual/CSV publish, bilingual toggle/fallback/glossary isolation, Star Cards + offline mid-quiz refresh via `public/sw.js`, explicit `setViewportSize({ width: 320, height: 568 })` and `200%` text-zoom zero-overflow WCAG checks, 3 proof screenshots. |

### Verification Plan

* **Build, Lint, Types & Doc Budgets:** Run `node tools/check-doc-budgets.mjs`, `npm run lint`, `npm run typecheck`, and `npm run build` (0 errors; `docs/designs/*.md <= 64 KB`, `specs/*.md <= 24 KB`).
* **Unit, Component & API Suite:** Run `npm test` (`vitest run --coverage`) verifying `>= 85%` branch coverage on `src/domain/` plus component and Node-env `/api/*` tests at \$0 external spend.
* **Emulator Security Rules:** Run `npm run test:rules` (Node Vitest against Auth, Firestore, and Storage emulators on `demo-gialaxy`) verifying fail-closed rules across `PARENT_ADMIN`, `LEARNER`, disabled members, cross-learner, and outsider principals.
* **Playwright Real-App Click-Through QA & Screenshots:** Run `npm run test:e2e` (Firebase Emulators + `GIALAXY_USE_MOCKS=true` for Gemini/TTS) verifying offline Service Worker refresh, WCAG 2.2 AA targets/contrast, and zero overflow across `320x568`, `390x844`, `1440x900`, and `200%` zoom, capturing 1–3 proof screenshots per sprint *(updated screen, completed journey, guardrail/warning state)*.
* **Post-Deploy GCP & Firebase Console Checklist:** Confirm Firebase App Hosting in `asia-southeast1`, grant `roles/iam.serviceAccountTokenCreator` to `firebase-app-hosting-compute` and enable IAM Credentials API, configure Artifact Registry 2-image pruning, apply `gcloud storage buckets update --lifecycle-file=gcs-lifecycle.json --cors-file=gcs-cors.json`, set advisory GCP billing alerts (\$2 / \$4 / \$5), configure Secret Manager access (`BOOTSTRAP_ADMIN_EMAILS`, Sprint 2 `GEMINI_API_KEY`), and verify Firebase Auth Google authorized domains.

<!-- Provenance: Indicates initial structural drafting via EGM. -->
*Drafted with EGM*

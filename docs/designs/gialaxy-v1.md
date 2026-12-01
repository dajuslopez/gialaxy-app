# Gialaxy v1 — Private Family Study & Quiz Platform

* **Author:** Darrell Justin Lopez (`dajuslopez`)
* **Status:** In Review
* **Date:** 2026-12-01

---

## Overview

Gialaxy v1 is a private family study web app built on **"One Deck, Many Engines."** One parent-authored or scanned deck powers **Star Cards** (active-recall flashcards with spaced repetition) and **Cosmic Quiz** (an untimed-by-default quiz), sharing one mastery store while firewalling **Academic Accuracy** from **Game Points / Star Coins**.

Access is **private household only**: personal devices use allowlisted Google logins, while shared tablets add a one-tap **Child Profile Switcher** behind a Parent PIN. Learner screens ship in **Bilingual English/Filipino (`en`/`fil`)** with a deck glossary (parent menus stay English). Targeting under **\$5/month**, v1 delivers across **Sprint 1** (private access, bilingual study loop, manual/imported decks) and **Sprint 2** (AI worksheet scanner, Review Studio, Mistake Coaching, cached Neural2 audio, starter Star Coins + Avatar).

## The Problem

Turning school worksheets into steady English and Filipino home study stalls from parent prep fatigue and child friction.

* **Classroom apps clash with home study:** Public sign-ups, leaderboards, and countdown timers penalize kids who pause for translations, glossary hints, or read-aloud; browser speech also lacks usable Filipino voices.
* **Authoring drains parent evenings:** Re-typing one lesson for flashcards and quizzes doubles work, mandatory translations stall manual decks, and phone-only photo apps force editing long scans on small screens.
* **Single-login apps stall shared tablets:** Young kids without email accounts cannot switch profiles without adult help.
* **Monolithic specs delay value:** Nine formats, exam toolbars, arcades, and classroom lobbies bury daily study under unused features.

**v1 Solution:** Parents author or scan once to power **Star Cards** and calm **Cosmic Quiz**. Kids tap their profile on shared tablets and study in English or Filipino using plain-English labels (`First Look`, `Memory Check`, `Accuracy`, `Game Points`, `Why That's Tricky`) and deck hints, while parents keep English menus in Sprint 1 and gain phone-to-laptop scanning, cached read-aloud, non-spoiling coaching, and cosmetic Star Coins in Sprint 2.

## Goals

* **Two-Week Family Metric:** Within two weeks of launch, a child or family member willingly completes regular sessions on one deck across Star Cards and Cosmic Quiz without frustration or heavy adult hand-holding.
* **Sub-\$5/Month Budget:** Stay under **\$5/month** (**\$0** idle web compute), guarded by monthly caps (`250` scanned pages, `850,000` speech characters) and **\$2 / \$4 / \$5** billing alerts.
* **Sprint 1 — Core Bilingual Loop:** Private allowlisted Google auth (`Parent`/`Kid`), hidden drafts, and a PIN-gated shared-tablet Child Profile Switcher (`learners/{learnerId}`); normalized Core 4 decks (`SINGLE_CHOICE` incl. True/False, `MULTI_SELECT` net partial credit `>= 0`, `FILL_IN_BLANK` `TEXT_SINGLE` 1–3 blanks, flat `PAIR_MATCH` 2–6 pairs, flat `REORDER_SEQUENCE` 3–6 items) with tap/drag/keyboard parity and offline per-`learnerId` resume across **Star Cards** (first-pass spaced repetition, stubborn flag at `>= 6` lapses) and untimed-by-default **Cosmic Quiz** (pausing opt-in timer, separated `Accuracy` vs. `Game Points`); English Manual Editor, 2 bilingual starters, JSON + flat CSV import, household summary, `en`/`fil` learner UI, and starter + deck glossary on prompts/explanations only.
* **Sprint 2 — Scanner, Coaching, Audio & Engagement:** PDF (`<= 25p / 25 MB`) and JPG/PNG/WebP capture into private 7-day auto-deleted staging previews for phone-to-laptop review, resumable 2-page zero-retention scans, side-by-side grounding Review Studio + browser cropper with `unresolvedReviewFlagsCount === 0` publish lock; non-spoiling 2-step Mistake Coaching (`Why That's Tricky` + fallback) and Reattempt preserving `firstAttemptAccuracyPercent`; cached `fil-PH`/`en-US` Neural2 read-aloud on published decks (`0.75x–1.25x`, Front-only on Star Cards, safe offline notice); and firewalled Star Coins (`+10`/`+50`/`+150`/`+50`) + Starter Avatar (4–6 presets, 2–3 accents).
* **WCAG 2.2 AA Baseline:** Semantic ARIA, keyboard parity, `>= 7:1` reading contrast (`>= 4.5:1` UI), `>= 44 px` controls / `>= 56 px` answer targets, `prefers-reduced-motion`, zero overflow (`320 px–1440 px`, 200% zoom).

### Sprint Phasing & AI Agent Build Hours

**AI Agent Build Hours** (spec, build, tests, click-through QA) stay separate from the **Owner UAT & Fix-Approval Window**. Both sprints are `[High-Risk]` (`Lane B: Mandatory Guided UAT`).

| Sprint | Stories | AI Agent Build Hours | Risk & UAT Lane |
| :--- | :---: | :---: | :--- |
| **Sprint 1** (Core Bilingual Loop) | 8 (`2.0–3.5 hrs`) | **21.5 hrs** | `[High-Risk]` Lane B: Guided UAT |
| **Sprint 2** (Scanner, Coaching, Audio, Engagement) | 6 (`1.5–3.5 hrs`) | **16.5 hrs** | `[High-Risk]` Lane B: Guided UAT |

## Non-Goals

* **Deferred to v2+:**
  * *Focus Exam & Proctoring:* Focus Exam mode, Assessment Toolbar (calculators, line reader, PDF overlay), integrity tracking, `HARD_LOCK` timers.
  * *Arcades & Deep Gamification:* All 5 Arcades (`Orbit Climb`, `Galaxy Grid`, `Nebula Arena`, `Gravity Tug`, `Star Vault`), Brain Lounge, AI Bots, 3-Slot Power-Up Belt, Redemption Questions, Summit Mastery, Quests (`+500`/`+1,000` coins), 8-category Avatar Shop.
  * *Remaining Formats & Sub-Variants:* `IMAGE_HOTSPOT`, `IMAGE_LABELING`, `PASSAGE_GROUP`/`HOT_TEXT`/`MULTI_PART`, `MATH_EQUATION` (LaTeX/CAS), `AUDIO_RESPONSE`, `FILL_IN_BLANK` (`TEXT_LETTER_BOXES` excluded for mobile keyboard bugs, `DROPDOWN`, `MATH_EXPRESSION`), `MATCH_DRAG_DROP` (`CATEGORIZE`, `INLINE_CLOZE_DRAG`, `MATCH_TABLE_GRID`).
  * *Accommodations, Admin Localization & Converters:* Sensory Focus Mode UI, Dyslexia fonts, Reduced Choices (`2–3`), Leveled Prompts, Extra Time multipliers, Filipino parent admin/editor menus (stay English), unconstrained offline Filipino dictionaries, server-side DOCX/PPTX conversion.
* **Permanently Out of Scope:** Multi-tenant classrooms, teacher rosters, 35-student live join-code lobbies, overnight exam suspension jobs, public sign-ups, and public deck marketplaces.

## Open Questions

None. All three architectural decisions were resolved with the Project Owner prior to drafting the Technical Plan: **Firebase App Hosting** (`asia-southeast1`), co-located **`asia-southeast1`** Cloud Firestore and Cloud Storage, and **`ts-fsrs@^5`** spaced-repetition scheduling.

## Critical User Journeys (CUJs)

### CUJ 1: Parent Allowlist, Child Profiles & Publishing (Sprint 1)

* **Given**: A private Gialaxy app with the primary Parent set, 2 bilingual starter decks, and an uninvited Google account.
* **When**: The outsider attempts login; the Parent signs in via allowlisted verified Google auth, adds family emails, sets up Kid profiles behind a Parent PIN for a shared tablet, previews a starter deck, and publishes a Core 4 deck via English Manual Editor, JSON, or flat CSV.
* **Then**: The outsider is blocked from household data; Kid profiles appear on the one-tap switcher while editing, scanning, and allowlist controls stay PIN-locked; `Needs Your Check` drafts stay hidden from Kids; and `Ready for Kids` decks open in Star Cards and Cosmic Quiz.

### CUJ 2: Learner Bilingual Star Cards -> Calm Cosmic Quiz (Sprint 1)

* **Given**: A Kid signs in on a personal device or taps their profile on a shared tablet and opens a published bilingual (or partial-bilingual) Core 4 deck.
* **When**: The Kid switches `en`/`fil` UI, taps glossary words in prompts/explanations, runs Star Cards `First Look` and `Memory Check` (flip, swap, `Got It`/`Needs Review`, `Ctrl/Cmd+Z` undo, 4-card requeue), starts untimed Cosmic Quiz (or enables the soft timer pausing during reading tools), refreshes offline mid-quiz, and finishes.
* **Then**: Partial-bilingual items show *"English only — no Filipino translation yet"*; glossary taps never trigger answer buttons; the quiz resumes at the exact next question for that `learnerId`; Core 4 works via tap, drag, and keyboard (`Multi-Select` floored at `0`); and `Accuracy` stays separate from `Game Points`.

### CUJ 3: Phone-to-Laptop AI Scanner & Review Studio (Sprint 2)

* **Given**: A signed-in Parent has a PDF (`<= 25p / 25 MB`) or worksheet photos (JPG/PNG/WebP) under the 250-page monthly cap.
* **When**: The Parent snaps/uploads pages on a phone (private 7-day auto-deleting staging previews), runs resumable 2-page extraction drafting bilingual Core 4 items, glossary terms, and distractor hints, opens `Needs Your Check` on a laptop in side-by-side Review Studio, resolves bounding-box/text-overlap flags and unsupported stubs, crops a diagram, and clicks `Ready for Kids`.
* **Then**: Publishing stays locked until `unresolvedReviewFlagsCount === 0`; approved decks keep permanent cropped diagrams while raw page previews auto-delete after 7 days; and Kids never see unvetted AI output.

### CUJ 4: Neural2 Read-Aloud, Coaching & Engagement (Sprint 2)

* **Given**: A Kid studies a published bilingual deck with cached `en-US`/`fil-PH` Neural2 audio under the 850,000-character monthly cap.
* **When**: The Kid plays Star Card front audio (`0.75x–1.25x`), flips in `Memory Check`, replays a cached deck offline, taps audio on an uncached Filipino card without a local Filipino voice, picks a wrong option in Cosmic Quiz (coached and uncoached manual items), reads `Why That's Tricky`, submits a Reattempt, and finishes Star Cards -> Cosmic Quiz.
* **Then**: Audio stays off on Star Card backs during `Memory Check`, replays cached offline without network waits, and shows *"Filipino voice unavailable offline"* instead of English speech; Step-1 Coaching gives a non-spoiling explanation (or subtle/retry fallback) with timers off; Reattempt lets the Kid find the right answer without altering `firstAttemptAccuracyPercent`; and idempotent Star Coins (`+10`/`+50`/`+150`/`+50`) unlock Starter Avatar accents without changing Academic Accuracy or review intervals.

### CUJ 5: Multi-Day Due Cards & Parent Check-In (Sprint 1 -> Sprint 2)

* **Given**: A Kid has multi-day Star Cards and Cosmic Quiz history, including due cards, decomposed `Pair Match` cards, Reattempt fixes, and concepts missed `>= 6` times.
* **When**: The Kid clears `Due Cards`, and the Parent opens Household Progress (via Parent login or tablet PIN).
* **Then**: Spaced repetition schedules strictly from first-pass recall (tracking each `Pair Match` card independently) unaffected by Star Coins or Game Points; and the Parent views per-child recent sessions, due counts, first-attempt vs. post-reattempt accuracy, and stubborn concepts.

## Technical Plan (Architecture)

Gialaxy v1 runs as a single Next.js App Router application on **Firebase App Hosting** in **`asia-southeast1` (Singapore)**, paired with co-located **Cloud Firestore** and **Cloud Storage** in **`asia-southeast1`** and **`ts-fsrs@^5`** for spaced-repetition scheduling. These locked platform choices keep operating spend under **\$5/month** (**\$0** idle compute) while delivering ~40–70 ms Philippines latency and offline-first study.

### 1. Runtime Topology & Hosting Configuration

```text
+---------------------------------------------------------------------------+
| Browser Client (Phone / Shared Tablet / Laptop — Next.js App Router)      |
|  UI: Auth & Child Switcher | Star Cards (ts-fsrs) | Cosmic Quiz | Editor  |
|  Offline: Firestore persistentLocalCache (multi-tab / Safari fallback)    |
|           + learnerId ephemeral checkpoints + 50 MB IndexedDB LRU cache   |
|  Sprint 2: pdfjs-dist (ssr:false, 1.0 DPR, <=1536px JPEG 0.82)            |
|            + react-image-crop (WebP crop -> SHA-256)                      |
+-------------------+-------------------------------+-----------------------+
                    | HTTPS (Bearer idToken)        | Signed PUT / SDK Blob
                    v                               v
+---------------------------------------+  +--------------------------------+
| Firebase App Hosting (asia-southeast1)|  | Cloud Storage (asia-southeast1)|
| Cloud Run: 1 vCPU, 512 MiB, Node 22   |  | - ingestion-staging/{jobId}/   |
| minInstances: 0, maxInstances: 2      |  |   (7-day auto-delete rule)     |
| concurrency: 80                       |  | - decks/{deckId}/media/*.webp  |
| Route Handlers (/api/*) via ADC       |  | - tts-cache/{sha256}.mp3       |
| (firebase-app-hosting-compute)        |  +--------------------------------+
| Secrets (<=6): GEMINI_API_KEY,        |
|                BOOTSTRAP_ADMIN_EMAILS |
+----------+------------------+---------+
           |                  |
           v                  v
+-------------------+  +----------------------------------------------------+
| Firebase Auth &   |  | Paid-Tier External AI & Speech APIs (Server-Only)  |
| Cloud Firestore   |  | - @google/genai: gemini-2.5-flash (zero-retention) |
| (asia-southeast1) |  | - @google-cloud/text-to-speech: Neural2 allowlist  |
+-------------------+  +----------------------------------------------------+
```

**Locked Runtime Invariants:**
* **App Hosting (`apphosting.yaml`):** Deployed in `asia-southeast1` with `cpu: 1`, `memoryMiB: 512`, `minInstances: 0`, `maxInstances: 2`, and `concurrency: 80` on Node 22 (**\$0** idle compute).
* **IAM & Secrets:** Firestore, Cloud Storage, and Cloud TTS authenticate via `firebase-app-hosting-compute` Application Default Credentials (zero static JSON service keys). Cloud Secret Manager holds only `GEMINI_API_KEY` and `BOOTSTRAP_ADMIN_EMAILS`, staying at `<= 6` active secrets within the free tier.
* **Next.js Packaging & Privacy:** `next.config.ts` sets `serverExternalPackages: ['@google-cloud/text-to-speech', 'firebase-admin']` and sends `X-Robots-Tag: noindex, nofollow` on every response. Client Firebase initialization lives inside lazy `'use client'` guards so builds and SSR never touch browser SDK state.
* **Cookies & API Auth:** Because Firebase App Hosting strips every cookie except `__session` before forwarding to Cloud Run, all `/api/*` routes verify `Authorization: Bearer <idToken>` directly; any optional SSR session cookie must be named strictly `__session` (`HttpOnly; Secure; SameSite=Lax`).
* **Region, Caching & Cost Controls:** Co-locating App Hosting, Firestore, and Cloud Storage in `asia-southeast1` removes cross-region hops for PH users. Mandatory immutable browser headers (`Cache-Control: private, max-age=31536000, immutable`) plus IndexedDB caching keep monthly GCS egress under **\$0.50/month**. Artifact Registry enforces a 3-image retention cleanup policy, and GCP billing alerts fire at **\$2 / \$4 / \$5**.

---

### 2. Private Family Auth & Shared-Tablet Profiles

Household privacy is enforced across three fail-closed layers plus a shared-tablet Child Profile Switcher:

1. **Allowlist (`familyAllowlist/{normalizedEmail}`):** Stores lowercased, trimmed family emails with `role: 'PARENT_ADMIN' | 'LEARNER'` and `enabled: true`. On first run, `/api/auth/session` seeds `BOOTSTRAP_ADMIN_EMAILS` as `PARENT_ADMIN` if the collection is empty.
2. **Custom Claims & Outsider Removal (`POST /api/auth/session`):** Verifies the Google ID token (`email_verified === true`) against `familyAllowlist/{normalizedEmail}`. Allowlisted users receive Custom Claims `{ familyAllowed: true, role }` followed by a forced client token refresh. Uninvited or unverified accounts have refresh tokens revoked and `adminAuth.deleteUser(uid)` executed immediately, returning `403`.
3. **Fail-Closed Firestore & Storage Rules (`rules_version = '2'`):**
   * Every client read/write requires `request.auth != null`, `request.auth.token.email_verified == true`, `request.auth.token.familyAllowed == true`, and `exists(/databases/$(database)/documents/familyAllowlist/$(email))` (via `firestore.exists(...)` in Storage Rules).
   * `LEARNER` tokens may read `decks/{deckId}`, `questions/*`, and `decks/{deckId}/media/*` only when the parent deck has `publishState == 'PUBLISHED'`, and may access only their own `learners/{learnerId}/**` tree where `linkedUid == request.auth.uid`.
   * Client rules deny all access to `householdConfig/`, `systemQuotas/`, `tts-cache/`, and `ingestion-staging/` (`ingestion-staging/` uploads use short-lived server-signed PUT URLs; `tts-cache/` serves only via `/api/tts`).

**Shared-Tablet Child Switcher & Parent PIN:**
* Every learner record, `ts-fsrs` card, attempt, Star Coin ledger entry, and local crash-resume checkpoint is strictly scoped by `learnerId` (never by raw `auth.uid`).
* Personal-device kids map `learners/{learnerId}.linkedUid` to their `LEARNER` account; shared-tablet kids without email logins use managed profiles (`linkedUid: null`, `managedByParentUid: parentUid`) under a signed-in `PARENT_ADMIN` session.
* Exiting Kid Mode to open authoring, scanning, or allowlist tools requires a 4–6 digit **Parent PIN** stored on server-only `householdConfig/default` as a salted `scrypt` hash (16-byte random salt; PBKDF2-SHA256 supported via `hashAlg`), verified via `POST /api/parent-pin/verify` with constant-time comparison and 5-attempt lockout. All privileged server writes still require a verified `PARENT_ADMIN` Bearer token.

---

### 3. Firestore Collection Layout & Core Domain Schemas

Decks split lightweight metadata (`decks/{deckId}`) from a `questions` subcollection to stay well under Firestore's 1 MiB document cap and support additive v2+ formats without migrations.

| Collection Path | Access Scope | Purpose & Key Fields |
| :--- | :--- | :--- |
| `familyAllowlist/{normalizedEmail}` | Parent R/W; Rules lookup | `role`, `enabled`, `addedBy`, `createdAt` |
| `householdConfig/default` | Server Admin SDK only | `pinHash`, `pinSalt`, `hashAlg`, `failedPinAttempts`, `pinLockedUntil` |
| `learners/{learnerId}` | Parent R/W; linked Kid R | `displayName`, `linkedUid?`, `managedByParentUid?`, `preferredLocale`, `avatarPresetId`, `unlockedAccentIds[]`, `active` |
| `decks/{deckId}` | Parent R/W; Kid R (`PUBLISHED`) | `schemaVersion: 1`, `deckVersion`, `publishState`, `title`, `subject`, `primaryLocale`, `questionCount`, `eligibilitySummary`, `glossary[]`, `unresolvedReviewFlagsCount`, `ingestionMetadata?` |
| `decks/{deckId}/questions/{questionId}` | Parent R/W; Kid R (`PUBLISHED`) | Core 4 item (+ draft-only `UNSUPPORTED_TYPE_FALLBACK`), `orderIndex`, `weight`, `prompt`, `media?`, `explanation?`, `subtleHint?`, `reviewFlags[]`, `sourceCitation?` |
| `learners/{learnerId}/srsCards/{cardId}` | Scoped Kid / Parent R/W | `ts-fsrs` card keyed by `{questionId}` or `{questionId}::pair::{pairId}` |
| `learners/{learnerId}/attempts/{attemptId}` | Create-once (`!exists`) | Immutable session summary, `firstAttemptAccuracyPercent`, `postReattemptAccuracyPercent`, `gamifiedScore`, `itemResults[]` |
| `learners/{learnerId}/coinLedger/{ledgerKey}` | Create-once (`!exists`) | Append-only Star Coin ledger (`{attemptId}_{reason}`, `{yyyyMmDd}_DAILY_STREAK`, `UNLOCK_{accentId}`) |
| `ingestionJobs/{jobId}` | Parent R/W (Sprint 2) | Resumable scanner state, `stagingPages[]`, `completedBatches[]`, `expiresAt` (+7 days) |
| `systemQuotas/{yyyy-mm}` | Server Admin SDK only | Atomic monthly caps: `scannedPages` (`<= 250`), `ttsCharacters` (`<= 850000`) |

**Core Zod / TypeScript Domain Interfaces (`src/domain/schemas.ts`):**

```ts
export type Locale = 'en' | 'fil';
export interface LocalizedText { en?: string; fil?: string; }

export interface GlossaryEntry {
  term: string;
  aliases: string[];
  definition: LocalizedText;
  source: 'STARTER' | 'MANUAL' | 'AI';
}

export interface DeckDoc {
  schemaVersion: 1;
  deckVersion: number;
  publishState: 'DRAFT_REVIEW' | 'PUBLISHED';
  title: LocalizedText;
  primaryLocale: Locale;
  eligibilitySummary: { starCardsCount: number; cosmicQuizCount: number };
  glossary: GlossaryEntry[];
  unresolvedReviewFlagsCount: number;
  ingestionMetadata?: { jobId: string; sourceType: 'PDF' | 'IMAGE'; pageCount: number; model: string; stagingExpiresAt: string };
}

export type QuestionBase = {
  id: string; orderIndex: number; weight: number;
  prompt: LocalizedText;
  media?: { gcsPath: string; alt: string; width: number; height: number };
  explanation?: LocalizedText;
  subtleHint?: LocalizedText;
  reviewFlags: Array<{ code: 'LOW_TEXT_OVERLAP' | 'VISUAL_VERIFY_REQUIRED' | 'UNSUPPORTED_FORMAT'; resolved: boolean }>;
  sourceCitation?: { pageIndex: number; quoteText?: string; quoteBoundingBox?: [number, number, number, number] }; // [x0,y0,x1,y1] 0..1
};

export type QuestionDoc = QuestionBase & (
  | { type: 'SINGLE_CHOICE'; options: Array<{ id: string; text: LocalizedText; isCorrect: boolean; distractorExplanation?: LocalizedText }> }
  | { type: 'MULTI_SELECT';  options: Array<{ id: string; text: LocalizedText; isCorrect: boolean; distractorExplanation?: LocalizedText }> }
  | { type: 'FILL_IN_BLANK'; subType: 'TEXT_SINGLE'; blanks: Array<{ id: string; acceptedAnswers: string[] }> }
  | { type: 'MATCH_DRAG_DROP'; variant: 'PAIR_MATCH'; pairs: Array<{ pairId: string; left: LocalizedText; right: LocalizedText }> }
  | { type: 'REORDER_SEQUENCE'; directionLabel: LocalizedText; items: Array<{ itemId: string; text: LocalizedText }>; scoringMode: 'EXACT' | 'POSITIONAL' }
  | { type: 'UNSUPPORTED_TYPE_FALLBACK'; rawSnippet: string; reason: string }
);

export interface SrsCardDoc {
  cardId: string; deckId: string; questionId: string; pairId?: string;
  srsPolicyVersion: 'fsrs-5-v1';
  state: number; due: string; stability: number; difficulty: number;
  elapsedDays: number; scheduledDays: number; reps: number; lapses: number;
  lastReview?: string; isLeech: boolean; // card.lapses >= 6
}
```

**Deterministic Quiz-to-Star-Cards Projection:**
`projectQuestionsToStarCards(questions)` derives Star Cards dynamically with zero duplicated content:
* `SINGLE_CHOICE` / `MULTI_SELECT` (`cardId = {questionId}`): Front shows prompt (+ diagram); Back shows right option(s) + explanation.
* `FILL_IN_BLANK` (`cardId = {questionId}`): Front shows prompt with `_____` markers; Back shows primary accepted answers + explanation.
* `MATCH_DRAG_DROP` (`PAIR_MATCH`): Decomposes into 1 atomic card per pair (`cardId = ${questionId}::pair::${pairId}`); Front shows prompt stem + `left`; Back shows `right` + explanation. Each pair tracks FSRS stability independently.
* `REORDER_SEQUENCE` (`cardId = {questionId}`): Front shows prompt, `directionLabel`, and session-shuffled `items`; Back shows numbered canonical order + explanation.
* `UNSUPPORTED_TYPE_FALLBACK`: Excluded from projection and blocked from publishing.

---

### 4. Scoring, Spaced-Repetition (`ts-fsrs@^5`) & Coaching Math

Pure shared TypeScript functions execute all grading and scheduling rules identically across UI and tests.

**Per-Item Credit (`r_i` in `[0, 1]`):**
* `SINGLE_CHOICE`: `1.0` if selected option matches the right option; `0.0` otherwise.
* `MULTI_SELECT` Net Partial Credit (selected set `S`, right set `C`):
  `r = max(0, (|S ∩ C| - |S \ C|) / |C|)`
* `FILL_IN_BLANK` (`TEXT_SINGLE`, normalized via Unicode `NFD` accent stripping, outer trimming, single-space collapse, and lowercasing) & `PAIR_MATCH` Proportional Credit:
  `r = B_accurate / B_total`
* `REORDER_SEQUENCE`: exact order `1.0` / `0.0` (with optional positional partial credit `r = B_accurate / B_total` when `scoringMode === 'POSITIONAL'`).

**Academic Accuracy vs. Cosmic Quiz Game Points Firewall:**
* **Academic Accuracy** computes strictly from Attempt #1 and stays permanently firewalled from speed, streaks, Reattempts, and Star Coins:
  `AcademicAccuracy = (sum(r_i * w_i) / sum(w_i)) * 100%`
* **Cosmic Quiz Game Points** use **`OFF` (untimed) by default** (`S_speed = 0`). With opt-in **`SOFT_ALLOW_LATE`** (`g = 2.0s` reading grace, effective limit `T_eff`), elapsed active time `t` pauses automatically during TTS playback, bilingual toggles, and glossary popovers:
  * `S_base = round(600 * r_i)`
  * `S_speed = 400` if `r_i = 1` and `t <= g`; `round(400 * (1 - (t - g) / (T_eff - g)))` if `r_i = 1` and `g < t < T_eff`; `0` otherwise
  * `S_streak(k) = min(300, (k - 1) * 100)` if `k >= 2` and `r_i = 1`; `0` otherwise
  * `S_item = round((S_base + S_speed + S_streak) * 1.0)`

**Spaced Repetition (`ts-fsrs@^5`):**
* Uses `ts-fsrs@^5` (Node 22 compatible) with pinned FSRS-5 parameters: `srsPolicyVersion: 'fsrs-5-v1'`, `request_retention: 0.9`, `maximum_interval: 365`, `enable_short_term: false`.
* Same-session misses in `Memory Check` loop through the **4-card intra-session requeue**, while `ts-fsrs` updates cross-session intervals strictly from first-pass recall (`Got It` -> `Rating.Good`, `Needs Review` -> `Rating.Again`), flagging `isLeech = card.lapses >= 6` (`Stubborn Concepts`).
* `Ctrl/Cmd+Z` undo adjusts in-session first-pass verdicts prior to `AttemptFinalize` commit so undone taps never corrupt persisted schedules.

**Two-Step Distractor Coaching Fallback (Sprint 2):**
When a learner misses a Cosmic Quiz item, timers disable for that item and Step 1 opens the non-spoiling drawer in strict priority order:
1. Selected option's `distractorExplanation` (`"Why That's Tricky"`).
2. Question's `subtleHint` (covers manual and non-MCQ items).
3. Generic retry prompt (*"Check the key clue in the question and try once more."*).

Step 2 enables an in-place **Reattempt** updating `postReattemptAccuracyPercent` without altering `firstAttemptAccuracyPercent`.

---

### 5. Offline Sync & Idempotent Write Rules

* **Sole Committed Store:** Client Firestore initializes with `persistentLocalCache({ tabManager: persistentMultipleTabManager() })`, degrading to `memoryLocalCache()` with a non-blocking banner if Safari Private Browsing or IndexedDB restrictions block local persistence.
* **Ephemeral Checkpoints:** Mid-session state (`attemptId`, `deckVersion`, `currentIndex`, answers, requeue list, active timer ms) persists solely in `learnerId`-scoped browser storage (`gialaxy:checkpoint:v1:${learnerId}:${deckId}:${mode}`), producing zero per-tap Firestore writes. Mismatched `deckVersion` resets stale checkpoints with a notice.
* **Offline `AttemptFinalize` Queue (Zero Transactions):** Completing a session saves an `AttemptFinalize` marker locally and submits one idempotent Firestore `writeBatch`:
  * `learners/{learnerId}/attempts/{attemptId}` (`allow create: if !exists(...)`)
  * `learners/{learnerId}/srsCards/{cardId}` (first-pass `ts-fsrs` updates)
  * `learners/{learnerId}/coinLedger/{attemptId}_{reason}` (`+10` first-time right item, `+50` session complete, `+150` Star Cards->Quiz bridge) plus `{yyyyMmDd}_DAILY_STREAK` (`+50`), all guarded by `allow create: if !exists(...)` with updates/deletes denied.
* Learner paths never call Firestore `runTransaction` (which fails offline). Star Coin balances derive directly from summing the append-only `coinLedger` (with Avatar unlocks stored as idempotent negative entries `UNLOCK_{accentId}`), and the local `AttemptFinalize` marker clears after `waitForPendingWrites` resolves.

---

### 6. Sprint 2 AI Worksheet Scanner & Grounding Pipeline

1. **Client Bounded Pixel Engine:** `pdfjs-dist` imports dynamically (`ssr: false`) with self-hosted `pdf.worker.min.mjs` and `cmaps/` in `public/pdfjs/`. Pages rasterize one at a time at `1.0` logical DPR, max `1536 px` edge, JPEG `0.82` (~200–350 KB), immediately releasing memory via `canvas.width = 0; canvas.height = 0` to stay under iPadOS Safari `<canvas>` caps. Hard limits: PDF `<= 25 pages / 25 MB`; photos JPG/PNG/WebP. `.heic`/`.heif` files trigger an immediate client rejection notice explaining JPEG export.
2. **7-Day Staging Previews:** `POST /api/ingest/presign` issues 10-minute signed PUT URLs (with bucket CORS restricted to app origins) uploading to `ingestion-staging/{jobId}/page-{n}.jpg` in `asia-southeast1`. A **7-day GCS Object Lifecycle Delete rule** removes raw pages automatically while supporting phone-capture -> laptop Review Studio sessions.
3. **Resumable Batch Extraction (`POST /api/ingest/batch`):** Runs 2-page batches over Server-Sent Events (`text/event-stream`) emitting `: keepalive` heartbeats every 10 seconds to prevent App Hosting's ~60s proxy timeout. If a 2-page call approaches timeout (> 45s) or fails schema validation, the client automatically retries at **1 page per batch**. Each finished batch checkpoints to `ingestionJobs/{jobId}` so mobile sleep resumes at batch `i + 1`.
4. **Paid-Tier Gemini & Dual Grounding:** Calls `@google/genai` with paid-tier zero-retention `gemini-2.5-flash` (capped `thinkingBudget: 1024`), a flat Core-4 Zod `responseSchema`, and `UNSUPPORTED_TYPE_FALLBACK` stubs so non-Core-4 tasks are flagged rather than dropped. Gemini `[ymin, xmin, ymax, xmax]` (`0..1000`) coordinates convert deterministically to `[x0, y0, x1, y1]` (`0..1`).
   * *Digital PDFs:* Source-language stem token overlap `< 0.80` against `pdfjs-dist` page text raises `LOW_TEXT_OVERLAP`.
   * *Image-Only PDFs / Photos:* Attaches `quoteBoundingBox` highlights in side-by-side Review Studio under `VISUAL_VERIFY_REQUIRED`.
5. **Client Cropping, Quotas & Publish Lock:** Review Studio crops diagrams on `<canvas>` via `react-image-crop` to WebP (`<= 1024 px`), uploaded by `PARENT_ADMIN` to `decks/{deckId}/media/{sha256}.webp` (cached offline via Firebase Storage SDK + IndexedDB; immutable `gcsPath` stored in Firestore). `POST /api/ingest/batch` enforces the `250 pages/month` cap in `systemQuotas/{yyyy-mm}`; `POST /api/decks/{deckId}/publish` enforces `unresolvedReviewFlagsCount === 0` and zero `UNSUPPORTED_TYPE_FALLBACK` items.

---

### 7. Sprint 2 Neural2 TTS & Immutable Caching Pipeline

* **Pinned Voices:** Server allowlists strictly `fil-PH-Neural2-A`, `fil-PH-Neural2-D`, `en-US-Neural2-F`, and `en-US-Neural2-J` (blocking Studio, Chirp, and nonexistent `en-PH` Neural2).
* **Content-Addressed 1.0x Audio:** Keyed by `sha256("v1|" + voiceId + "|" + speakableText)`, synthesized once at `1.0x`, and stored at `tts-cache/{sha256}.mp3` (never storing 7-day signed URLs in Firestore). Speed adjustments (`0.75x–1.25x`) run client-side via `HTMLAudioElement.playbackRate`.
* **Serving & 50 MB LRU Cache:** Clients check a **50 MB IndexedDB LRU cache** first. On local miss, `POST /api/tts` verifies family auth and confirms `publishState == 'PUBLISHED'`, returning `audio/mpeg` from `tts-cache/{sha256}.mp3` (or synthesizing on miss) with `Cache-Control: private, max-age=31536000, immutable`. Star Cards restricts playback strictly to card Fronts during `Memory Check`.
* **850k Circuit Breaker & Safe Offline Notice:** Atomic monthly accounting in `systemQuotas/{yyyy-mm}` caps Cloud TTS at **850,000 characters/month**, prioritizing `fil-PH` (above `700,000` chars, `en-US` degrades to Web Speech first while reserving `150,000` chars for `fil-PH`). When offline or capped, missing local `fil`/`tl` device voices show *"Filipino voice unavailable offline"* instead of speaking Filipino in an English voice.

---

### 8. API Route Contracts, Decoupling Ports & Observability

**API Routes (Bearer `idToken` required on all except `/api/health`):**

| Route | Auth Gate | Contract & Invariants |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Returns `{ status: 'ok', region: 'asia-southeast1', mocksEnabled }`; no PII/secrets. |
| `POST /api/auth/session` | Verified Google token | Checks `familyAllowlist/{email}`, stamps `{ familyAllowed, role }` claims, or deletes uninvited user (`403`). |
| `POST /api/parent-pin/set` & `/verify` | `PARENT_ADMIN` | Writes/verifies salted `scrypt` (or PBKDF2) PIN in `householdConfig/default` (constant-time, 5-try lockout). |
| `POST /api/decks/{deckId}/publish` | `PARENT_ADMIN` | Zod-validates subcollection, enforces `unresolvedReviewFlagsCount === 0`, bumps `deckVersion`, sets `PUBLISHED`. |
| `POST /api/ingest/presign` | `PARENT_ADMIN` (S2) | Checks `<= 25` pages & `250p/mo` cap; returns 10-min signed PUT URLs under `ingestion-staging/{jobId}/`. |
| `POST /api/ingest/batch` | `PARENT_ADMIN` (S2) | SSE stream (`: keepalive` / 10s), `gemini-2.5-flash` 2p batch (1p retry fallback), writes drafts + grounding flags. |
| `POST /api/tts` | Family (`PUBLISHED`, S2) | Enforces voice allowlist, `PUBLISHED` deck & `850k` cap; serves/caches `tts-cache/{sha256}.mp3` (`immutable`). |

**Sprint 1 -> Sprint 2 Decoupling Ports (`src/ports/`):**
* `AudioPlaybackPort` (`speak`, `stop`, `setRate`, `getAvailability`): Sprint 1 wires a no-op stub into study UI; Sprint 2 mounts the Neural2 + IndexedDB LRU + safe fallback adapter with zero study-engine edits.
* `GlossaryEntry`: Canonical schema populated by starter/manual decks in Sprint 1 and Gemini in Sprint 2; rendered only inside prompts and explanations (never inside answer buttons).
* `AttemptEvent`: Immutable event emitted on item answer and session completion; Sprint 1 attaches accuracy and `ts-fsrs` writers, while Sprint 2 subscribes the Star Coins ledger with zero Sprint 1 UI edits.
* `AiIngestionProvider` & `TtsProvider`: Server adapters switched to deterministic local fixtures when `GIALAXY_USE_MOCKS=true` so CI, Firebase Emulator rules tests, and Playwright QA run at **\$0** API cost.

**Observability:**
`src/lib/logger.ts` emits Cloud Logging JSON (`severity`, `message`, `route`, `durationMs`, `logging.googleapis.com/trace` extracted from `x-cloud-trace-context`) through a redaction filter that strips emails, ID tokens, PINs, child display names, and worksheet text before output.

## Alternatives Considered

### Alternative A: Direct Cloud Run (Docker + GitHub Actions) or Vercel Hobby vs. Firebase App Hosting (`asia-southeast1`)

* **Pros**: Direct Cloud Run (`output: 'standalone'` Docker + GitHub Actions) exposes `>= 120s` timeouts without cookie stripping; Vercel Hobby gives quick Git previews without Dockerfiles.
* **Cons**: Direct Cloud Run adds Dockerfile, Workload Identity, and deploy-pipeline maintenance; Vercel Hobby splits IAM outside GCP (static JSON keys), caps serverless timeouts, and adds cross-cloud latency.
* **Reason for Rejection**: Rejected by author: Firebase App Hosting (`asia-southeast1`) deploys from GitHub to scale-to-zero Cloud Run (`minInstances: 0`, `maxInstances: 2`) with native ADC and managed rollbacks; SSE `: keepalive` heartbeats (1-page retry) and Bearer `idToken` headers handle its ~60s timeout and `__session` cookie rule.

### Alternative B: `us-west1` Always Free Storage vs. `asia-southeast1`

* **Pros**: `us-west1` qualifies for GCS Always Free (5 GB storage, 1 GB North America egress/mo at \$0).
* **Cons**: Separating storage in `us-west1` from `asia-southeast1` compute/Firestore and Philippines devices adds ~150–220 ms cross-Pacific RTT and inter-region egress fees.
* **Reason for Rejection**: Rejected by author: Co-locating Storage in `asia-southeast1` keeps ~40–70 ms Philippines RTT. Immutable caching (`max-age=31536000`), a 50 MB IndexedDB LRU cache, and 7-day staging auto-delete hold GCS spend under \$0.50/month.

### Alternative C: Custom Dual-Horizon Binary SM-2 vs. `ts-fsrs@^5`

* **Pros**: Hand-rolled binary SM-2 (~60 lines) adds zero npm packages and uses elementary ease math.
* **Cons**: Binary SM-2 traps tough cards at a `1.3` ease floor ("ease hell"), shifts interval edge-case testing onto app code, and schedules excess repeat reviews.
* **Reason for Rejection**: Rejected by author: `ts-fsrs@^5` (`srsPolicyVersion: 'fsrs-5-v1'`, `request_retention: 0.9`, `maximum_interval: 365`, `enable_short_term: false`) cuts redundant reviews on Node 22 while keeping the 4-card requeue, first-pass binary grading, and `lapses >= 6` leech tracking.

### Alternative D: Full Spec Phase 1 Monolith & Multi-Tenant Classrooms

* **Pros**: All 9 formats, 3 engines (incl. Focus Exam), full accommodations, and classrooms (`tenantId`, join-code lobbies) on Day 1 would cover the full spec upfront.
* **Cons**: CAS math, hotspots, passages, audio grading, and proctoring delay household validation; classroom lobbies and overnight suspension jobs expand auth risk and cost past < \$5/month.
* **Reason for Rejection**: Rejected by author: Gialaxy is permanently private-household only (no classrooms, join codes, or public sign-ups). Two sprints around flat Core 4, Star Cards, and Cosmic Quiz validate daily study first while subcollections and event ports let v2+ attach without rewrites.

### Alternative E: Server-Side Ingestion Worker & Capture-Device-Only Raw Pages

* **Pros**: A Cloud Run media container (LibreOffice/Poppler/OpenCV) converts PDF/DOCX/PPTX server-side; capture-device-only raw pages store zero staging bytes in GCS.
* **Cons**: A media container adds >1 GB image bloat, cold starts, and IAM overhead; capture-device-only pages trap phone-snapped reviews and cropping on tiny screens.
* **Reason for Rejection**: Rejected by author: Bounded client rasterization (`pdfjs-dist`, `1.0` DPR, `<= 1536 px` JPEG `0.82`, immediate canvas disposal) eliminates server containers within iPadOS Safari limits, and 7-day auto-deleted `ingestion-staging/` previews enable phone-to-laptop review without long-term raw storage.

### Alternative F: Individual Email Logins Only & Timed Cosmic Quiz Default

* **Pros**: Individual allowlisted Google logins map `auth.uid` 1:1 with zero PIN UI; default countdown timers activate speed points immediately.
* **Cons**: Young kids lack Google accounts or hit Family Link friction on shared tablets; default timers raise anxiety (Focus Mode/Extra Time deferred) and penalize bilingual, glossary, or TTS pauses.
* **Reason for Rejection**: Rejected by author: Adding a one-tap `learnerId` Child Profile Switcher behind a salted-`scrypt` Parent PIN gate keeps shared tablets usable while keeping `PARENT_ADMIN` token checks; Untimed (`OFF`) default with an opt-in `SOFT_ALLOW_LATE` timer (2s grace, pausing on reading tools) keeps study calm.

### Alternative G: `TEXT_LETTER_BOXES`, Bilingual Admin Chrome, Offline Filipino Dictionary & Full-Core-4 CSV

* **Pros**: Letter boxes cue spelling length; bilingual admin chrome unifies menus; an offline Filipino dictionary defines any word; polymorphic CSV edits all Core 4 formats in spreadsheets.
* **Cons**: Letter boxes hit mobile IME, predictive-text, and backspace bugs; bilingual admin menus double churn; offline EN/FIL dictionaries add 5–20 MB bloat and fail on affixed stems (*sumisipsip* -> *sipsip*); flat CSV breaks on nested bilingual pairs/distractors.
* **Reason for Rejection**: Rejected by author (`TEXT_LETTER_BOXES`, bilingual parent menus) and technical scope trade-offs (offline dictionary, polymorphic CSV): `FILL_IN_BLANK` uses normalized `TEXT_SINGLE`; learner UI is bilingual while parent menus stay English; starter + deck `glossary[]` (prompts/explanations only) avoids bloat and tap collisions; CSV handles flat `SINGLE_CHOICE`/`FILL_IN_BLANK` while Zod JSON carries full Core 4 decks.

### Alternative H: Dual Offline Write Queue, Stored Signed GCS URLs, Free AI Studio Key & Browser-Only Web Speech TTS

* **Pros**: A custom IndexedDB outbox adds queue UI; stored signed URLs skip fetches; free AI Studio keys and browser Web Speech cost \$0.
* **Cons**: Dual queues cause split-brain state, Safari quota bugs, and double Star Coin payouts (client `runTransaction` fails offline). V4 signed URLs expire in `<= 7` days. Free AI Studio keys allow retention on child worksheets. Browser Web Speech often lacks usable `fil-PH` voices.
* **Reason for Rejection**: Security, durability, and UX trade-offs reject all four: Firestore `persistentLocalCache` is the sole committed store with idempotent `writeBatch` + `!exists` rules (zero client transactions) and `learnerId` checkpoints; Firestore holds immutable `gcsPath` paths while `/api/tts` serves content-addressed `sha256` 1.0x MP3s; Sprint 2 uses a server-only paid-tier zero-retention `gemini-2.5-flash` key; cached Neural2 (`fil-PH`/`en-US`, `850k chars/mo` cap) replaces browser-only speech with a safe offline notice.

---

## Non-Functional Requirements

### Security & Privacy

* **3-Layer Family Allowlist**: `familyAllowlist/{normalizedEmail}` (seeded via `BOOTSTRAP_ADMIN_EMAILS`) gates `POST /api/auth/session` (`email_verified === true` Google SSO), stamping `{ familyAllowed, role }` Custom Claims and revoking/deleting outsiders (`403`); fail-closed Firestore/Storage Rules re-verify `exists(familyAllowlist/{email})` on every client access.
* **Published-Only Learner Reads & Parent PIN**: `LEARNER` tokens read decks, questions, media, and `/api/tts` only when `publishState == 'PUBLISHED'` (hiding drafts/`UNSUPPORTED_TYPE_FALLBACK`). Shared-tablet Parent PINs store salted `scrypt` hashes in server-only `householdConfig/default` (constant-time verify, 5-try lockout); privileged `/api/*` writes still require a `PARENT_ADMIN` Bearer `idToken` (optional SSR cookie strictly `__session`).
* **Zero-Retention AI, 7-Day Staging & Redaction**: Sprint 2 uses a server-only paid-tier zero-retention `GEMINI_API_KEY`. Raw scans enter private `ingestion-staging/` via 10-min signed PUT URLs and auto-delete after 7 days (GCS Lifecycle). `src/lib/logger.ts` emits redacted Cloud Logging JSON (`x-cloud-trace-context`, stripping PII/tokens/PINs/worksheet text); `next.config.ts` sends `X-Robots-Tag: noindex, nofollow`.

### Performance, Latency & Cost Ceiling (< \$5/month)

* **Latency & Offline Speed**: Co-located `asia-southeast1` hosting, Firestore, and Storage target ~40–70 ms Philippines RTT. `learnerId` checkpoints + `persistentLocalCache` (Safari `memoryLocalCache` fallback) resume offline in `< 500 ms`; local 50 MB IndexedDB LRU cache replays Neural2 audio in `< 50 ms` (`immutable` headers, GCS egress < \$0.50/month).
* **Scale-to-Zero Compute & Caps**: `apphosting.yaml` sets `minInstances: 0`, `maxInstances: 2`, `cpu: 1`, `memoryMiB: 512` (**\$0** idle). Artifact Registry prunes beyond 3 images; Secret Manager stays at `<= 6` secrets (2 active). `systemQuotas/{yyyy-mm}` caps scans at `250` pages/mo and TTS at `850k` chars/mo (`fil-PH` prioritized above `700k`), backed by **\$2 / \$4 / \$5** GCP billing alerts.

### Rollout, Compatibility & Rollback

* **Sprint 1 -> Sprint 2 Compatibility**: Writing `schemaVersion: 1`, `deckVersion`, `srsPolicyVersion: 'fsrs-5-v1'`, `publishState: 'PUBLISHED'`, and `learnerId` keys from Sprint 1 Day 1 ensures Sprint 2 `DRAFT_REVIEW` rules and ports (`AudioPlaybackPort`, `GlossaryEntry`, `AttemptEvent`) deploy without migrations or locking out Sprint 1 decks; stale checkpoints reset on `deckVersion` mismatch.
* **Instant Rollback & CI Isolation**: Firebase App Hosting supports instant revision rollback alongside Git reverts (additive fields keep prior revisions read-compatible). `GIALAXY_USE_MOCKS=true` switches AI/TTS adapters to local fixtures so CI (`typecheck`, `build`, Firebase Emulator rules tests) and Playwright QA run at **\$0** API spend.

---

### Additional Resources

* **Clean-Room Quiz Engine Specification**: [Google Doc](https://docs.google.com/document/d/162OL-H5xikSCvZXtF8RiLxyjg5_I9lxjsKByB77wLR4/edit?usp=drivesdk) — source pedagogy, grading math, and multi-engine requirements.
* **Phase 1 Brief (`concepts_brief.md`)**: Finalized brainstorm synthesis (9-lens review, contradictions, Sprint 1/2 staging).
* **Repo CI & Budget Tooling**: `.github/workflows/ci.yml` (Node 22 CI), `tools/check-doc-budgets.mjs` (doc size ceilings), `AGENTS.md`, and `.agents/resources/document_standards/feature-spec-standard.md`.

### Future Improvements

* **Focus Exam & Assessment Toolbar**: Timed Focus Exam (`HARD_LOCK` timers, integrity tracking) and Universal Assessment Toolbar (calculators, line reader, PDF overlay).
* **5 Earn-to-Play Arcades & AI Bots**: `Orbit Climb`, `Galaxy Grid`, `Nebula Arena`, `Gravity Tug`, `Star Vault`, Brain Lounge, and Synthetic AI Bots on the normalized deck and `AttemptEvent` layer.
* **Power-Ups, Redemption & Avatar Shop**: 3-Slot Power-Up Belt, End-of-Round Redemption Questions, Summit Mastery, Quests (`+500`/`+1,000` coins), and 8-category Explorer Avatar Cosmetic Shop.
* **Remaining 5 Question Formats & Sub-Variants**: `IMAGE_HOTSPOT`, `IMAGE_LABELING`, `PASSAGE_GROUP`/`HOT_TEXT`/`MULTI_PART`, `MATH_EQUATION` (LaTeX/CAS), `AUDIO_RESPONSE`, `FILL_IN_BLANK` (`TEXT_LETTER_BOXES`, `DROPDOWN`, `MATH_EXPRESSION`), and `MATCH_DRAG_DROP` (`CATEGORIZE`, `INLINE_CLOZE_DRAG`, `MATCH_TABLE_GRID`).
* **Specialized Per-Learner Accommodations**: Sensory Focus Mode UI, Dyslexia fonts (OpenDyslexic/Lexend/Atkinson), Reduced Choices (`2–3`), Leveled Prompts, Extra Time multipliers, optional Filipino admin menus, and server-side `.docx`/`.pptx` conversion.

## Detailed Implementation Plan

Work partitions into **Sprint 1 (`S1-1`..`S1-8`, 21.5 AI hrs)** and **Sprint 2 (`S2-1`..`S2-6`, 16.5 AI hrs)** so each sprint builds, passes CI, and ships cleanly. Sprint 1 (`S1-1` scaffold/rules/CI; `S1-2` auth/switcher/PIN; `S1-3` domain schemas/math/FSRS/Star Cards/glossary; `S1-4` i18n/ports/offline store/shell; `S1-5` Core 4 renderers; `S1-6` Star Cards & Cosmic Quiz runners; `S1-7` manual editor/starters/importers/publish API; `S1-8` progress dashboard & S1 verification). Sprint 2 (`S2-1` PDF/photo rasterizer & 7-day presign; `S2-2` 2-page SSE Gemini batch & grounding; `S2-3` Review Studio/cropper/zero-flag lock; `S2-4` Mistake Coaching & Reattempt; `S2-5` Neural2 TTS & 50 MB LRU cache; `S2-6` Star Coins, Avatar Picker & S2 verification).

### Locked Dependencies & Scripts (`package.json`)

* **Runtime (`engines.node: ">=22.0.0 <23.0.0"`):** `next@^15.5`, `react@^19`, `react-dom@^19`, `typescript@^5`, `tailwindcss@^4`, `firebase@^11`, `firebase-admin@^13`, `zod@^3.24`, `ts-fsrs@^5.2`, `papaparse@^5.5`, `@dnd-kit/core@^6.3`, `@dnd-kit/sortable@^10.0`, `@dnd-kit/utilities@^3.2`, `idb@^8`, `pdfjs-dist@^4.10`, `react-image-crop@^11`, `@google/genai@^1`, `@google-cloud/text-to-speech@^6`.
* **Dev:** `vitest@^3`, `@vitejs/plugin-react@^4`, `@vitest/coverage-v8@^3`, `jsdom@^26`, `@testing-library/react@^16`, `@testing-library/jest-dom@^6`, `fake-indexeddb@^6`, `@firebase/rules-unit-testing@^3`, `@playwright/test@^1.52`, `eslint@^9`, `eslint-config-next@^15.5`, `@tailwindcss/postcss@^4`, `@types/papaparse@^5.3`, `@types/node@^22`, `@types/react@^19`, `@types/react-dom@^19`.
* **Scripts:** `dev` (`next dev`), `build` (`next build`), `start` (`next start`), `lint` (`next lint`), `typecheck` (`tsc --noEmit`), `test` (`vitest run --coverage`), `test:rules` (`npx --yes firebase-tools@^14 emulators:exec --only auth,firestore,storage "vitest run tests/rules/security-rules.test.ts"`), `test:e2e` (`GIALAXY_USE_MOCKS=true playwright test`), `postinstall` (`node scripts/copy-pdfjs-assets.mjs` copying `pdf.worker.min.mjs` + `cmaps/` into generated `public/pdfjs/`).

### Target Files to Create/Modify

#### 1. Scaffolding, Hosting, Security Rules & Governance

| File (Op) | Story | Actionable Changes |
| :--- | :---: | :--- |
| `package.json` (C) | S1-1 | Pin Node 22 engine, runtime/dev deps, and scripts above. |
| `next.config.ts` (C) | S1-1 | `serverExternalPackages: ['@google-cloud/text-to-speech', 'firebase-admin']`, `images.unoptimized: true`, `X-Robots-Tag: noindex, nofollow`. |
| `tsconfig.json` (C) | S1-1 | `strict: true`, `noUncheckedIndexedAccess: true`, `moduleResolution: "bundler"`, alias `@/* -> ./src/*`. |
| `postcss.config.mjs` (C) | S1-1 | Register `@tailwindcss/postcss` for Tailwind v4. |
| `eslint.config.mjs` (C) | S1-1 | ESLint 9 flat config w/ `eslint-config-next/core-web-vitals`; ignore `.next/`, `public/pdfjs/`, `coverage/`. |
| `vitest.config.ts` (C) | S1-1 | `jsdom`, `@/*` alias, `fake-indexeddb/auto`, v8 `>= 85%` branch threshold on `src/domain/**` & `src/ports/**`; exclude `tests/e2e` & `tests/rules`. |
| `scripts/copy-pdfjs-assets.mjs` (C) | S1-1 | Copy `pdf.worker.min.mjs` and `cmaps/` from `node_modules/pdfjs-dist/` into `public/pdfjs/` (zero CDN deps). |
| `apphosting.yaml` (C) | S1-1 | `asia-southeast1`: `cpu: 1`, `memoryMiB: 512`, `minInstances: 0`, `maxInstances: 2`, `concurrency: 80`; public vars + secrets `GEMINI_API_KEY`, `BOOTSTRAP_ADMIN_EMAILS`. |
| `firebase.json` (C) | S1-1 | Wire `firestore.rules`, `firestore.indexes.json`, `storage.rules`, emulators (`auth:9099`, `firestore:8080`, `storage:9199`). |
| `firestore.rules` (C) | S1-1/S2-1 | `rules_version = '2'` fail-closed allowlist + `email_verified` + `familyAllowed`; `LEARNER` read-only on `PUBLISHED` & linked `learners/{learnerId}/**`; `!exists` create-only `attempts`/`coinLedger`; deny client `householdConfig`/`systemQuotas`; S2 `PARENT_ADMIN`-only `ingestionJobs`. |
| `firestore.indexes.json` (C) | S1-1 | Indexes: `decks(publishState,updatedAt DESC)`, `srsCards(deckId,due)`, `srsCards(isLeech,lapses DESC)`, `attempts(completedAt DESC)`, `ingestionJobs(createdAt DESC)`. |
| `storage.rules` (C) | S1-1 | `rules_version = '2'` via `firestore.exists`/`get`: `decks/{deckId}/media/{file}` (`image/webp <= 5 MB`) Parent W / `PUBLISHED` Kid R; deny client `ingestion-staging/**` & `tts-cache/**`. |
| `gcs-lifecycle.json` (C) | S2-1 | GCS Lifecycle Delete rule on `ingestion-staging/` at `age: 7` days. |
| `.env.example` (C) | S1-1 | Placeholder template for `NEXT_PUBLIC_FIREBASE_*`, `NEXT_PUBLIC_USE_EMULATORS`, `GIALAXY_USE_MOCKS`, `GIALAXY_REGION`, `GCS_BUCKET_NAME`, `GEMINI_API_KEY`, `BOOTSTRAP_ADMIN_EMAILS`. |
| `.gitignore` (M) | S1-1 | Keep existing entries, track `!.env.example`, ignore `.next/`, `out/`, `coverage/`, `playwright-report/`, `test-results/`, `public/pdfjs/`, `.firebase/`, `*-debug.log`. |
| `.github/workflows/ci.yml` (M) | S1-1 | Keep Node 22 + doc budgets; set `GIALAXY_USE_MOCKS=true` + mock public Firebase vars; add `npm run build` + Java 21 (`temurin`) + `npm run test:rules`. |
| `tools/check-doc-budgets.mjs` (M) | S1-1 | Skip `.next` & `coverage`; enforce `docs/designs/*.md <= 64 KB` and `specs/*.md <= 24 KB`. |
| `README.md` (C) | S1-1 | Setup, mock dev/test commands, emulator usage, and links to `AGENTS.md`, `docs/designs/`, and folder contracts. |
| `PLAN.md`, `BACKLOG.md`, `.scrum-team/status.md` (C) | S1-1 | Initialize Sprint 1 (`S1-1`..`S1-8`, 21.5 AI hrs, Lane B), Backlog (`S2-1`..`S2-6`, 16.5 AI hrs + v2+), and status log within size budgets (`40/40/8 KB`). |
| `src/{domain,ports,lib,app/api,components}/README.md` (C) | S1-1 | 5 folder contracts locking domain purity, `>= 85%` coverage, ADC/redaction rules, Bearer auth invariants, WCAG 2.2 AA, and zero client transactions. |

#### 2. Domain, Ports & Core Lib (`src/domain/`, `src/ports/`, `src/lib/`)

| File (Op) | Story | Actionable Changes |
| :--- | :---: | :--- |
| `src/domain/schemas.ts` (C) | S1-3/S2-2 | Zod schemas + TS types for `DeckDoc`, Core 4 `QuestionDoc` union (+ `UNSUPPORTED_TYPE_FALLBACK`), `GlossaryEntry`, `SrsCardDoc`, `AttemptDoc`, `CoinLedgerDoc`, `LearnerDoc`, `IngestionJobDoc`, API payloads; S2 flat Gemini schema + `normalizeGeminiBox`. |
| `src/domain/scoring.ts` (C) | S1-3/S2-4 | `normalizeBlankAnswer` (NFD/trim/collapse/lower), `gradeQuestion` (`MULTI_SELECT` net floor `0`), `computeAcademicAccuracy` (Attempt #1 only), `computeCosmicPoints` (`OFF` default, `SOFT_ALLOW_LATE` 2s grace); S2 `computePostReattemptAccuracy` & 3-tier `resolveCoachingStep`. |
| `src/domain/fsrs.ts` (C) | S1-3 | Pin `ts-fsrs@^5.2` (`fsrs-5-v1`, `request_retention: 0.9`, `maximum_interval: 365`, `enable_short_term: false`); export `createInitialSrsCard`, `scheduleFirstPass` (`GOT_IT->Good`, `NEEDS_REVIEW->Again`, `isLeech = lapses >= 6`), `isCardDue`. |
| `src/domain/star-cards.ts` (C) | S1-3 | `projectQuestionsToStarCards` (`PAIR_MATCH -> ${questionId}::pair::${pairId}`, excludes `UNSUPPORTED_TYPE_FALLBACK`); reducer for `First Look`/`Memory Check`, flip, swap, 4-card requeue, first-pass verdicts, `Ctrl/Cmd+Z` undo. |
| `src/domain/glossary.ts` (C) | S1-3 | `STARTER_GLOSSARY`, `mergeDeckGlossary`, longest-match word-boundary `tokenizeGlossaryText` (prompts/explanations only). |
| `src/domain/importers.ts` (C) | S1-7 | `parseDeckJson` (Zod Core 4 + `eligibilitySummary`) and `parseFlatCsv` (`papaparse`, `SINGLE_CHOICE`/`FILL_IN_BLANK` columns `type,prompt_en,prompt_fil,option_a..d,right_answer,explanation_en,explanation_fil`) with line-numbered errors. |
| `src/domain/starter-decks.ts` (C) | S1-7 | Two bilingual (`en`/`fil`) `PUBLISHED` starter decks (Grade 4 Science & PH Geography) covering Core 4, glossary, `distractorExplanation`, and `subtleHint`. |
| `src/domain/i18n.ts` (C) | S1-4 | `en`/`fil` learner dictionaries (`First Look`, `Memory Check`, `Accuracy`, `Game Points`, `Why That's Tricky`, fallback notices) + `resolveLocalizedText`. |
| `src/ports/audio.ts` (C) | S1-4 | `AudioPlaybackPort`, S1 `NoopAudioPlaybackAdapter`, and `computeTtsCacheKey(voiceId, text)` (`sha256("v1|" + voiceId + "|" + text)`). |
| `src/ports/attempt-events.ts` (C) | S1-4/S2-6 | `AttemptEvent` union + `AttemptEventBus`; S1 accuracy/`ts-fsrs` collectors; S2 idempotent Star Coin builders (`+10`/`+50`/`+150`/`+50`). |
| `src/ports/ai-ingestion.ts` (C) | S2-2 | `AiIngestionProvider` + `GeminiIngestionAdapter` (`@google/genai`, `gemini-2.5-flash`, `thinkingBudget: 1024`, zero-retention) + `< 0.80` digital overlap flagger. |
| `src/ports/tts.ts` (C) | S2-5 | `TTS_VOICE_ALLOWLIST` (`fil-PH-Neural2-A`/`D`, `en-US-Neural2-F`/`J`), `TtsProvider`, `GoogleCloudTtsAdapter` (1.0x MP3 via ADC). |
| `src/lib/firebase-client.ts` (C) | S1-2 | `'use client'` lazy Firebase init w/ `persistentLocalCache(persistentMultipleTabManager())` + `memoryLocalCache()` fallback (`persistenceDegraded` flag) & emulator wiring. |
| `src/lib/firebase-admin.ts` (C) | S1-2 | Lazy Admin SDK singletons (`getAdminAuth`, `getAdminDb`, `getAdminBucket`) using ADC. |
| `src/lib/auth-guard.ts` (C) | S1-2 | `verifyRequestAuth(req, role?)` checking Bearer `idToken`, `email_verified`, and live `familyAllowlist/{email}` (`401`/`403`). |
| `src/lib/pin-crypto.ts` (C) | S1-2 | 4–6 digit validation, `scryptSync` (16B salt; PBKDF2 dispatch), `timingSafeEqual`, 5-try 15-min lockout calc. |
| `src/lib/logger.ts` (C) | S1-1 | Cloud Logging JSON (`severity`, `route`, `durationMs`, `x-cloud-trace-context`) redacting emails, tokens, PINs, names, worksheet text. |
| `src/lib/offline-store.ts` (C) | S1-4/S2-6 | `learnerId` checkpoints (`gialaxy:checkpoint:v1:...` w/ `deckVersion` reset) + `commitAttemptFinalize()` single idempotent `writeBatch` (zero `runTransaction`). |
| `src/lib/tts-cache.ts` (C) | S2-5 | `idb` 50 MiB LRU cache (`gialaxy-tts-cache-v1`) + `Neural2AudioAdapter` (`playbackRate` `0.75x–1.25x`, `/api/tts` fetch, safe missing-`fil` Web Speech block). |
| `src/lib/pdf-rasterizer.ts` (C) | S2-1 | Dynamic `pdfjs-dist` (`ssr: false`, `/pdfjs/*`), `<= 25p / 25 MB`, `.heic` rejection notice, 1.0 DPR `<= 1536 px` JPEG `0.82`, `canvas.width = height = 0`, digital text extraction. |
| `src/lib/mock-providers.ts` (C) | S1-2/S2 | `GIALAXY_USE_MOCKS=true` fixtures: S1 mock auth tokens; S2 `MockAiIngestionProvider` & `MockTtsProvider` (valid silent MP3) for \$0 CI/QA. |

#### 3. Next.js API Routes (`src/app/api/`)

| File (Op) | Story | Actionable Changes |
| :--- | :---: | :--- |
| `src/app/api/health/route.ts` (C) | S1-1 | Public `GET` -> `200 { status: 'ok', region: 'asia-southeast1', mocksEnabled }`. |
| `src/app/api/auth/session/route.ts` (C) | S1-2 | `POST`: verify Google token, seed empty allowlist via `BOOTSTRAP_ADMIN_EMAILS`, set `{ familyAllowed, role }` claims, or revoke + `deleteUser` (`403`). |
| `src/app/api/parent-pin/{set,verify}/route.ts` (C) | S1-2 | `PARENT_ADMIN` `POST` routes hashing/verifying PIN on `householdConfig/default` with 5-try `429` lockout. |
| `src/app/api/decks/[deckId]/publish/route.ts` (C) | S1-7/S2-3 | `PARENT_ADMIN` `POST`: Zod-validate subcollection, enforce `unresolvedReviewFlagsCount === 0` & zero fallback stubs, bump `deckVersion`, set `PUBLISHED`. |
| `src/app/api/ingest/presign/route.ts` (C) | S2-1 | `PARENT_ADMIN` `POST`: check `<= 25p` & `250p/mo` cap, create `ingestionJobs/{jobId}` (+7d), return 10-min signed PUT URLs. |
| `src/app/api/ingest/batch/route.ts` (C) | S2-2 | `PARENT_ADMIN` `POST`: SSE (`: keepalive` / 10s), reserve quota, run 1–2p `AiIngestionProvider`, set overlap/visual flags, save drafts & `completedBatches`. |
| `src/app/api/tts/route.ts` (C) | S2-5 | Family `POST`: verify voice allowlist + `PUBLISHED` deck, stream/cache `tts-cache/{sha256}.mp3` (`immutable`), enforce `850k` cap (`fil-PH` priority above `700k`). |

#### 4. UI Pages & Components (`src/app/`, `src/components/`)

| File (Op) | Story | Actionable Changes |
| :--- | :---: | :--- |
| `src/app/layout.tsx`, `globals.css` (C) | S1-4 | Accessible font scale, `AppProviders`, skip link, Tailwind v4 WCAG `>= 7:1` / `>= 4.5:1` palette, `prefers-reduced-motion`, zero overflow `320–1440 px`. |
| `src/app/page.tsx` (C) | S1-4/S2-6 | Bilingual learner shelf: due counts, `Star Cards` & `Cosmic Quiz` launchers, offline banner; S2 `CoinBadge` + `AvatarPicker`. |
| `src/app/study/[deckId]/{star-cards,quiz}/page.tsx` (C) | S1-6 | Load published deck, learner `srsCards`, and `learnerId` checkpoint; mount `StarCardsRunner` / `CosmicQuizRunner`. |
| `src/components/providers/AppProviders.tsx` (C) | S1-4/S2 | Auth, active `learnerId`, `locale`, `AudioPlaybackPort` (S1 noop -> S2 Neural2), and `AttemptEventBus` (S2 Star Coin subscriber). |
| `src/components/auth/{AuthGate,ProfileSwitcher,ParentPinModal}.tsx` (C) | S1-2 | Google SSO + `403` private-app block, one-tap `>= 56 px` kid profile tiles, PIN modal w/ lockout countdown. |
| `src/components/study/{LocaleToggle,GlossaryText}.tsx` (C) | S1-4 | `>= 44 px` `EN`/`FIL` switch + accessible prompt/explanation glossary popovers (never inside answer buttons), pausing opt-in quiz timers. |
| `src/components/quiz/{QuestionRenderer,SingleChoiceCard,MultiSelectCard,FillBlankCard,PairMatchCard,ReorderCard}.tsx` (C) | S1-5 | Core 4 dispatch + partial-bilingual fallback notice + optional diagram `<img>`; `>= 56 px` choice cards, 1–3 `TEXT_SINGLE` inputs, `@dnd-kit` + tap/keyboard parity for `PAIR_MATCH` & `REORDER_SEQUENCE`. |
| `src/components/study/StarCardsRunner.tsx` (C) | S1-6/S2-5 | `First Look`/`Memory Check`, flip, swap, `Got It`/`Needs Review`, `Ctrl/Cmd+Z`, 4-card requeue, local checkpoint + batch commit; S2 Front-only audio bar (`0.75x–1.25x`). |
| `src/components/quiz/{CosmicQuizRunner,CoachingDrawer}.tsx` (C) | S1-6/S2-4 | Untimed default + pausing `SOFT_ALLOW_LATE`, offline resume, separated `Accuracy`/`Game Points`; S2 non-spoiling `Why That's Tricky` drawer + Reattempt. |
| `src/components/profile/{AvatarPicker,CoinBadge}.tsx` (C) | S2-6 | 6 SVG starter presets + 3 accents (`100/200/300` coins via `UNLOCK_{accentId}`) + derived ledger sum firewalled from Accuracy. |
| `src/app/parent/{page,decks/new/page,decks/[deckId]/edit/page,import/page,progress/page}.tsx` (C) | S1-2/7/8 | English parent hub (drafts/published, allowlist, kid profiles, PIN, starters), editor routes, import route, per-child progress & leech view. |
| `src/app/parent/{scan/page,review/[deckId]/page}.tsx` (C) | S2-1/S2-3 | Scanner page w/ `scannedPages/250` meter; phone-to-laptop side-by-side Review Studio route. |
| `src/components/parent/{ManualDeckEditor,ImportWizard}.tsx` (C) | S1-7 | Core 4 CRUD + optional `fil`/glossary/hints + publish trigger; JSON/flat-CSV upload wizard w/ line errors. |
| `src/components/parent/{WorksheetScanner,ReviewStudio,DiagramCropper}.tsx` (C) | S2-1..3 | Rasterizer + presigned upload + SSE batch w/ 1p retry/resume; side-by-side `quoteBoundingBox` & flag resolver + `Ready for Kids` zero-flag lock; `react-image-crop` WebP (`<= 1024 px`) uploader. |

#### 5. Tests (`tests/` & `playwright.config.ts`)

| File (Op) | Story | Actionable Changes |
| :--- | :---: | :--- |
| `playwright.config.ts` (C) | S1-8 | Start app w/ `GIALAXY_USE_MOCKS=true`; Chromium at `390x844` & `1440x900`; traces + screenshots. |
| `tests/domain/{scoring,fsrs,star-cards,glossary,importers,pin-crypto}.test.ts` (C) | S1-2/3/7 | Unit tests (`>= 85%` branch coverage): Core 4 math, accuracy firewall, `ts-fsrs@^5` + 6-lapse leech, `::pair::` projection + undo, glossary longest-match, JSON/CSV line errors, `scrypt` PIN + lockout. |
| `tests/domain/tts-hash.test.ts` (C) | S2-5 | Unit tests for `sha256` TTS keys, voice allowlist rejections, and 50 MiB IndexedDB LRU eviction. |
| `tests/rules/security-rules.test.ts` (C) | S1-8/S2-6 | `@firebase/rules-unit-testing` Firestore + Storage suites: outsider/unverified denial, draft & cross-`learnerId` isolation, `!exists` append-only rules, server-only & `ingestion-staging`/`tts-cache` denial. |
| `tests/api/routes.test.ts` (C) | S1-8/S2-6 | Mocked `/api/*` tests: health, allowlist bootstrap/`403`, PIN `429`, publish lock, presign `25p`/`250p`, SSE keepalive + 1p retry, TTS `700k`/`850k` caps. |
| `tests/e2e/sprint1-study.spec.ts` (C) | S1-8 | Playwright CUJ 1/2/5: allowlist block, tablet switcher + PIN, manual/CSV publish, bilingual toggle/glossary isolation, Star Cards + offline Cosmic Quiz resume, WCAG checks, 3 proof screenshots. |
| `tests/e2e/sprint2-scanner-tts.spec.ts` (C) | S2-6 | Playwright CUJ 3/4: mock PDF + `.heic` rejection, SSE batch, flag-locked Review Studio + crop, Front-only audio, `addInitScript` Web Speech shim asserting offline Filipino notice, Coaching + Reattempt firewall, Coins/Avatar, 3 proof screenshots. |

### Verification Plan

* **Build, Lint, Types & Doc Budgets:** Run `node tools/check-doc-budgets.mjs`, `npm run lint`, `npm run typecheck`, and `npm run build` (0 errors; `docs/designs/*.md <= 64 KB`).
* **Unit & API Suite:** Run `npm test` (`vitest run --coverage`) verifying `>= 85%` branch coverage on `src/domain/` and `src/ports/` plus mocked `/api/*` tests at \$0 external spend.
* **Emulator Security Rules:** Run `npm run test:rules` (Auth + Firestore + Storage emulators) asserting fail-closed rules across `PARENT_ADMIN`, `LEARNER`, cross-learner, and outsider principals.
* **Playwright Real-App Click-Through QA & Screenshots:** Run `npm run test:e2e` (`GIALAXY_USE_MOCKS=true` + Web Speech `addInitScript` shim) verifying WCAG 2.2 AA targets (`>= 44 px` / `>= 56 px`), contrast (`>= 7:1` / `>= 4.5:1`), `prefers-reduced-motion`, and zero overflow at `320 px` and `1440 px` (200% zoom), capturing 1–3 proof screenshots per sprint *(updated screen, completed journey, guardrail/warning state)*.
* **Post-Deploy GCP & Firebase Console Checklist:** Confirm Firebase App Hosting in `asia-southeast1`, Artifact Registry 3-image pruning, `gcloud storage buckets update --lifecycle-file=gcs-lifecycle.json` + app-origin CORS, GCP billing alerts at **\$2 / \$4 / \$5**, Secret Manager access (`GEMINI_API_KEY`, `BOOTSTRAP_ADMIN_EMAILS`) for `firebase-app-hosting-compute`, and Firebase Auth Google authorized domains.

---
<!-- Provenance: Indicates initial structural drafting via EGM. -->
*Drafted with EGM*

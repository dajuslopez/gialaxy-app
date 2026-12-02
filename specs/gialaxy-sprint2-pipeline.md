# Gialaxy v1 — Sprint 2 Scanner, Neural2 TTS & Star Coins Contracts

* **Parent Design:** [`docs/designs/gialaxy-v1.md`](../docs/designs/gialaxy-v1.md)
* **Companion Contracts:** [`specs/gialaxy-v1-contracts.md`](./gialaxy-v1-contracts.md)
* **Status:** Proposed
* **Scope:** Sprint 2 (`S2-1`–`S2-6`) detailed operational, API, caching, and grounding contracts split out per `AGENTS.md` (`<= 24 KB` area spec ceiling).

## 1. Unified Client Rasterizer & Privacy Strip (`src/lib/pdf-rasterizer.ts`)

* **Inputs & Limits:** Accepts PDF (`<= 25` pages, `<= 25 MB`) and worksheet photos (`image/jpeg`, `image/png`, `image/webp`). `.heic`/`.heif` files trigger an immediate client rejection banner explaining how to export or capture as JPEG.
* **PDF.js Asset Hosting & Bundling:** Imports `pdfjs-dist@^4.10` dynamically on the client (`const pdfjs = await import('pdfjs-dist')`, `ssr: false`) using self-hosted `public/pdfjs/pdf.worker.min.mjs` and `public/pdfjs/cmaps/` copied via `scripts/copy-pdfjs-assets.mjs` (zero CDN requests). `next.config.ts` aliases `canvas: false` in webpack fallback so server builds never try to bundle native `node-canvas`.
* **Bounded `<canvas>` Pipeline (PDFs & Photos):** Both PDF pages and raw camera photos rasterize sequentially through one `<canvas>` path at `1.0` logical Device Pixel Ratio (DPR), max `1536 px` long edge, JPEG quality `0.82` (~200–350 KB/page), followed by `canvas.width = 0; canvas.height = 0` memory release to stay inside iPadOS Safari canvas limits. Re-encoding through `<canvas>` auto-applies EXIF orientation and strips all camera EXIF/GPS metadata before upload.
* **Digital PDF Text Extraction & Size Cap:** For digital PDFs, `pdfjs-dist` extracts per-page plain text (`extractedPageTexts[pageIndex]`), truncated to **`<= 8,000` UTF-8 bytes per page** and **`<= 200 KB` total per job** so `ingestionJobs/{jobId}` stays far beneath Firestore's 1 MiB single-document ceiling, and sends it in `POST /api/ingest/presign`.

## 2. 7-Day Staging, Same-Origin Proxy & Day-8 Expired UX

* **Signed Upload (`POST /api/ingest/presign`):** `PARENT_ADMIN` only. Validates `1 <= pageCount <= 25`, checks `systemQuotas/{yyyy-mm}.scannedPages + pageCount <= 250` (`America/Los_Angeles` month key), validates `extractedPageTexts` byte limits, creates a `DRAFT_REVIEW` `decks/{deckId}` if omitted, creates `ingestionJobs/{jobId}` (`expiresAt = now + 7 days`), and returns 10-minute Google Cloud Storage (GCS) V4 signed `PUT` URLs targeting `ingestion-staging/{jobId}/page-{pageIndex}.jpg`.
  * **Signed Headers:** Every PUT URL signs `Content-Type: image/jpeg` and `x-goog-content-length-range: 0,2097152` (2 MB/page ceiling).
  * **IAM Prerequisite:** Generating V4 signed URLs via `firebase-app-hosting-compute` Application Default Credentials (ADC) requires granting `roles/iam.serviceAccountTokenCreator` (`iam.serviceAccounts.signBlob`) to the compute service account and enabling the IAM Credentials API.
  * **Lifecycle Delete:** `gcs-lifecycle.json` enforces automatic GCS Object Deletion on prefix `ingestion-staging/` at `age: 7` days.
* **Same-Origin Review Proxy (`GET /api/ingest/[jobId]/pages/[pageIndex]`):** Direct client Storage access to `ingestion-staging/**` is denied in `storage.rules`. Laptop `ReviewStudio` and `DiagramCropper` load staging pages through this `PARENT_ADMIN`-authenticated same-origin route (streaming JPEG bytes via Firebase Admin SDK with `Cache-Control: private, max-age=3600`), preventing `<canvas>` cross-origin `SecurityError` tainting.
* **Day-8+ Expired Staging UX:** If `now > expiresAt` or GCS returns `404`, the route returns `404 { code: 'STAGING_EXPIRED' }`. Review Studio displays *"Original page preview expired after 7 days"* in the left pane while keeping extracted questions editable, allowing manual review-flag resolution, and offering a **local file selector inside `DiagramCropper`** so the parent can select a local replacement photo, crop it to WebP on `<canvas>`, and upload directly to `decks/{deckId}/media/{sha256}.webp` without needing a new staging upload route.

## 3. Resumable Foreground JSON Extraction & `quoteText` Grounding (`POST /api/ingest/batch`)

* **Request / Response Contract:** `PARENT_ADMIN` only. Accepts `{ jobId, deckId, pageIndices: number[] }` (`1` or `2` pages) and returns `application/json` `{ completedPages, createdQuestionIds, remainingMonthlyPages }`.
* **Client Retry & Resume:** Client drives 2-page sequential calls with a `45s` `AbortController` timeout. On timeout or Zod validation failure, the client automatically retries the failed slice at **1 page per request**. If a phone locks mid-scan, reopening the job resumes from the first page missing from `completedBatches[]`.
* **Server Idempotency, Image Passing & Abort Propagation:**
  * Passes `req.signal` abort directly into `@google/genai`.
  * Downloads the batch's staged JPEGs from GCS via Firebase Admin SDK and supplies them to `@google/genai` as `inlineData: { mimeType: 'image/jpeg', data: base64 }` (Gemini Developer API cannot access private `gs://` URIs directly).
  * Claims monthly scan quota inside a server Firestore transaction checking `ingestionJobs/{jobId}.billedPages[]`: any `pageIndex` already present in `billedPages[]` is never double-billed against the `250 pages/month` cap on retry.
  * Writes draft items under deterministic document IDs `decks/{deckId}/draftQuestions/p{pageIndex}_q{seq}` (atomically deleting prior `p{pageIndex}_*` items for that `pageIndex` on retry) so retried pages never create duplicate draft questions.
* **Flat Gemini Extraction DTO & Per-Page Continuity:** Calls paid-tier `gemini-2.5-flash` (no model training, `thinkingBudget: 1024`, `maxOutputTokens: 4096`) with a flat JSON `responseSchema`:
  * Output root: `{ items: FlatExtractedItem[], glossary: Array<{ term, aliases, defEn?, defFil? }>, nextContinuity: { activeHeadingPath?, danglingQuestionStem?, activeTableHeaders? } }`.
  * Each `FlatExtractedItem` holds flat optional fields: `pageIndex`, `kind` (`SINGLE_CHOICE | MULTI_SELECT | FILL_IN_BLANK | PAIR_MATCH | REORDER_SEQUENCE | UNSUPPORTED`), `promptEn?`, `promptFil?`, `explanationEn?`, `explanationFil?`, `subtleHintEn?`, `subtleHintFil?`, `options?: Array<{ textEn?, textFil?, isCorrect, distractorEn?, distractorFil? }>`, `blanks?: Array<{ id, answersEn?, answersFil? }>`, `pairs?: Array<{ leftEn?, leftFil?, rightEn?, rightFil? }>`, `reorderDirectionEn?`, `reorderDirectionFil?`, `reorderItems?: Array<{ textEn?, textFil? }>`, `unsupportedReason?`, `quoteText?`, `boundingBox?: [number, number, number, number]`.
  * `src/lib/ai-ingestion.ts` deterministically validates and maps each `FlatExtractedItem` into `QuestionDoc` (or `UNSUPPORTED_TYPE_FALLBACK` when `kind === 'UNSUPPORTED'` or shape validation fails).
  * Reads continuity snapshot strictly from `ingestionJobs/{jobId}.pageContinuity[String(minPageIndex - 1)]` and writes `pageContinuity[String(maxPageIndex)] = nextContinuity`, guaranteeing deterministic idempotent 1-page retries.
* **Dual Grounding & Bounding Boxes:**
  * Normalizes Gemini `[ymin, xmin, ymax, xmax]` (`0..1000`) coordinates to `[x0, y0, x1, y1]` (`0..1`).
  * *Digital PDFs:* Tokenizes `sourceCitation.quoteText` (Unicode lowercase alphanumeric tokens, length `>= 2`) and checks token containment against `extractedPageTexts[pageIndex]`; ratio `matchedTokens / quoteTokens < 0.80` adds `LOW_TEXT_OVERLAP`.
  * *Scanned PDFs / Photos (empty page text):* Attaches `quoteBoundingBox` highlights and adds `VISUAL_VERIFY_REQUIRED`.
* **Diagram Cropping & Publish Lock:** `DiagramCropper` crops on `<canvas>` via `react-image-crop` into WebP (`<= 1024 px`, `<= 5 MB`) and uploads to `decks/{deckId}/media/{sha256}.webp`. `POST /api/decks/[deckId]/publish` enforces `unresolvedReviewFlagsCount === 0` and zero `UNSUPPORTED_TYPE_FALLBACK` items in `draftQuestions/*` before atomically copying to `questions/*`, incrementing `deckVersion`, and setting `publishState = 'PUBLISHED'`.

## 4. Neural2 Text-to-Speech & Native `window.caches` Pipeline (`POST /api/tts`)

* **Isomorphic Voice Allowlist (`src/domain/tts.ts`):** Exports `TTS_VOICE_ALLOWLIST` (`fil-PH-Neural2-A`, `fil-PH-Neural2-D`, `en-US-Neural2-F`, `en-US-Neural2-J`) and `validateVoiceForLocale(locale, voiceId)` so browser and server share validation without importing server-only SDKs into client bundles. Server rejects unlisted voices or locale/voice mismatches (e.g., `locale: 'fil'` with `en-US-Neural2-F`) with `400 VOICE_LOCALE_MISMATCH`.
* **Canonical Server Lookup (Zero Arbitrary Synthesis):** Accepts `{ deckId, questionId, field: 'prompt' | 'explanation' | 'pairLeft', pairId?, locale: 'en' | 'fil', voiceId }`. Server loads the `PUBLISHED` deck and `questions/{questionId}` snapshot from Firestore (`404` if unpublished or missing), strips `{{blankId}}` placeholders into spoken pauses, computes `charCount = canonicalText.length`, and enforces `Buffer.byteLength(canonicalText, 'utf8') <= 4500` (under Neural2's 5,000-byte limit).
* **Server-Only Content-Addressed Caching & Singleflight (`src/lib/tts-server.ts`):** Computes `sha256("v1|" + voiceId + "|" + canonicalText)` server-side only and checks `tts-cache/{sha256}.mp3`. On cache miss, reserves `systemQuotas/{yyyy-mm}.ttsCharacters + charCount <= 850000` (`429 { code: 'QUOTA_EXCEEDED' }` above cap), synthesizes `1.0x` MP3 via ADC, saves to GCS with precondition `ifGenerationMatch: 0` (catching `412` concurrent write race and returning the MP3), and returns `audio/mpeg`. `gcs-lifecycle.json` prunes `tts-cache/` objects older than **90 days**.
* **Browser `window.caches` (`gialaxy-media-v1`), Lookahead & Offline Pack (`src/lib/media-cache.ts`, Sprint 2 `S2-5`):**
  * Keys cached TTS audio by the published request tuple the client already holds—`/media-cache/tts/${deckId}/${deckVersion}/${questionId}/${field}/${pairId ?? 'none'}/${locale}/${voiceId}.mp3`—eliminating browser SHA-256 hashing while automatically busting cache on `deckVersion++`. Cropped diagrams cache under `/media-cache/media/${deckId}/${sha256}.webp`. Playback speed (`0.75x–1.25x`) uses `HTMLAudioElement.playbackRate`.
  * While online (and `navigator.connection?.saveData !== true`), Star Cards prefetches the next 2 upcoming visible-side prompts in the active locale with in-flight deduplication and `AbortController` cancellation.
  * Clicking **"Save Deck Offline"** on a published deck downloads its WebP diagrams and front-prompt audio in the active locale into `window.caches` (and warms `/study/${deckId}/star-cards` and `/study/${deckId}/quiz` navigation shells through `public/sw.js`).
  * When offline or receiving `429 QUOTA_EXCEEDED`, `en-US` degrades to browser Web Speech if available; for `fil`, if no local `fil`/`tl` voice exists in `speechSynthesis.getVoices()`, UI displays *"Filipino voice unavailable offline"* and blocks English-voice fallback.

## 5. Star Coins Ledger & Server-Validated Accent Unlocks (`S2-6`)

* **Aggregated Per-Session Entry (`learners/{learnerId}/coinLedger/{attemptId}`):** Written once after `commitAcademicAttempt()` finishes (separate from the Academic Core `writeBatch`; `firestore.rules` enforces `10 <= delta <= 2500`). Payload stores `delta` and `breakdown`:
  * `+10` per Attempt-#1 right item (`r_i === 1`) in Cosmic Quiz (not awarded for Reattempts or Star Cards).
  * `+50` per completed Star Cards (`Memory Check`) or Cosmic Quiz session.
  * `+150` Star Cards -> Cosmic Quiz bridge bonus when the learner completes a Cosmic Quiz on a deck whose Star Cards `Memory Check` they completed within the prior 24 hours.
* **Standalone Daily Streak (`learners/{learnerId}/coinLedger/{yyyyMmDd}_DAILY_STREAK`):** Submitted as an independent best-effort `create` (`delta: 50`, enforced in `firestore.rules`) using the date formatted in **`Asia/Manila`**. `already-exists` or `permission-denied` on subsequent same-day sessions is caught and ignored without affecting academic persistence.
* **Derived Balance & Server Unlock (`POST /api/learners/[learnerId]/unlock-accent`):** `CoinBadge` computes current balance via Firestore `getAggregateFromServer(query, { total: sum('delta') })` (falling back to summing cached session docs offline). Unlocking one of the 3 starter avatar accents (`100` / `200` / `300` coins, catalog in [`specs/gialaxy-v1-contracts.md`](./gialaxy-v1-contracts.md#1-core-domain-zod-schemas--catalogs-srcdomainschemasts)) runs a server transaction verifying balance and writing `coinLedger/UNLOCK_{accentId}` + `learners/{learnerId}.unlockedAccentIds[]`.

## 6. Sprint 2 Target Files Allowlist (Exact Repository-Relative Paths)

All Sprint 1 files modified by Sprint 2 (`package.json`, `next.config.ts`, `apphosting.yaml`, `firestore.rules`, `src/domain/schemas.ts`, `src/domain/scoring.ts`, `src/lib/offline-store.ts`, `src/app/api/decks/[deckId]/publish/route.ts`, `src/app/page.tsx`, `src/app/parent/page.tsx`, `src/app/parent/progress/page.tsx`, `src/components/study/StarCardsRunner.tsx`, `src/components/quiz/CosmicQuizRunner.tsx`, `tests/domain/schemas.test.ts`, `tests/domain/scoring.test.ts`, `tests/rules/security-rules.test.ts`, `tests/api/routes.test.ts`) are listed in [`docs/designs/gialaxy-v1.md`](../docs/designs/gialaxy-v1.md#target-files-to-createmodify-exact-repository-relative-allowlist). New Sprint 2 files:

| Exact File Path | Op | Story | Actionable Changes |
| :--- | :---: | :---: | :--- |
| `scripts/copy-pdfjs-assets.mjs` | C | S2-1 | Copy `pdf.worker.min.mjs` and `cmaps/` from `node_modules/pdfjs-dist/` into generated `public/pdfjs/`. |
| `gcs-lifecycle.json` | C | S2-1 | GCS Lifecycle Delete rules: `ingestion-staging/` at 7 days, `tts-cache/` at 90 days. |
| `gcs-cors.json` | C | S2-1 | GCS CORS `PUT` config for app hosting origin and `http://localhost:3000`. |
| `src/domain/tts.ts` | C | S2-5 | Isomorphic `TTS_VOICE_ALLOWLIST` and `validateVoiceForLocale(locale, voiceId)`. |
| `src/lib/pdf-rasterizer.ts` | C | S2-1 | Dynamic `import('pdfjs-dist')` (`/pdfjs/*`), `<= 25` pages / `25 MB`, `.heic` rejection, unified PDF + photo `<canvas>` downscale + EXIF/GPS strip, bounded digital text extraction (`<= 8,000` B/page, `<= 200 KB` total). |
| `src/lib/ai-ingestion.ts` | C | S2-2 | Server helper switching `GeminiIngestionAdapter` (GCS -> `inlineData` base64, flat DTO, `quoteText` `< 0.80` overlap, `AbortSignal`) vs. `MockAiIngestionAdapter` (`GIALAXY_USE_MOCKS=true`). |
| `src/lib/tts-server.ts` | C | S2-5 | Server-only `computeTtsCacheKey` (`sha256`), switching `GoogleCloudTtsAdapter` (ADC, `<= 4,500` B, `ifGenerationMatch: 0`) vs. `MockTtsAdapter` (silent MP3). |
| `src/lib/media-cache.ts` | C | S2-5 | Browser `window.caches` (`gialaxy-media-v1`) keyed by request tuple, `Neural2AudioPlayer` (`playbackRate` `0.75x–1.25x`), 2-card online lookahead paused on `saveData`, **"Save Deck Offline"** pack, and blocking English-voice fallback for Filipino offline. |
| `src/app/api/ingest/presign/route.ts` | C | S2-1 | `PARENT_ADMIN` `POST`: create draft deck if omitted, check `<= 25` pages / `250`-page cap & text byte caps, store `ingestionJobs/{jobId}`, return 10-min V4 signed PUT URLs. |
| `src/app/api/ingest/[jobId]/pages/[pageIndex]/route.ts` | C | S2-1 | `PARENT_ADMIN` `GET` (`await params`): same-origin JPEG stream (`404 STAGING_EXPIRED` after Day 7). |
| `src/app/api/ingest/batch/route.ts` | C | S2-2 | `PARENT_ADMIN` `POST`: plain JSON 1–2 page extraction, `AbortSignal`, transactional `billedPages[]`, deterministic `p{pageIndex}_q{seq}` draft writes, `pageContinuity`. |
| `src/app/api/tts/route.ts` | C | S2-5 | Family `POST`: `validateVoiceForLocale` (`400 VOICE_LOCALE_MISMATCH`), canonical `PUBLISHED` text lookup (`<= 4,500` B), flat `850k` cap (`429`), serve/cache `tts-cache/{sha256}.mp3` (`ifGenerationMatch: 0`). |
| `src/app/api/learners/[learnerId]/unlock-accent/route.ts` | C | S2-6 | Own `LEARNER` or `PARENT_ADMIN` `POST` (`await params`): transactional `sum('delta') >= cost` check, write `UNLOCK_{accentId}`, append `unlockedAccentIds[]`. |
| `src/app/parent/scan/page.tsx` | C | S2-1 | `'use client'` scanner route displaying `scannedPages / 250` meter and `WorksheetScanner`. |
| `src/app/parent/review/[deckId]/page.tsx` | C | S2-3 | `'use client'` phone-to-laptop side-by-side Review Studio route with Day-8 expired preview fallback. |
| `src/components/parent/WorksheetScanner.tsx` | C | S2-1/S2-2 | Unified PDF/photo rasterizer + signed PUT upload + resumable JSON 1–2 page batch runner (45s timeout -> 1-page retry). |
| `src/components/parent/ReviewStudio.tsx` | C | S2-3 | Side-by-side same-origin page preview, `quoteBoundingBox` highlights, Day-8 expired placeholder, flag resolver, and zero-flag publish lock. |
| `src/components/parent/DiagramCropper.tsx` | C | S2-3 | `react-image-crop` `<canvas>` WebP (`<= 1024 px`) cropper supporting both staging previews and Day-8 local file pick -> direct upload to `decks/{deckId}/media/{sha256}.webp`. |
| `src/components/quiz/CoachingDrawer.tsx` | C | S2-4 | Non-spoiling `Why That's Tricky` drawer (distractor -> `subtleHint` -> generic cue) + single Reattempt lock. |
| `src/components/profile/AvatarPicker.tsx` | C | S2-6 | 6 SVG starter presets + 3 cosmetic accents unlocked via server `/unlock-accent`. |
| `src/components/profile/CoinBadge.tsx` | C | S2-6 | Derived `sum('delta')` Star Coins balance badge (with offline cache fallback), separated from Academic Accuracy. |
| `tests/domain/tts.test.ts` | C | S2-5 | `TTS_VOICE_ALLOWLIST` and `validateVoiceForLocale` rejection cases. |
| `tests/lib/media-cache.test.ts` | C | S2-5 | `window.caches` tuple keying, `deckVersion` invalidation, `saveData` prefetch pause, and Filipino offline fallback notice. |
| `tests/lib/ai-ingestion.test.ts` | C | S2-2 | `quoteText` `< 0.80` digital overlap flagging, flat DTO fallback to `UNSUPPORTED_TYPE_FALLBACK`, and `pageContinuity` snapshot indexing. |
| `tests/e2e/sprint2-scanner-tts.spec.ts` | C | S2-6 | Playwright Critical User Journeys 3, 4 under Firebase Emulators: mock PDF/photo + `.heic` rejection, JSON batch + 1-page retry fallback, flag-locked Review Studio + Day-8 `STAGING_EXPIRED` local crop, **"Save Deck Offline"** + visible-side audio + `addInitScript` Web Speech shim asserting offline Filipino notice, Coaching + single-reattempt lock, Coins/Avatar server unlock, 3 proof screenshots. |

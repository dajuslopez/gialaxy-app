# Pure Domain Layer (`src/domain/`)

## Folder Contract & Invariants

1. **Zero Side Effects / Zero Framework Imports:** Modules in `src/domain/` MUST remain pure TypeScript with zero React, Next.js, Firebase SDK, or browser DOM dependencies so grading, spaced repetition, glossary tokenization, i18n, and schema validation run identically in browser, server, and unit tests.
2. **Coverage Floor:** Vitest enforces **`>= 85%` branch coverage** across `src/domain/**/*.ts`.
3. **Academic Accuracy Isolation:** `scoring.ts` computes Academic Accuracy solely from Attempt #1 (`r_i * w_i`) and isolates it from Cosmic Quiz Game Points and Sprint 2 Star Coins.
4. **Spaced Repetition Contract:** `fsrs.ts` pins `ts-fsrs@^5.2` (`fsrs-5-v1`, 0.9 retention, 365-day max interval, short-term disabled), maps snake_case fields bijectively (preserving `learningSteps`), and flags `isLeech = lapses >= 6`.
5. **Security & Parsing:** `glossary.ts` tokenizes prompts/explanations without HTML injection and skips `{{blankId}}` placeholders; `importers.ts` enforces strict Zod Core 4 validation and RFC 4180 flat-CSV caps (`<= 200` rows).

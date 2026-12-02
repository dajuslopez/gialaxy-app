# Test Suites (`tests/`)

## Folder Contract & Suites

| Directory | Runner / Environment | Purpose |
| :--- | :--- | :--- |
| `tests/domain/` | Vitest (`jsdom`) via `npm test` | Pure domain unit tests enforcing `>= 85%` branch coverage on `src/domain/**`. |
| `tests/lib/` | Vitest (`jsdom`) via `npm test` | Client/isomorphic helper tests (PIN WebCrypto, cooldown, offline store). |
| `tests/components/` | Vitest + Testing Library (`jsdom`) via `npm test` | Core 4 card interaction parity (tap, keyboard, glossary tap isolation). |
| `tests/api/` | Vitest (`node` via `environmentMatchGlobs`) via `npm test` | Mocked server route tests verifying auth guards, status codes, chunking, and rate limits. |
| `tests/rules/` | Vitest (`node` via `vitest.rules.config.ts`) via `npm run test:rules` | Real Firebase Auth, Firestore & Storage Emulator security rules tests (`demo-gialaxy`). |
| `tests/e2e/` | Playwright (`playwright.config.ts`) via `npm run test:e2e` | Real-browser click-through CUJ tests under Firebase Emulators + WCAG viewport/zoom checks + 1–3 proof screenshots. |

# Server API Route Handlers (`src/app/api/`)

## Folder Contract & Invariants

1. **Mandatory Auth Guard:** Every route except `GET /api/health` MUST invoke `verifyRequestAuth(req, requiredRole?)`, requiring `Authorization: Bearer <idToken>`, `verifyIdToken(token, true)` (`checkRevoked: true`), `email_verified === true`, and live enabled `familyAllowlist/{email.lower()}` verification.
2. **Next.js 15.5 Async `context.params`:** Dynamic handlers (`[deckId]`, `[learnerId]`, `[jobId]/[pageIndex]`) MUST `await context.params`.
3. **Zero PII Logging:** All handlers emit structured logs exclusively through `src/lib/logger.ts`.
4. **Strict Payload Validation & Guardrails:**
   - `/api/auth/session` bootstraps an empty allowlist + 2 published starter decks, binds `learners.linkedUid` (`409` on duplicate `linkedEmail`), and revokes + deletes unallowlisted users (`403`).
   - `/api/admin/allowlist` prevents disabling/demoting the last enabled `PARENT_ADMIN` (`409 LAST_ADMIN`) and revokes refresh tokens immediately on disable/demote.
   - `/api/parent-pin/set` enforces `currentPin` or fresh Google re-auth (`auth_time < 300s`) once a PIN exists.
   - `/api/decks/[deckId]/publish` enforces `1..200` Zod-valid draft items, `0` unresolved review flags, and `0` `UNSUPPORTED_TYPE_FALLBACK` items before atomically replacing `questions/*` and bumping `deckVersion`.
5. **Rate Limiting:** Sensitive mutations apply per-UID in-memory rate limits returning `429`.

# Infrastructure & Client Persistence Layer (`src/lib/`)

## Folder Contract & Invariants

1. **Zero Static Keys (ADC Only):** `firebase-admin.ts` initializes lazily using Application Default Credentials (ADC) or local Firebase Emulator env vars (`FIREBASE_AUTH_EMULATOR_HOST`, `FIRESTORE_EMULATOR_HOST`, `FIREBASE_STORAGE_EMULATOR_HOST`). Never load static service-account JSON key files.
2. **Allowlist-Filtered Logging:** `logger.ts` emits only non-PII structured JSON keys (`severity`, `route`, `status`, `durationMs`, `code`, `trace`). Never log emails, tokens, PINs, or question text.
3. **Offline Persistence & Segmented Failure Domains:**
   - `firebase-client.ts` uses `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` and degrades gracefully to `memoryLocalCache()` with `persistenceDegraded: true`.
   - `offline-store.ts` keys checkpoints by `learnerId` (resetting on `deckVersion` mismatch), strips `undefined` keys before Firestore writes, chunks `srsCards` updates (`<= 400` ops per chunk) before the final `attempts/{attemptId}` batch, queues writes immediately to IndexedDB when offline without blocking the UI on server ACK, and isolates Academic Core writes from gamification writes.
4. **PIN Cryptography:** `pin-crypto.ts` uses isomorphic WebCrypto `PBKDF2-SHA256` (`100,000` iterations, 16-byte salt) with constant-time comparison and a 5-failure 15-minute cooldown helper.
5. **Server Auth Guard:** `auth-guard.ts` verifies `Authorization: Bearer <idToken>` with `checkRevoked: true`, `email_verified === true`, live lowercased `familyAllowlist` check, and per-UID in-memory rate limits.

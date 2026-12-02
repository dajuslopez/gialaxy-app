# Next.js App Router Pages (`src/app/`)

## Folder Contract & Invariants

1. **`'use client'` Study & Parent Shells:** All interactive learner (`/`, `/study/**`) and parent (`/parent/**`) `page.tsx` routes are `'use client'` shells performing zero SSR Firestore reads so offline refreshes through `public/sw.js` never fail on missing cookies or unreachable server loaders.
2. **Next.js 15.5 Async `params`:** Every dynamic route (`[deckId]`, `[learnerId]`, etc.) treats `params` as a `Promise` (or uses `useParams()` in `'use client'` pages) and never accesses synchronous `params.id` in server handlers.
3. **Crawler Privacy & Accessibility:** Root layout emits `noindex, nofollow` metadata, includes a keyboard skip-to-content link, enforces zero horizontal overflow (`320px–1440px`, 200% text zoom), and registers `/sw.js`.
4. **Role & PIN Guards:** `LEARNER` users visiting `/parent/**` redirect to `/`. Shared-tablet Kid Mode gates `/parent/**` entry behind the offline WebCrypto Parent PIN modal.

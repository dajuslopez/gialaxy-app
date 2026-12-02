# Gialaxy

Private household bilingual English/Filipino (`en`/`fil`) study and quiz web application built on **"One Deck, Many Engines"** — one parent-authored deck powers **Star Cards** (active recall + `ts-fsrs@^5`) and untimed-by-default **Cosmic Quiz**.

## Local Development & Verification

1. Copy `.env.example` to `.env.local` and supply your Firebase web config (or leave emulator flags enabled for local testing).
2. Install dependencies on Node 22:
   ```bash
   npm install
   ```
3. Run quality checks:
   ```bash
   node tools/check-doc-budgets.mjs
   npm run lint
   npm run typecheck
   npm test
   npm run build
   npm run test:rules
   npm run test:e2e
   ```

## Governance & Architecture Contracts

- [Project Governance & Playbook](./AGENTS.md)
- [Approved Architecture Design (`docs/designs/gialaxy-v1.md`)](./docs/designs/gialaxy-v1.md)
- [Domain & API Contracts (`specs/gialaxy-v1-contracts.md`)](./specs/gialaxy-v1-contracts.md)
- [Sprint 2 Pipeline Spec (`specs/gialaxy-sprint2-pipeline.md`)](./specs/gialaxy-sprint2-pipeline.md)
- [Active Sprint Plan (`PLAN.md`)](./PLAN.md) & [Backlog (`BACKLOG.md`)](./BACKLOG.md)
- Folder contracts: [`src/domain/README.md`](./src/domain/README.md), [`src/lib/README.md`](./src/lib/README.md), [`src/app/README.md`](./src/app/README.md), [`src/app/api/README.md`](./src/app/api/README.md), [`src/components/README.md`](./src/components/README.md), [`tests/README.md`](./tests/README.md)

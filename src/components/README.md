# UI Components (`src/components/`)

## Folder Contract & Invariants

1. **WCAG 2.2 AA Baseline:**
   - Reading text contrast `>= 7:1` (`#0f172a` / `#334155` on light surfaces), UI chrome `>= 4.5:1`.
   - Interactive controls `>= 44 px` (`touch-target-control`), learner answer cards/profile tiles `>= 56 px` (`touch-target-answer`).
   - Full keyboard parity (two-tap + `@dnd-kit` drag + Enter/Space on `PairMatchCard`; `@dnd-kit/sortable` + explicit `>= 44 px` Move Up / Move Down buttons on `ReorderCard`).
   - Respect `prefers-reduced-motion` and preserve zero horizontal overflow from `320 px` to `1440 px` and at `200%` zoom.
2. **Bilingual Learner UX & Glossary Isolation:**
   - Learner screens localize via `src/domain/i18n.ts`; parent menus stay English.
   - Missing translations show the exact once-per-card banner above the prompt.
   - `GlossaryText` renders ONLY inside prompts and explanations (never inside answer buttons) and pauses opt-in quiz timers when opened.
3. **Plain-English Kid Labels:** Use `First Look`, `Memory Check`, `Accuracy`, `Game Points`, and `Why That's Tricky` (never internal jargon).
4. **Academic vs. Gamified Separation:** Keep `Accuracy` visually and mathematically distinct from `Game Points` (and untimed by default).

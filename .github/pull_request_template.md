## Business Intent & User Impact
<!-- Plain-English summary of what user problem this change solves and why it matters. -->

## Acceptance Criteria Verification
- [ ] All story/bundle Acceptance Criteria verified by `product-owner`
- [ ] Document size budgets pass (`node tools/check-doc-budgets.mjs` / `check-all.mjs` -> `0 FAIL`)
- [ ] Folder `README.md` contracts updated (if interfaces or invariants changed)

## Visual & UX Verification
- [ ] Automated real-app click-through QA completed with 1–3 proof screenshots embedded in chat
- [ ] Risk Lane: <!-- Lane A: Routine | Lane B: Guided UAT -->
- [ ] Owner Guided UAT passed (mandatory for Lane B / `[High-Risk]` and all `/scrum-egm` bundles)

## Safety & Governance Checks
- [ ] No secrets, credentials, or API keys committed
- [ ] Automated CI lint, type-check, and unit tests pass
- [ ] Directory contracts and safety invariants respected

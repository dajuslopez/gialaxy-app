import fs from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

const PROOF_DIR = path.join(process.cwd(), 'test-results', 'proof-screenshots');

async function signInEmulatorUser(page: Page, email: string) {
  await expect(page.getByTestId('e2e-auth-form')).toBeVisible();
  await page.getByTestId('e2e-email-input').fill(email);
  await page.getByTestId('e2e-signin-button').click();
}

async function assertZeroHorizontalOverflow(page: Page, contextLabel: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected in ${contextLabel}: scrollWidth=${metrics.scrollWidth} > clientWidth=${metrics.clientWidth}`,
  ).toBeLessThanOrEqual(metrics.clientWidth + 1);
}

test.describe('Sprint 1 Core Bilingual Study Loop (CUJs 1, 2, 5 + WCAG)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(PROOF_DIR, { recursive: true });
  });

  test('executes private allowlist guardrail, parent setup/publish, bilingual study, offline mid-quiz refresh, offline PIN & progress', async ({
    page,
    context,
  }, testInfo) => {
    const isDesktop = testInfo.project.name === 'desktop-1440';

    // 1. CUJ 1 Guardrail: Uninvited account is blocked (403) and removed
    await page.goto('/');
    await signInEmulatorUser(page, 'uninvited@stranger.test');
    await expect(page.getByTestId('auth-error-banner')).toBeVisible();
    await expect(page.getByTestId('auth-error-banner')).toContainText('Access Restricted');

    // 2. CUJ 1 Parent Sign-in: Bootstrap allowlist + 2 bilingual starter decks
    await signInEmulatorUser(page, 'parent@family.test');
    await page.waitForURL('**/parent');
    await expect(page.getByTestId('parent-deck-starter-grade4-science')).toBeVisible();
    await expect(page.getByTestId('parent-deck-starter-ph-geography')).toBeVisible();

    // Add a family LEARNER email to allowlist
    await page.getByTestId('allowlist-email-input').fill('kid@family.test');
    await page.getByTestId('allowlist-role-select').selectOption('LEARNER');
    await page.getByTestId('allowlist-add-btn').click();
    await expect(page.getByTestId('allowlist-msg')).toContainText('saved');

    // Create child profile Maya (only if not yet created by earlier project run)
    const mayaExisting = await page.getByTestId('parent-learner-item-maya').count();
    if (mayaExisting === 0) {
      await page.getByTestId('child-name-input').fill('Maya');
      await page.getByTestId('create-child-btn').click();
      await expect(page.getByTestId('parent-learner-item-maya')).toBeVisible();
    }

    // Set Parent PIN (2468) if not set, or verify PIN guardrail first on first run
    const hasPinAlready = await page.getByText('Shared-Tablet Parent PIN (Active)').count();
    if (hasPinAlready === 0) {
      await page.getByTestId('switch-to-kid-mode-btn').click();
      await expect(page.getByTestId('need-pin-notice')).toBeVisible();
      await page.getByTestId('new-pin-input').fill('2468');
      await page.getByTestId('save-pin-btn').click();
      await expect(page.getByTestId('pin-status-msg')).toContainText('Parent PIN saved');
    }

    // Create & publish a partial-bilingual (English-only) deck via Manual Editor on desktop run
    if (isDesktop) {
      await page.getByTestId('new-deck-link').click();
      await page.waitForURL('**/parent/decks/new');
      await page.getByTestId('deck-title-en').fill('English-Only Space Check');
      await page.getByTestId('deck-subject').fill('Astronomy');
      await page.getByTestId('q-0-prompt-en').fill('Which force keeps planets in orbit around the Sun?');
      await page.getByTestId('q-0-opt-0-en').fill('Gravity');
      await page.getByTestId('q-0-opt-1-en').fill('Magnetism');
      await page.getByTestId('save-and-publish-btn').click();
      await page.waitForURL('**/parent');

      // Import & publish a Flat CSV deck via /parent/import
      await page.getByTestId('import-deck-link').click();
      await page.waitForURL('**/parent/import');
      await page.getByTestId('csv-title-en').fill('CSV Solar Quickcheck');
      await page.getByTestId('csv-subject').fill('Astronomy');
      await page.getByTestId('load-sample-csv-btn').click();
      await page.getByTestId('import-publish-btn').click();
      await page.waitForURL('**/parent');
    }

    // Switch to Kid Mode -> clears parentUnlocked and lands on /
    await page.getByTestId('switch-to-kid-mode-btn').click();
    await page.waitForURL('http://127.0.0.1:3000/');
    await expect(page.getByTestId('deck-card-starter-grade4-science')).toBeVisible();

    // 3. CUJ 2 Bilingual Toggle + Proof Screenshot #1 (Updated Learner Shelf Layout)
    await page.getByTestId('locale-fil').click();
    await expect(page.getByTestId('locale-fil')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByTestId('deck-card-starter-grade4-science')).toContainText(
      'Agham 4: Mga Halaman at Siklo ng Tubig',
    );
    if (isDesktop) {
      await page.screenshot({
        path: path.join(PROOF_DIR, 'proof-1-learner-shelf-bilingual.png'),
        fullPage: false,
        animations: 'disabled',
      });
    }

    // Check missing-translation fallback banner on partial-bilingual deck while in FIL mode
    if (isDesktop) {
      const partialDeckCard = page.locator('[data-testid^="deck-card-"]', {
        hasText: 'English-Only Space Check',
      });
      await expect(partialDeckCard).toBeVisible();
      await partialDeckCard.locator('a', { hasText: 'Cosmic Quiz' }).click();
      await page.waitForURL('**/study/**/quiz');
      await expect(page.getByTestId('missing-translation-banner')).toHaveText(
        'Ipinapakita sa Ingles — wala pang salin sa Filipino',
      );
      await page.goto('/');
    }

    // Switch back to EN for full Star Cards + Cosmic Quiz + Offline Refresh flow
    await page.getByTestId('locale-en').click();
    await expect(page.getByTestId('deck-card-starter-grade4-science')).toContainText(
      'Grade 4 Science: Plants & Water Cycle',
    );

    // 4. CUJ 2 Star Cards: First Look -> Swap -> Memory Check -> Needs Review + Undo -> Complete
    await page.getByTestId('launch-star-cards-starter-grade4-science').click();
    await page.waitForURL('**/study/starter-grade4-science/star-cards');
    await expect(page.getByTestId('star-card-surface')).toBeVisible();
    await page.getByTestId('star-card-flip-btn').click();
    await page.getByTestId('star-cards-swap').click();
    await page.getByTestId('mode-memory-check').click();
    // If 0 due cards (on second project run), click Practice All Cards
    if ((await page.getByTestId('practice-all-cards-btn').count()) > 0) {
      await page.getByTestId('practice-all-cards-btn').click();
    }
    await expect(page.getByTestId('grade-needs-review')).toBeVisible();
    await page.getByTestId('grade-needs-review').click();
    await page.getByTestId('star-card-undo').click();

    // Complete all Star Cards (8 projected cards for Grade 4 Science including 3 Pair Match cards)
    for (let step = 0; step < 12; step += 1) {
      if ((await page.getByTestId('grade-got-it').count()) === 0) break;
      await page.getByTestId('grade-got-it').click();
    }
    await expect(page.getByTestId('star-cards-complete')).toBeVisible();

    // 5. CUJ 2 Cosmic Quiz + Glossary Tap Isolation + OFFLINE MID-QUIZ BROWSER REFRESH
    await page.goto('/study/starter-grade4-science/quiz');
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 1 of 6');

    // Wait briefly so Service Worker activates and caches /study/starter-grade4-science/quiz & static chunks
    await page.evaluate(async () => {
      if ('serviceWorker' in navigator) {
        await navigator.serviceWorker.ready;
      }
    });
    // Reload once online so the active SW intercepts & caches the HTML document + chunks
    await page.reload({ waitUntil: 'load' });
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 1 of 6');

    // Tap glossary term inside prompt -> popover opens WITHOUT selecting any option
    await page.getByTestId('glossary-term-chlorophyll').click();
    await expect(page.getByTestId('glossary-popover')).toBeVisible();
    await expect(page.getByTestId('quiz-submit-btn')).toBeDisabled();
    await page.getByTestId('glossary-close').click();

    // Answer Q1 (Single Choice)
    await page.getByTestId('choice-option-a').click();
    await page.getByTestId('quiz-submit-btn').click();
    await expect(page.getByTestId('quiz-feedback-panel')).toBeVisible();
    await page.getByTestId('quiz-continue-btn').click();
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 2 of 6');

    // GO OFFLINE AND REFRESH MID-QUIZ!
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByTestId('offline-banner')).toBeVisible();
    // Exact checkpoint resumes on Question 2 of 6 offline!
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 2 of 6');

    // Answer Q2 (True/False Single Choice)
    await page.getByTestId('choice-option-true').click();
    await page.getByTestId('quiz-submit-btn').click();
    await page.getByTestId('quiz-continue-btn').click();

    // Answer Q3 (Multi-Select)
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 3 of 6');
    await page.getByTestId('multi-option-sun').click();
    await page.getByTestId('multi-option-water').click();
    await page.getByTestId('multi-option-co2').click();
    await page.getByTestId('quiz-submit-btn').click();
    await page.getByTestId('quiz-continue-btn').click();

    // Answer Q4 (Fill-in-Blank)
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 4 of 6');
    await page.getByTestId('blank-input-b1').fill('evaporation');
    await page.getByTestId('quiz-submit-btn').click();
    await page.getByTestId('quiz-continue-btn').click();

    // Answer Q5 (Two-tap Pair Match)
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 5 of 6');
    await page.getByTestId('pair-left-roots').click();
    await page.getByTestId('pair-right-roots').click();
    await page.getByTestId('pair-left-stem').click();
    await page.getByTestId('pair-right-stem').click();
    await page.getByTestId('pair-left-leaves').click();
    await page.getByTestId('pair-right-leaves').click();
    await page.getByTestId('quiz-submit-btn').click();
    await page.getByTestId('quiz-continue-btn').click();

    // Answer Q6 (Reorder Sequence using explicit Move Up / Move Down buttons)
    await expect(page.getByTestId('quiz-progress-label')).toHaveText('Question 6 of 6');
    const upBtn = page.getByTestId('reorder-up-evap');
    if (await upBtn.isEnabled()) {
      await upBtn.click();
    } else {
      await page.getByTestId('reorder-down-evap').click();
    }
    await page.getByTestId('quiz-submit-btn').click();
    await page.getByTestId('quiz-continue-btn').click();

    // Completed Quiz Summary with separated Accuracy & Game Points!
    await expect(page.getByTestId('quiz-complete-summary')).toBeVisible();
    await expect(page.getByTestId('final-accuracy-value')).toBeVisible();
    await expect(page.getByTestId('final-points-value')).toBeVisible();

    if (isDesktop) {
      // Proof Screenshot #2 (Completed End-of-Journey State)
      await page.screenshot({
        path: path.join(PROOF_DIR, 'proof-2-quiz-completed.png'),
        fullPage: false,
      });
    }

    // 6. Offline Parent PIN Guardrail + Unlock (CUJ 5)
    await page.getByTestId('quiz-back-home-btn').click();
    await page.waitForURL('http://127.0.0.1:3000/');
    await page.getByTestId('open-parent-area-btn').click();
    await expect(page.getByTestId('parent-pin-modal')).toBeVisible();

    // Wrong PIN guardrail check
    await page.getByTestId('parent-pin-input').fill('9999');
    await page.getByTestId('parent-pin-submit').click();
    await expect(page.getByTestId('pin-error-text')).toContainText('Wrong PIN');

    if (isDesktop) {
      // Proof Screenshot #3 (Safety Guardrail — Offline Parent PIN Modal & Warning)
      await page.screenshot({
        path: path.join(PROOF_DIR, 'proof-3-parent-pin-guardrail.png'),
        fullPage: false,
      });
    }

    // Reconnect online so Firestore syncs attempts, then unlock Parent Hub with valid PIN
    await context.setOffline(false);
    await page.getByTestId('parent-pin-input').fill('2468');
    await page.getByTestId('parent-pin-submit').click();
    await page.waitForURL('**/parent');

    // Open Household Progress (CUJ 5)
    await page.getByTestId('nav-progress-link').click();
    await page.waitForURL('**/parent/progress');
    await expect(page.getByTestId('recent-sessions-section')).toBeVisible();
    await expect(page.getByTestId('stubborn-concepts-section')).toBeVisible();
    await expect(page.getByTestId('progress-session-count')).not.toHaveText('0');

    // 7. WCAG 2.2 AA Zero-Overflow Check at 320x568 & 200% Text Zoom
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/parent');
    await page.getByTestId('switch-to-kid-mode-btn').click();
    await page.waitForURL('http://127.0.0.1:3000/');
    await expect(page.getByTestId('deck-card-starter-grade4-science')).toBeVisible();
    await assertZeroHorizontalOverflow(page, 'Learner Shelf @ 320x568');

    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await assertZeroHorizontalOverflow(page, 'Learner Shelf @ 320x568 + 200% zoom');

    await page.goto('/study/starter-grade4-science/quiz');
    await expect(page.getByTestId('quiz-progress-label')).toBeVisible();
    await assertZeroHorizontalOverflow(page, 'Cosmic Quiz @ 320x568');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await assertZeroHorizontalOverflow(page, 'Cosmic Quiz @ 320x568 + 200% zoom');
  });
});

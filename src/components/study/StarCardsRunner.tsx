'use client';

import React, { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import Link from 'next/link';
import {
  filterActiveSrsCards,
  isCardDue,
  mergeNewerSrsCard,
  scheduleFirstPass,
} from '@/domain/fsrs';
import { resolveLocalizedText, UI_STRINGS } from '@/domain/i18n';
import type { AttemptDoc, DeckDoc, PublishedQuestionDoc, SrsCardDoc } from '@/domain/schemas';
import { computeAcademicAccuracy } from '@/domain/scoring';
import {
  createStarCardsSession,
  getActiveStarCard,
  projectQuestionsToStarCards,
  starCardsReducer,
  type StarCardsMode,
  type StarCardsSessionState,
} from '@/domain/star-cards';
import { useApp } from '@/components/providers/AppProviders';
import { GlossaryText } from '@/components/study/GlossaryText';
import { LocaleToggle } from '@/components/study/LocaleToggle';
import { getClientDb } from '@/lib/firebase-client';
import {
  clearStudyCheckpoint,
  commitAcademicAttempt,
  loadStudyCheckpoint,
  saveStudyCheckpoint,
} from '@/lib/offline-store';

interface StarCardsRunnerProps {
  deckId: string;
  deck: DeckDoc;
  questions: PublishedQuestionDoc[];
  existingSrsCards: SrsCardDoc[];
}

interface StarCardsCheckpoint {
  mode: StarCardsMode;
  swap: boolean;
  browseIndex: number;
  queue: string[];
  firstPassVerdicts: StarCardsSessionState['firstPassVerdicts'];
  completedCount: number;
  totalUniqueCards: number;
  startedAt: string;
}

export function StarCardsRunner({
  deckId,
  deck,
  questions,
  existingSrsCards,
}: StarCardsRunnerProps) {
  const { activeLearnerId, locale, isOnline, persistenceDegraded } = useApp();
  const strings = UI_STRINGS[locale];

  const cards = useMemo(
    () => projectQuestionsToStarCards(deckId, questions),
    [deckId, questions],
  );

  const srsByCardId = useMemo(() => {
    const activeIds = new Set(cards.map((c) => c.cardId));
    const filtered = filterActiveSrsCards(existingSrsCards, activeIds);
    const map = new Map<string, SrsCardDoc>();
    for (const s of filtered) {
      const merged = mergeNewerSrsCard(map.get(s.cardId), s);
      if (merged) map.set(s.cardId, merged);
    }
    return map;
  }, [cards, existingSrsCards]);

  const dueCardIds = useMemo(() => {
    const now = new Date();
    return cards.filter((c) => isCardDue(srsByCardId.get(c.cardId), now)).map((c) => c.cardId);
  }, [cards, srsByCardId]);

  const [startedAt] = useState(() => {
    if (activeLearnerId) {
      const saved = loadStudyCheckpoint<StarCardsCheckpoint>(
        activeLearnerId,
        deckId,
        'STAR_CARDS',
        deck.deckVersion,
      );
      if (saved?.startedAt) return saved.startedAt;
    }
    return new Date().toISOString();
  });

  const [state, dispatch] = useReducer(
    starCardsReducer,
    undefined,
    (): StarCardsSessionState => {
      const saved = activeLearnerId
        ? loadStudyCheckpoint<StarCardsCheckpoint>(
            activeLearnerId,
            deckId,
            'STAR_CARDS',
            deck.deckVersion,
          )
        : null;

      if (saved) {
        const base = createStarCardsSession(cards, {
          mode: saved.mode,
          memoryQueueIds: saved.queue,
          swap: saved.swap,
        });
        return {
          ...base,
          browseIndex: Math.min(saved.browseIndex, Math.max(0, base.browseOrder.length - 1)),
          firstPassVerdicts: saved.firstPassVerdicts,
          completedCount: saved.completedCount,
          totalUniqueCards: saved.totalUniqueCards,
        };
      }

      return createStarCardsSession(cards, {
        mode: 'FIRST_LOOK',
        memoryQueueIds: dueCardIds,
      });
    },
  );

  const [completedAttempt, setCompletedAttempt] = useState<AttemptDoc | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const committedRef = useRef(false);

  // Persist checkpoint on every state change while in progress
  useEffect(() => {
    if (!activeLearnerId || completedAttempt) return;
    if (state.mode === 'MEMORY_CHECK' && state.queue.length === 0) return;
    saveStudyCheckpoint<StarCardsCheckpoint>(activeLearnerId, deckId, 'STAR_CARDS', deck.deckVersion, {
      mode: state.mode,
      swap: state.swap,
      browseIndex: state.browseIndex,
      queue: state.queue,
      firstPassVerdicts: state.firstPassVerdicts,
      completedCount: state.completedCount,
      totalUniqueCards: state.totalUniqueCards,
      startedAt,
    });
  }, [activeLearnerId, deckId, deck.deckVersion, state, completedAttempt, startedAt]);

  // Keyboard shortcuts: Ctrl/Cmd+Z for Undo in Memory Check, Space for Flip
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && state.mode === 'MEMORY_CHECK') {
        e.preventDefault();
        dispatch({ type: 'UNDO' });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.mode]);

  // Commit isolated Academic Core batch when Memory Check queue empties
  const commitCompletedSession = useCallback(async () => {
    if (!activeLearnerId || committedRef.current) return;
    const verdictEntries = Object.entries(state.firstPassVerdicts);
    if (verdictEntries.length === 0) return;

    committedRef.current = true;
    setSaving(true);
    setSaveError(null);

    try {
      const now = new Date();
      const srsUpdates: SrsCardDoc[] = [];
      const itemResults: AttemptDoc['itemResults'] = [];

      for (const [cardId, record] of verdictEntries) {
        const card = state.cardsById[cardId];
        if (!card) continue;
        const existing = srsByCardId.get(cardId);
        const updated = scheduleFirstPass(
          existing,
          {
            cardId: card.cardId,
            deckId: card.deckId,
            questionId: card.questionId,
            ...(card.pairId ? { pairId: card.pairId } : {}),
          },
          record.verdict,
          now,
        );
        srsUpdates.push(updated);
        itemResults.push({
          questionId: card.questionId,
          ...(card.pairId ? { pairId: card.pairId } : {}),
          firstCredit: record.verdict === 'GOT_IT' ? 1 : 0,
          activeTimeMs: 0,
          verdict: record.verdict,
        });
      }

      const accuracy = computeAcademicAccuracy(
        itemResults.map((r) => ({ credit: r.firstCredit, weight: 1 })),
      );
      const attemptId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `sc-${Date.now()}`;

      const attempt: AttemptDoc = {
        attemptId,
        deckId,
        deckVersion: deck.deckVersion,
        mode: 'STAR_CARDS',
        startedAt,
        completedAt: now.toISOString(),
        firstAttemptAccuracyPercent: accuracy,
        postReattemptAccuracyPercent: accuracy,
        gamifiedScore: 0,
        itemResults,
      };

      const db = getClientDb();
      await commitAcademicAttempt({
        db,
        learnerId: activeLearnerId,
        attempt,
        srsUpdates,
        persistenceDegraded,
      });

      clearStudyCheckpoint(activeLearnerId, deckId, 'STAR_CARDS');
      setCompletedAttempt(attempt);
    } catch (err) {
      committedRef.current = false;
      setSaveError(err instanceof Error ? err.message : 'Could not save study session.');
    } finally {
      setSaving(false);
    }
  }, [
    activeLearnerId,
    state.firstPassVerdicts,
    state.cardsById,
    srsByCardId,
    deckId,
    deck.deckVersion,
    startedAt,
    persistenceDegraded,
  ]);

  useEffect(() => {
    if (
      state.mode === 'MEMORY_CHECK' &&
      state.queue.length === 0 &&
      Object.keys(state.firstPassVerdicts).length > 0 &&
      !completedAttempt
    ) {
      void commitCompletedSession();
    }
  }, [state.mode, state.queue.length, state.firstPassVerdicts, completedAttempt, commitCompletedSession]);

  const deckTitle = resolveLocalizedText(deck.title, locale, deck.primaryLocale).text;
  const activeCard = getActiveStarCard(state);

  const visibleSideContent = activeCard
    ? (!state.swap && !state.isFlipped) || (state.swap && state.isFlipped)
      ? activeCard.front
      : activeCard.back
    : undefined;

  const visibleResolved = resolveLocalizedText(visibleSideContent, locale, deck.primaryLocale);
  const explanationResolved = activeCard?.explanation
    ? resolveLocalizedText(activeCard.explanation, locale, deck.primaryLocale)
    : null;

  const showingBackConcept =
    (!state.swap && state.isFlipped) || (state.swap && !state.isFlipped);

  const handleStartMemoryCheck = (practiceAll = false) => {
    committedRef.current = false;
    setCompletedAttempt(null);
    const nextQueue = practiceAll ? cards.map((c) => c.cardId) : dueCardIds;
    dispatch({ type: 'SET_MODE', mode: 'MEMORY_CHECK', memoryQueue: nextQueue });
  };

  return (
    <div className="min-h-screen bg-canvas pb-14">
      <header className="border-b border-border-subtle bg-surface shadow-xs">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="touch-target-control inline-flex items-center rounded-xl border border-border-subtle bg-canvas px-3.5 py-2 text-sm font-bold text-ink hover:bg-slate-100"
          >
            ← {strings.backToShelf}
          </Link>
          <LocaleToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-5 px-4 pt-6 sm:px-6">
        {!isOnline && (
          <div
            role="status"
            data-testid="offline-banner"
            className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
          >
            📡 {strings.offlineBanner}
          </div>
        )}

        <div>
          <p className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
            ⭐ {strings.starCards}
          </p>
          <h1 className="mt-0.5 text-2xl font-extrabold text-brand-900">{deckTitle}</h1>
        </div>

        {/* Mode Switcher + Swap Control */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface p-3 shadow-xs">
          <div role="tablist" aria-label="Star Cards Mode" className="flex flex-wrap gap-2">
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === 'FIRST_LOOK'}
              data-testid="mode-first-look"
              onClick={() => {
                setCompletedAttempt(null);
                dispatch({ type: 'SET_MODE', mode: 'FIRST_LOOK' });
              }}
              className={`touch-target-control rounded-xl px-4 py-2 text-sm font-extrabold transition ${
                state.mode === 'FIRST_LOOK'
                  ? 'bg-brand-700 text-white'
                  : 'bg-canvas text-ink hover:bg-brand-50'
              }`}
            >
              {strings.firstLook}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === 'MEMORY_CHECK'}
              data-testid="mode-memory-check"
              onClick={() => handleStartMemoryCheck(false)}
              className={`touch-target-control rounded-xl px-4 py-2 text-sm font-extrabold transition ${
                state.mode === 'MEMORY_CHECK'
                  ? 'bg-brand-700 text-white'
                  : 'bg-canvas text-ink hover:bg-brand-50'
              }`}
            >
              {strings.memoryCheck} ({dueCardIds.length})
            </button>
          </div>

          <button
            type="button"
            data-testid="star-cards-swap"
            aria-pressed={state.swap}
            onClick={() => dispatch({ type: 'TOGGLE_SWAP' })}
            className={`touch-target-control rounded-xl border-2 px-3.5 py-2 text-sm font-bold ${
              state.swap
                ? 'border-cosmic-teal bg-teal-50 text-teal-950'
                : 'border-border-subtle bg-canvas text-ink hover:bg-slate-100'
            }`}
          >
            ⇄ {strings.swapSides}
          </button>
        </div>

        {/* Completed State */}
        {completedAttempt ? (
          <section
            data-testid="star-cards-complete"
            className="rounded-3xl border-2 border-emerald-400 bg-surface p-6 text-center shadow-md sm:p-8"
          >
            <p className="text-4xl" aria-hidden="true">
              🌟
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-brand-900">
              {strings.sessionComplete}
            </h2>
            <div className="mx-auto mt-5 max-w-xs rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-bold uppercase tracking-wide text-emerald-900">
                {strings.accuracy}
              </p>
              <p
                data-testid="star-cards-accuracy"
                className="mt-1 text-3xl font-extrabold text-emerald-950"
              >
                {completedAttempt.firstAttemptAccuracyPercent}%
              </p>
            </div>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={`/study/${deckId}/quiz`}
                className="touch-target-answer inline-flex items-center rounded-2xl bg-brand-700 px-6 py-3 text-base font-extrabold text-white hover:bg-brand-800"
              >
                🚀 {strings.cosmicQuiz}
              </Link>
              <Link
                href="/"
                className="touch-target-answer inline-flex items-center rounded-2xl border-2 border-border-subtle bg-surface px-6 py-3 text-base font-bold text-ink hover:bg-slate-50"
              >
                {strings.backToShelf}
              </Link>
            </div>
          </section>
        ) : state.mode === 'MEMORY_CHECK' &&
          state.queue.length === 0 &&
          Object.keys(state.firstPassVerdicts).length > 0 ? (
          <section
            role="status"
            data-testid="star-cards-saving"
            className="rounded-3xl border border-border-subtle bg-surface p-6 text-center shadow-sm sm:p-8"
          >
            <p className="text-lg font-bold text-brand-900">Saving your Star Cards session...</p>
          </section>
        ) : state.mode === 'MEMORY_CHECK' && state.queue.length === 0 ? (
          <section
            data-testid="star-cards-zero-due"
            className="rounded-3xl border border-border-subtle bg-surface p-6 text-center shadow-sm sm:p-8"
          >
            <h2 className="text-xl font-extrabold text-brand-900">{strings.allCaughtUp}</h2>
            <p className="mt-2 text-sm text-ink-muted">
              No due cards right now. Want an extra round anyway?
            </p>
            <button
              type="button"
              data-testid="practice-all-cards-btn"
              onClick={() => handleStartMemoryCheck(true)}
              className="touch-target-answer mt-5 rounded-2xl bg-brand-700 px-6 py-3 text-base font-extrabold text-white hover:bg-brand-800"
            >
              {strings.practiceAllCards} ({cards.length})
            </button>
          </section>
        ) : activeCard ? (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-ink-muted">
              <span>
                {state.mode === 'FIRST_LOOK'
                  ? `${state.browseIndex + 1} / ${state.browseOrder.length}`
                  : strings.cardsRemaining(state.queue.length)}
              </span>
              <span className="rounded-full bg-brand-100 px-3 py-0.5 text-xs font-extrabold text-brand-900">
                {showingBackConcept ? 'Answer Side' : 'Prompt Side'}
              </span>
            </div>

            {visibleResolved.fallbackBanner && (
              <div
                role="note"
                data-testid="missing-translation-banner"
                className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900"
              >
                {visibleResolved.fallbackBanner}
              </div>
            )}

            <div
              data-testid="star-card-surface"
              className="min-h-[240px] rounded-3xl border-2 border-border-subtle bg-surface p-6 shadow-md sm:p-8"
            >
              <div className="whitespace-pre-line text-xl font-extrabold leading-relaxed text-ink">
                <GlossaryText
                  text={visibleResolved.text}
                  deckGlossary={deck.glossary}
                  activeLocale={locale}
                  primaryLocale={deck.primaryLocale}
                />
              </div>

              {state.isFlipped && explanationResolved?.text && (
                <div className="mt-5 rounded-2xl border border-brand-100 bg-brand-50 p-4 text-sm text-ink">
                  <GlossaryText
                    text={explanationResolved.text}
                    deckGlossary={deck.glossary}
                    activeLocale={locale}
                    primaryLocale={deck.primaryLocale}
                  />
                </div>
              )}

              <div className="mt-6">
                <button
                  type="button"
                  data-testid="star-card-flip-btn"
                  onClick={() => dispatch({ type: 'FLIP' })}
                  className="touch-target-answer w-full rounded-2xl border-2 border-brand-700 bg-brand-50 px-5 py-3 text-base font-extrabold text-brand-900 hover:bg-brand-100"
                >
                  🔄 {state.isFlipped ? strings.showPrompt : strings.showAnswer}
                </button>
              </div>
            </div>

            {saveError && (
              <p role="alert" className="text-sm font-bold text-cosmic-rose">
                {saveError}
              </p>
            )}

            {state.mode === 'FIRST_LOOK' ? (
              <div className="flex gap-3">
                <button
                  type="button"
                  data-testid="first-look-prev"
                  disabled={state.browseIndex === 0}
                  onClick={() => dispatch({ type: 'BROWSE_PREV' })}
                  className="touch-target-answer flex-1 rounded-2xl border-2 border-border-subtle bg-surface px-4 py-3 text-base font-bold text-ink hover:bg-slate-50 disabled:opacity-40"
                >
                  ← Previous
                </button>
                <button
                  type="button"
                  data-testid="first-look-next"
                  disabled={state.browseIndex >= state.browseOrder.length - 1}
                  onClick={() => dispatch({ type: 'BROWSE_NEXT' })}
                  className="touch-target-answer flex-1 rounded-2xl bg-brand-700 px-4 py-3 text-base font-bold text-white hover:bg-brand-800 disabled:opacity-40"
                >
                  Next →
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    data-testid="grade-needs-review"
                    disabled={saving}
                    onClick={() => dispatch({ type: 'GRADE_CARD', verdict: 'NEEDS_REVIEW' })}
                    className="touch-target-answer rounded-2xl border-2 border-amber-500 bg-amber-50 px-5 py-3.5 text-base font-extrabold text-amber-950 hover:bg-amber-100"
                  >
                    🔁 {strings.needsReview}
                  </button>
                  <button
                    type="button"
                    data-testid="grade-got-it"
                    disabled={saving}
                    onClick={() => dispatch({ type: 'GRADE_CARD', verdict: 'GOT_IT' })}
                    className="touch-target-answer rounded-2xl bg-cosmic-emerald px-5 py-3.5 text-base font-extrabold text-white hover:opacity-95"
                  >
                    ✓ {strings.gotIt}
                  </button>
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    data-testid="star-card-undo"
                    disabled={state.history.length === 0}
                    onClick={() => dispatch({ type: 'UNDO' })}
                    className="touch-target-control rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-slate-50 disabled:opacity-40"
                  >
                    ↶ {strings.undo} (Ctrl+Z)
                  </button>
                </div>
              </div>
            )}
          </section>
        ) : null}
      </main>
    </div>
  );
}

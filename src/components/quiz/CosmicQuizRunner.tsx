'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { resolveLocalizedText, UI_STRINGS } from '@/domain/i18n';
import type { AttemptDoc, DeckDoc, PublishedQuestionDoc } from '@/domain/schemas';
import {
  computeAcademicAccuracy,
  computeCosmicPoints,
  gradeQuestion,
  type LearnerResponse,
  type QuizTimerMode,
} from '@/domain/scoring';
import { useApp } from '@/components/providers/AppProviders';
import { createInitialResponse, QuestionRenderer } from '@/components/quiz/QuestionRenderer';
import { GlossaryText } from '@/components/study/GlossaryText';
import { LocaleToggle } from '@/components/study/LocaleToggle';
import { getClientDb } from '@/lib/firebase-client';
import {
  clearStudyCheckpoint,
  commitAcademicAttempt,
  loadStudyCheckpoint,
  saveStudyCheckpoint,
} from '@/lib/offline-store';

interface CosmicQuizRunnerProps {
  deckId: string;
  deck: DeckDoc;
  questions: PublishedQuestionDoc[];
}

interface QuizItemRecorded {
  questionId: string;
  credit: number;
  weight: number;
  pointsEarned: number;
  activeTimeMs: number;
}

interface QuizCheckpoint {
  currentIndex: number;
  timerMode: QuizTimerMode;
  streak: number;
  totalPoints: number;
  recorded: QuizItemRecorded[];
  startedAt: string;
}

function isResponseReady(question: PublishedQuestionDoc, response: LearnerResponse): boolean {
  switch (question.type) {
    case 'SINGLE_CHOICE':
      return response.type === 'SINGLE_CHOICE' && Boolean(response.selectedOptionId);
    case 'MULTI_SELECT':
      return response.type === 'MULTI_SELECT' && response.selectedOptionIds.length > 0;
    case 'FILL_IN_BLANK':
      return (
        response.type === 'FILL_IN_BLANK' &&
        question.blanks.every((b) => Boolean(response.answersByBlankId[b.id]?.trim()))
      );
    case 'MATCH_DRAG_DROP':
      return (
        response.type === 'MATCH_DRAG_DROP' &&
        Object.keys(response.matchedRightByLeftPairId).length > 0
      );
    case 'REORDER_SEQUENCE':
      return response.type === 'REORDER_SEQUENCE' && response.orderedItemIds.length === question.items.length;
  }
}

export function CosmicQuizRunner({ deckId, deck, questions }: CosmicQuizRunnerProps) {
  const { activeLearnerId, locale, isOnline, persistenceDegraded } = useApp();
  const strings = UI_STRINGS[locale];

  const sortedQuestions = useMemo(
    () => [...questions].sort((a, b) => a.orderIndex - b.orderIndex),
    [questions],
  );

  const initialCheckpoint = useMemo(() => {
    if (!activeLearnerId) return null;
    return loadStudyCheckpoint<QuizCheckpoint>(
      activeLearnerId,
      deckId,
      'COSMIC_QUIZ',
      deck.deckVersion,
    );
  }, [activeLearnerId, deckId, deck.deckVersion]);

  const [startedAt] = useState(() => initialCheckpoint?.startedAt ?? new Date().toISOString());
  const [currentIndex, setCurrentIndex] = useState(() => {
    const idx = initialCheckpoint?.currentIndex ?? 0;
    return Math.min(idx, Math.max(0, sortedQuestions.length - 1));
  });
  const [timerMode, setTimerMode] = useState<QuizTimerMode>(
    () => initialCheckpoint?.timerMode ?? 'OFF',
  );
  const [streak, setStreak] = useState(() => initialCheckpoint?.streak ?? 0);
  const [totalPoints, setTotalPoints] = useState(() => initialCheckpoint?.totalPoints ?? 0);
  const [recorded, setRecorded] = useState<QuizItemRecorded[]>(
    () => initialCheckpoint?.recorded ?? [],
  );

  const currentQuestion = sortedQuestions[currentIndex] ?? null;

  const [response, setResponse] = useState<LearnerResponse>(() =>
    currentQuestion
      ? createInitialResponse(currentQuestion)
      : { type: 'SINGLE_CHOICE', selectedOptionId: null },
  );

  const [feedback, setFeedback] = useState<{
    credit: number;
    pointsEarned: number;
  } | null>(null);

  const [glossaryPaused, setGlossaryPaused] = useState(false);
  const [localePauseUntilMs, setLocalePauseUntilMs] = useState(0);
  const [activeMs, setActiveMs] = useState(0);
  const [completedAttempt, setCompletedAttempt] = useState<AttemptDoc | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const lastTickRef = useRef<number | null>(null);

  // Reset response & active item timer when moving to a new question
  useEffect(() => {
    if (!currentQuestion) return;
    setResponse(createInitialResponse(currentQuestion));
    setFeedback(null);
    setActiveMs(0);
    setGlossaryPaused(false);
    lastTickRef.current = Date.now();
  }, [currentQuestion]);

  // Active time clock — pauses during glossary popovers, locale toggles, feedback panel, or hidden tab
  const isClockPaused =
    timerMode === 'OFF' ||
    Boolean(feedback) ||
    Boolean(completedAttempt) ||
    glossaryPaused ||
    Date.now() < localePauseUntilMs;

  useEffect(() => {
    if (isClockPaused) {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = Date.now();
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'hidden') {
        lastTickRef.current = null;
        return;
      }
      const now = Date.now();
      if (now < localePauseUntilMs) {
        lastTickRef.current = now;
        return;
      }
      if (lastTickRef.current !== null) {
        setActiveMs((prev) => prev + (now - lastTickRef.current!));
      }
      lastTickRef.current = now;
    }, 250);
    return () => window.clearInterval(interval);
  }, [isClockPaused, localePauseUntilMs]);

  // Persist learnerId-scoped checkpoint on every progress change (skip while feedback panel is active
  // so handleSubmitCurrent's next-question checkpoint is never overwritten before Continue)
  useEffect(() => {
    if (!activeLearnerId || completedAttempt || feedback) return;
    saveStudyCheckpoint<QuizCheckpoint>(activeLearnerId, deckId, 'COSMIC_QUIZ', deck.deckVersion, {
      currentIndex,
      timerMode,
      streak,
      totalPoints,
      recorded,
      startedAt,
    });
  }, [
    activeLearnerId,
    deckId,
    deck.deckVersion,
    currentIndex,
    timerMode,
    streak,
    totalPoints,
    recorded,
    startedAt,
    completedAttempt,
    feedback,
  ]);

  const runningAccuracy = useMemo(
    () => computeAcademicAccuracy(recorded.map((r) => ({ credit: r.credit, weight: r.weight }))),
    [recorded],
  );

  const handleSubmitCurrent = () => {
    if (!currentQuestion || feedback) return;
    const credit = gradeQuestion(currentQuestion, response);
    const points = computeCosmicPoints({
      credit,
      timerMode,
      activeTimeSec: activeMs / 1000,
      timeLimitSec: currentQuestion.timeLimitSec,
      deckDefaultTimeLimitSec: deck.defaultTimeLimitSec,
      previousStreak: streak,
    });

    const nextEntry: QuizItemRecorded = {
      questionId: currentQuestion.id,
      credit,
      weight: currentQuestion.weight,
      pointsEarned: points.totalPoints,
      activeTimeMs: activeMs,
    };

    const nextRecorded = [...recorded, nextEntry];
    const nextTotalPoints = totalPoints + points.totalPoints;
    const nextIndex = currentIndex + 1;

    setRecorded(nextRecorded);
    setStreak(points.nextStreak);
    setTotalPoints(nextTotalPoints);
    setFeedback({ credit, pointsEarned: points.totalPoints });

    // Immediately checkpoint the NEXT unanswered question so refreshing mid-feedback resumes cleanly
    if (activeLearnerId && nextIndex < sortedQuestions.length) {
      saveStudyCheckpoint<QuizCheckpoint>(activeLearnerId, deckId, 'COSMIC_QUIZ', deck.deckVersion, {
        currentIndex: nextIndex,
        timerMode,
        streak: points.nextStreak,
        totalPoints: nextTotalPoints,
        recorded: nextRecorded,
        startedAt,
      });
    }
  };

  const handleContinue = async () => {
    if (!feedback) return;
    const nextIdx = currentIndex + 1;

    if (nextIdx < sortedQuestions.length) {
      setCurrentIndex(nextIdx);
      return;
    }

    // Finish quiz and commit isolated Academic Core AttemptDoc
    setSaving(true);
    setSaveError(null);

    try {
      const finalAccuracy = computeAcademicAccuracy(
        recorded.map((r) => ({ credit: r.credit, weight: r.weight })),
      );
      const attemptId =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `quiz-${Date.now()}`;

      const attempt: AttemptDoc = {
        attemptId,
        deckId,
        deckVersion: deck.deckVersion,
        mode: 'COSMIC_QUIZ',
        startedAt,
        completedAt: new Date().toISOString(),
        firstAttemptAccuracyPercent: finalAccuracy,
        postReattemptAccuracyPercent: finalAccuracy,
        gamifiedScore: totalPoints,
        itemResults: recorded.map((r) => ({
          questionId: r.questionId,
          firstCredit: r.credit,
          activeTimeMs: r.activeTimeMs,
        })),
      };

      if (activeLearnerId) {
        const db = getClientDb();
        await commitAcademicAttempt({
          db,
          learnerId: activeLearnerId,
          attempt,
          srsUpdates: [],
          persistenceDegraded,
        });
        clearStudyCheckpoint(activeLearnerId, deckId, 'COSMIC_QUIZ');
      }

      setCompletedAttempt(attempt);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Could not save quiz results.');
    } finally {
      setSaving(false);
    }
  };

  const deckTitle = resolveLocalizedText(deck.title, locale, deck.primaryLocale).text;
  const tEffSec = currentQuestion?.timeLimitSec ?? deck.defaultTimeLimitSec ?? 30;
  const elapsedSec = Math.floor(activeMs / 1000);
  const explanationResolved = currentQuestion?.explanation
    ? resolveLocalizedText(currentQuestion.explanation, locale, deck.primaryLocale)
    : null;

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
          <LocaleToggle
            onToggleInteraction={() => {
              // Pause opt-in timer briefly during language switch
              setLocalePauseUntilMs(Date.now() + 2000);
            }}
          />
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

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-brand-700">
              🚀 {strings.cosmicQuiz}
            </p>
            <h1 className="mt-0.5 text-2xl font-extrabold text-brand-900">{deckTitle}</h1>
          </div>

          {/* Separate Academic Accuracy vs. Game Points status pills */}
          <div className="flex flex-wrap gap-2">
            <div
              data-testid="quiz-accuracy-pill"
              className="rounded-2xl border border-emerald-300 bg-emerald-50 px-3.5 py-1.5 text-center"
            >
              <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
                {strings.accuracy}
              </p>
              <p className="text-base font-extrabold text-emerald-950">
                {recorded.length > 0 ? `${runningAccuracy}%` : '—'}
              </p>
            </div>
            <div
              data-testid="quiz-points-pill"
              className="rounded-2xl border border-indigo-300 bg-indigo-50 px-3.5 py-1.5 text-center"
            >
              <p className="text-[11px] font-bold uppercase tracking-wide text-brand-900">
                {strings.gamePoints}
              </p>
              <p className="text-base font-extrabold text-brand-900">{totalPoints}</p>
            </div>
          </div>
        </div>

        {/* Opt-in Timer Controls (Untimed by default) */}
        {!completedAttempt && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-surface px-4 py-2.5 shadow-xs">
            <span
              data-testid="quiz-progress-label"
              className="text-sm font-extrabold text-brand-900"
            >
              {strings.questionProgress(currentIndex + 1, sortedQuestions.length)}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={timerMode === 'SOFT_ALLOW_LATE'}
                data-testid="quiz-timer-toggle"
                onClick={() =>
                  setTimerMode((prev) => (prev === 'OFF' ? 'SOFT_ALLOW_LATE' : 'OFF'))
                }
                className={`touch-target-control rounded-xl border-2 px-3 py-1.5 text-xs font-extrabold ${
                  timerMode === 'SOFT_ALLOW_LATE'
                    ? 'border-brand-700 bg-brand-50 text-brand-900'
                    : 'border-border-subtle bg-canvas text-ink-muted'
                }`}
              >
                {timerMode === 'SOFT_ALLOW_LATE'
                  ? `⏱ ${strings.optionalTimer}: ${elapsedSec}s / ${tEffSec}s${glossaryPaused ? ` (${strings.timerPaused})` : ''}`
                  : `🧘 ${strings.untimedDefault}`}
              </button>
            </div>
          </div>
        )}

        {/* Completed Summary */}
        {completedAttempt ? (
          <section
            data-testid="quiz-complete-summary"
            className="rounded-3xl border-2 border-emerald-400 bg-surface p-6 text-center shadow-md sm:p-8"
          >
            <p className="text-4xl" aria-hidden="true">
              🎉
            </p>
            <h2 className="mt-2 text-2xl font-extrabold text-brand-900">
              {strings.sessionComplete}
            </h2>

            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-5">
                <p className="text-xs font-extrabold uppercase tracking-wide text-emerald-900">
                  {strings.accuracy}
                </p>
                <p
                  data-testid="final-accuracy-value"
                  className="mt-1 text-4xl font-extrabold text-emerald-950"
                >
                  {completedAttempt.firstAttemptAccuracyPercent}%
                </p>
                <p className="mt-1 text-xs font-medium text-emerald-900">
                  Based strictly on your first answers
                </p>
              </div>
              <div className="rounded-2xl border-2 border-indigo-300 bg-indigo-50 p-5">
                <p className="text-xs font-extrabold uppercase tracking-wide text-brand-900">
                  {strings.gamePoints}
                </p>
                <p
                  data-testid="final-points-value"
                  className="mt-1 text-4xl font-extrabold text-brand-900"
                >
                  {completedAttempt.gamifiedScore}
                </p>
                <p className="mt-1 text-xs font-medium text-brand-800">
                  Bonus points stay separate from Accuracy
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href="/"
                data-testid="quiz-back-home-btn"
                className="touch-target-answer inline-flex items-center rounded-2xl bg-brand-700 px-6 py-3 text-base font-extrabold text-white hover:bg-brand-800"
              >
                {strings.backToShelf}
              </Link>
              <Link
                href={`/study/${deckId}/star-cards`}
                className="touch-target-answer inline-flex items-center rounded-2xl border-2 border-brand-700 bg-brand-50 px-6 py-3 text-base font-extrabold text-brand-900 hover:bg-brand-100"
              >
                ⭐ {strings.starCards}
              </Link>
            </div>
          </section>
        ) : currentQuestion ? (
          <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-md sm:p-7">
            <QuestionRenderer
              question={currentQuestion}
              response={response}
              onChange={setResponse}
              deckGlossary={deck.glossary}
              activeLocale={locale}
              primaryLocale={deck.primaryLocale}
              onGlossaryOpenChange={setGlossaryPaused}
              disabled={Boolean(feedback)}
            />

            {/* Feedback Panel (Sprint 1 non-punitive feedback before Sprint 2 CoachingDrawer) */}
            {feedback && (
              <div
                role="status"
                data-testid="quiz-feedback-panel"
                className={`mt-6 rounded-2xl border-2 p-4 ${
                  feedback.credit === 1
                    ? 'border-emerald-400 bg-emerald-50 text-emerald-950'
                    : 'border-amber-400 bg-amber-50 text-amber-950'
                }`}
              >
                <p className="text-base font-extrabold">
                  {feedback.credit === 1
                    ? `✓ ${strings.greatJob} (+${feedback.pointsEarned} ${strings.gamePoints})`
                    : `${strings.niceTryKeepGoing} (${Math.round(feedback.credit * 100)}% credit)`}
                </p>
                {explanationResolved?.text && (
                  <div className="mt-2 text-sm leading-relaxed text-ink">
                    <GlossaryText
                      text={explanationResolved.text}
                      deckGlossary={deck.glossary}
                      activeLocale={locale}
                      primaryLocale={deck.primaryLocale}
                    />
                  </div>
                )}
              </div>
            )}

            {saveError && (
              <p role="alert" className="mt-4 text-sm font-bold text-cosmic-rose">
                {saveError}
              </p>
            )}

            <div className="mt-6">
              {!feedback ? (
                <button
                  type="button"
                  data-testid="quiz-submit-btn"
                  disabled={!isResponseReady(currentQuestion, response)}
                  onClick={handleSubmitCurrent}
                  className="touch-target-answer w-full rounded-2xl bg-brand-700 px-6 py-3.5 text-base font-extrabold text-white shadow-sm hover:bg-brand-800 disabled:opacity-45"
                >
                  {strings.submitAnswer}
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="quiz-continue-btn"
                  disabled={saving}
                  onClick={() => void handleContinue()}
                  className="touch-target-answer w-full rounded-2xl bg-cosmic-teal px-6 py-3.5 text-base font-extrabold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                >
                  {currentIndex + 1 < sortedQuestions.length
                    ? `${strings.continueNext} →`
                    : saving
                      ? 'Saving...'
                      : strings.finishQuiz}
                </button>
              )}
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

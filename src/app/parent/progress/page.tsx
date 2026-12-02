'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { collection, getDocs, orderBy, query, where } from 'firebase/firestore';
import { filterActiveSrsCards, isCardDue } from '@/domain/fsrs';
import type { AttemptDoc, DeckDoc, PublishedQuestionDoc, SrsCardDoc } from '@/domain/schemas';
import { projectQuestionsToStarCards } from '@/domain/star-cards';
import { AuthGate } from '@/components/auth/AuthGate';
import { ParentPinModal } from '@/components/auth/ParentPinModal';
import { useApp } from '@/components/providers/AppProviders';
import { getClientDb } from '@/lib/firebase-client';

export default function HouseholdProgressPage() {
  const {
    user,
    sessionRole,
    learners,
    hasParentPin,
    isParentUnlocked,
    unlockParentArea,
    switchToKidMode,
  } = useApp();

  const [selectedLearnerId, setSelectedLearnerId] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<AttemptDoc[]>([]);
  const [leeches, setLeeches] = useState<SrsCardDoc[]>([]);
  const [dueTotal, setDueTotal] = useState<number>(0);
  const [deckNamesById, setDeckNamesById] = useState<Record<string, string>>({});
  const [cardLabelsById, setCardLabelsById] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!selectedLearnerId && learners.length > 0) {
      setSelectedLearnerId(learners[0]!.id);
    }
  }, [learners, selectedLearnerId]);

  useEffect(() => {
    if (!user || sessionRole !== 'PARENT_ADMIN' || !selectedLearnerId) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    const db = getClientDb();

    async function loadProgress() {
      setLoading(true);
      try {
        // Load published decks & projected cards so due counts and stubborn-concept labels stay accurate
        const decksSnap = await getDocs(
          query(collection(db, 'decks'), where('publishState', '==', 'PUBLISHED')),
        );
        const names: Record<string, string> = {};
        const labels: Record<string, string> = {};
        const activeCardIds = new Set<string>();

        await Promise.all(
          decksSnap.docs.map(async (d) => {
            const deckData = d.data() as DeckDoc;
            names[d.id] = deckData.title.en ?? deckData.title.fil ?? d.id;
            const qSnap = await getDocs(collection(db, 'decks', d.id, 'questions'));
            const qs = qSnap.docs.map((q) => q.data() as PublishedQuestionDoc);
            const cards = projectQuestionsToStarCards(d.id, qs);
            for (const c of cards) {
              activeCardIds.add(c.cardId);
              labels[c.cardId] = c.front.en ?? c.front.fil ?? c.questionId;
            }
          }),
        );

        const [attemptsSnap, allSrsSnap, leechesSnap] = await Promise.all([
          getDocs(collection(db, 'learners', selectedLearnerId!, 'attempts')),
          getDocs(collection(db, 'learners', selectedLearnerId!, 'srsCards')),
          getDocs(
            query(
              collection(db, 'learners', selectedLearnerId!, 'srsCards'),
              where('isLeech', '==', true),
              orderBy('lapses', 'desc'),
            ),
          ),
        ]);

        const attemptList = attemptsSnap.docs
          .map((d) => d.data() as AttemptDoc)
          .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

        const allSrs = allSrsSnap.docs.map((d) => d.data() as SrsCardDoc);
        const activeSrs = filterActiveSrsCards(allSrs, activeCardIds);
        const srsMap = new Map(activeSrs.map((s) => [s.cardId, s]));
        const now = new Date();
        let totalDue = 0;
        for (const cardId of activeCardIds) {
          if (isCardDue(srsMap.get(cardId), now)) {
            totalDue += 1;
          }
        }

        const leechList = leechesSnap.docs
          .map((d) => d.data() as SrsCardDoc)
          .filter((s) => activeCardIds.size === 0 || activeCardIds.has(s.cardId));

        if (!cancelled) {
          setDeckNamesById(names);
          setCardLabelsById(labels);
          setAttempts(attemptList);
          setDueTotal(totalDue);
          setLeeches(leechList);
        }
      } catch {
        // Fallback cleanly if composite index or network unavailable
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadProgress();
    return () => {
      cancelled = true;
    };
  }, [user, sessionRole, selectedLearnerId]);

  const averageAccuracy = useMemo(() => {
    if (attempts.length === 0) return null;
    const sum = attempts.reduce((acc, a) => acc + a.firstAttemptAccuracyPercent, 0);
    return Math.round((sum / attempts.length) * 10) / 10;
  }, [attempts]);

  if (sessionRole === 'LEARNER') return null;
  const requiresPinUnlock = sessionRole === 'PARENT_ADMIN' && hasParentPin && !isParentUnlocked;

  return (
    <AuthGate>
      <div className="min-h-screen bg-canvas pb-16">
        <header className="border-b border-border-subtle bg-surface shadow-xs">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <div className="flex items-center gap-3">
              <Link
                href="/parent"
                className="touch-target-control inline-flex items-center rounded-xl border border-border-subtle bg-canvas px-3.5 py-2 text-sm font-bold text-ink hover:bg-slate-100"
              >
                ← Parent Hub
              </Link>
              <h1 className="text-xl font-extrabold text-brand-900">Household Progress</h1>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6">
          {/* Child selector tabs */}
          {learners.length > 0 && (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Select child">
              {learners.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="tab"
                  aria-selected={selectedLearnerId === l.id}
                  data-testid={`progress-learner-${l.id}`}
                  onClick={() => setSelectedLearnerId(l.id)}
                  className={`touch-target-control rounded-xl px-4 py-2 text-sm font-extrabold ${
                    selectedLearnerId === l.id
                      ? 'bg-brand-700 text-white'
                      : 'border border-border-subtle bg-surface text-ink'
                  }`}
                >
                  {l.displayName}
                </button>
              ))}
            </div>
          )}

          {loading ? (
            <p className="text-sm text-ink-muted">Loading progress...</p>
          ) : !selectedLearnerId ? (
            <p className="text-sm text-ink-muted">Create a child profile first to track progress.</p>
          ) : (
            <>
              {/* Summary Metrics */}
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                    Sessions Completed
                  </p>
                  <p data-testid="progress-session-count" className="mt-1 text-3xl font-extrabold text-brand-900">
                    {attempts.length}
                  </p>
                </div>
                <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                    Avg First-Attempt Accuracy
                  </p>
                  <p data-testid="progress-avg-accuracy" className="mt-1 text-3xl font-extrabold text-emerald-900">
                    {averageAccuracy !== null ? `${averageAccuracy}%` : '—'}
                  </p>
                </div>
                <div className="rounded-2xl border border-border-subtle bg-surface p-5 shadow-xs">
                  <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">
                    Due Star Cards
                  </p>
                  <p data-testid="progress-due-count" className="mt-1 text-3xl font-extrabold text-amber-900">
                    {dueTotal}
                  </p>
                </div>
              </div>

              {/* Stubborn Concepts (Leeches: lapses >= 6) */}
              <section
                data-testid="stubborn-concepts-section"
                className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6"
              >
                <h2 className="text-lg font-extrabold text-brand-900">
                  Stubborn Concepts (Missed 6+ Times)
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Cards flagged automatically when a concept needs extra review together.
                </p>

                {leeches.length === 0 ? (
                  <p className="mt-4 text-sm font-medium text-ink-muted">
                    No stubborn concepts flagged yet — great momentum!
                  </p>
                ) : (
                  <ul className="mt-4 space-y-2.5">
                    {leeches.map((card) => (
                      <li
                        key={card.cardId}
                        data-testid={`leech-card-${card.cardId}`}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-bold text-ink">
                            {cardLabelsById[card.cardId] ?? card.questionId}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {deckNamesById[card.deckId] ?? card.deckId}
                            {card.pairId ? ` • Pair: ${card.pairId}` : ''}
                          </p>
                        </div>
                        <span className="rounded-full bg-cosmic-rose px-3 py-1 text-xs font-extrabold text-white">
                          {card.lapses} lapses
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              {/* Recent Sessions */}
              <section
                data-testid="recent-sessions-section"
                className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6"
              >
                <h2 className="text-lg font-extrabold text-brand-900">Recent Study Sessions</h2>
                {attempts.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-muted">No completed sessions yet.</p>
                ) : (
                  <div className="mt-4 space-y-2.5">
                    {attempts.map((a) => (
                      <div
                        key={a.attemptId}
                        data-testid={`attempt-row-${a.attemptId}`}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-subtle bg-canvas px-4 py-3 text-sm"
                      >
                        <div>
                          <p className="font-extrabold text-ink">
                            {deckNamesById[a.deckId] ?? a.deckId}
                          </p>
                          <p className="text-xs text-ink-muted">
                            {a.mode === 'STAR_CARDS' ? '⭐ Star Cards' : '🚀 Cosmic Quiz'} •{' '}
                            {new Date(a.completedAt).toLocaleString()}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-950">
                            Accuracy: {a.firstAttemptAccuracyPercent}%
                          </span>
                          {a.mode === 'COSMIC_QUIZ' && (
                            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-brand-900">
                              Game Points: {a.gamifiedScore}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        <ParentPinModal
          open={requiresPinUnlock}
          onClose={() => switchToKidMode()}
          onUnlocked={() => unlockParentArea()}
        />
      </div>
    </AuthGate>
  );
}

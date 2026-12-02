'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { collection, getDocs, onSnapshot, query, where } from 'firebase/firestore';
import { filterActiveSrsCards, isCardDue } from '@/domain/fsrs';
import { resolveLocalizedText, UI_STRINGS } from '@/domain/i18n';
import { AVATAR_CATALOG, type DeckDoc, type PublishedQuestionDoc, type SrsCardDoc } from '@/domain/schemas';
import { projectQuestionsToStarCards } from '@/domain/star-cards';
import { AuthGate } from '@/components/auth/AuthGate';
import { ParentPinModal } from '@/components/auth/ParentPinModal';
import { ProfileSwitcher } from '@/components/auth/ProfileSwitcher';
import { useApp } from '@/components/providers/AppProviders';
import { LocaleToggle } from '@/components/study/LocaleToggle';
import { getClientDb } from '@/lib/firebase-client';

interface DeckWithId extends DeckDoc {
  id: string;
}

export default function LearnerShelfPage() {
  const router = useRouter();
  const {
    user,
    sessionRole,
    learners,
    activeLearnerId,
    activeLearner,
    setActiveLearnerId,
    locale,
    isParentUnlocked,
    unlockParentArea,
    hasParentPin,
    householdConfigLoaded,
    isOnline,
    persistenceDegraded,
    signOut,
  } = useApp();

  const [decks, setDecks] = useState<DeckWithId[]>([]);
  const [decksLoading, setDecksLoading] = useState(true);
  const [dueCountsByDeck, setDueCountsByDeck] = useState<Record<string, { due: number; total: number }>>({});
  const [pinModalOpen, setPinModalOpen] = useState(false);

  const strings = UI_STRINGS[locale];

  // Subscribe strictly to PUBLISHED decks in Kid Mode (works offline from persistentLocalCache)
  useEffect(() => {
    if (!user || !sessionRole) return;
    const db = getClientDb();
    const q = query(collection(db, 'decks'), where('publishState', '==', 'PUBLISHED'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: DeckWithId[] = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as DeckDoc) }))
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
        setDecks(list);
        setDecksLoading(false);
      },
      () => {
        setDecksLoading(false);
      },
    );
    return () => unsub();
  }, [user, sessionRole]);

  // Compute due card counts per deck for activeLearnerId (unstudied + due <= now, filtering deleted orphans)
  useEffect(() => {
    if (!user || !activeLearnerId || decks.length === 0) {
      setDueCountsByDeck({});
      return;
    }

    let cancelled = false;
    const db = getClientDb();

    async function computeCounts() {
      try {
        const srsSnap = await getDocs(collection(db, 'learners', activeLearnerId!, 'srsCards'));
        const allSrs: SrsCardDoc[] = srsSnap.docs.map((d) => d.data() as SrsCardDoc);
        const now = new Date();
        const nextCounts: Record<string, { due: number; total: number }> = {};

        await Promise.all(
          decks.map(async (deck) => {
            const qSnap = await getDocs(collection(db, 'decks', deck.id, 'questions'));
            const questions = qSnap.docs.map((d) => d.data() as PublishedQuestionDoc);
            const cards = projectQuestionsToStarCards(deck.id, questions);
            const activeIds = new Set(cards.map((c) => c.cardId));
            const activeSrs = filterActiveSrsCards(allSrs, activeIds);
            const byId = new Map(activeSrs.map((s) => [s.cardId, s]));
            let due = 0;
            for (const card of cards) {
              if (isCardDue(byId.get(card.cardId), now)) {
                due += 1;
              }
            }
            nextCounts[deck.id] = { due, total: cards.length };
          }),
        );

        if (!cancelled) {
          setDueCountsByDeck(nextCounts);
        }
      } catch {
        // Offline without cached subcollections yet: leave counts unset gracefully
      }
    }

    void computeCounts();
    return () => {
      cancelled = true;
    };
  }, [user, activeLearnerId, decks]);

  const handleParentAreaClick = () => {
    if (isParentUnlocked) {
      router.push('/parent');
    } else if (hasParentPin || !isOnline || !householdConfigLoaded) {
      setPinModalOpen(true);
    } else {
      unlockParentArea();
      router.push('/parent');
    }
  };

  const activeAvatar =
    AVATAR_CATALOG.find((a) => a.id === activeLearner?.avatarPresetId) ?? AVATAR_CATALOG[0]!;

  return (
    <AuthGate>
      <div className="min-h-screen bg-canvas pb-14">
        <header className="border-b border-border-subtle bg-surface shadow-xs">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-100 text-2xl"
              >
                🪐
              </span>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-brand-900">Gialaxy</h1>
                <p className="text-xs font-medium text-ink-muted">{strings.appTagline}</p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              <LocaleToggle />
              {sessionRole === 'PARENT_ADMIN' && (
                <button
                  type="button"
                  data-testid="open-parent-area-btn"
                  onClick={handleParentAreaClick}
                  className="touch-target-control rounded-xl border-2 border-brand-700 bg-brand-50 px-3.5 py-2 text-sm font-bold text-brand-900 hover:bg-brand-100"
                >
                  🔒 {strings.parentZone}
                </button>
              )}
              <button
                type="button"
                onClick={() => void signOut()}
                className="touch-target-control rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm font-semibold text-ink-muted hover:bg-slate-50"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6 sm:px-6">
          {!isOnline && (
            <div
              role="status"
              data-testid="offline-banner"
              className="rounded-2xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-900"
            >
              📡 {strings.offlineBanner}
            </div>
          )}

          {persistenceDegraded && (
            <div
              role="alert"
              data-testid="degraded-storage-banner"
              className="rounded-2xl border-2 border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-cosmic-rose"
            >
              ⚠️ {strings.degradedStorageBanner}
            </div>
          )}

          {sessionRole === 'PARENT_ADMIN' && learners.length === 0 ? (
            <section className="rounded-3xl border border-border-subtle bg-surface p-6 text-center shadow-sm">
              <p className="text-lg font-bold text-brand-900">{strings.askParentToCreateProfile}</p>
              <button
                type="button"
                onClick={handleParentAreaClick}
                className="touch-target-answer mt-4 rounded-2xl bg-brand-700 px-6 py-3 text-base font-bold text-white hover:bg-brand-800"
              >
                {strings.openParentHub}
              </button>
            </section>
          ) : (
            <>
              {sessionRole === 'PARENT_ADMIN' && learners.length > 0 && (
                <section className="rounded-3xl border border-border-subtle bg-surface p-4 shadow-xs sm:p-5">
                  <ProfileSwitcher
                    learners={learners}
                    activeLearnerId={activeLearnerId}
                    onSelect={setActiveLearnerId}
                    heading={strings.switchProfile}
                  />
                </section>
              )}

              {activeLearner && (
                <section className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-brand-900 px-5 py-5 text-white shadow-md">
                  <div className="flex items-center gap-3.5">
                    <span
                      aria-hidden="true"
                      className={`flex h-14 w-14 items-center justify-center rounded-2xl text-3xl ${activeAvatar.bgClass}`}
                    >
                      {activeAvatar.symbol}
                    </span>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-brand-100">
                        {strings.myDecks}
                      </p>
                      <h2 className="text-2xl font-extrabold" data-testid="active-learner-greeting">
                        {activeLearner.displayName}
                      </h2>
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold text-white">
                    {decks.length} published {decks.length === 1 ? 'deck' : 'decks'}
                  </div>
                </section>
              )}

              <section aria-label={strings.myDecks} className="space-y-4">
                <h2 className="text-xl font-extrabold text-brand-900">{strings.myDecks}</h2>

                {decksLoading ? (
                  <p className="text-sm text-ink-muted">Loading study decks...</p>
                ) : decks.length === 0 ? (
                  <div className="rounded-3xl border border-border-subtle bg-surface p-8 text-center">
                    <p className="text-base font-semibold text-ink-muted">{strings.noDecksYet}</p>
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    {decks.map((deck) => {
                      const titleRes = resolveLocalizedText(deck.title, locale, deck.primaryLocale);
                      const counts = dueCountsByDeck[deck.id];
                      const dueCount = counts?.due ?? deck.questionCount;

                      return (
                        <article
                          key={deck.id}
                          data-testid={`deck-card-${deck.id}`}
                          className="flex flex-col justify-between rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm transition hover:border-brand-600"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-bold text-brand-900">
                                {deck.subject}
                              </span>
                              <span
                                data-testid={`deck-due-badge-${deck.id}`}
                                className={`rounded-full px-3 py-1 text-xs font-bold ${
                                  dueCount > 0
                                    ? 'bg-amber-100 text-amber-900'
                                    : 'bg-emerald-100 text-emerald-900'
                                }`}
                              >
                                {dueCount > 0
                                  ? `${dueCount} ${strings.dueCards}`
                                  : strings.allCaughtUp}
                              </span>
                            </div>

                            <h3 className="mt-3 text-lg font-extrabold text-ink">{titleRes.text}</h3>
                            {titleRes.fallbackBanner && (
                              <p className="mt-1 text-xs font-semibold text-amber-900">
                                {titleRes.fallbackBanner}
                              </p>
                            )}
                            <p className="mt-1 text-sm text-ink-muted">
                              {deck.questionCount}{' '}
                              {deck.questionCount === 1 ? 'question' : 'questions'}
                            </p>
                          </div>

                          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                            <Link
                              href={`/study/${deck.id}/star-cards`}
                              data-testid={`launch-star-cards-${deck.id}`}
                              className="touch-target-answer flex items-center justify-center rounded-2xl border-2 border-brand-700 bg-brand-50 px-4 py-3 text-center text-sm font-extrabold text-brand-900 hover:bg-brand-100"
                            >
                              ⭐ {strings.starCards}
                            </Link>
                            <Link
                              href={`/study/${deck.id}/quiz`}
                              data-testid={`launch-quiz-${deck.id}`}
                              className="touch-target-answer flex items-center justify-center rounded-2xl bg-brand-700 px-4 py-3 text-center text-sm font-extrabold text-white hover:bg-brand-800"
                            >
                              🚀 {strings.cosmicQuiz}
                            </Link>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            </>
          )}
        </main>

        <ParentPinModal
          open={pinModalOpen}
          onClose={() => setPinModalOpen(false)}
          onUnlocked={() => {
            setPinModalOpen(false);
            unlockParentArea();
            router.push('/parent');
          }}
        />
      </div>
    </AuthGate>
  );
}

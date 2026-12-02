'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { collection, doc, getDoc, getDocs, query, where } from 'firebase/firestore';
import type { DeckDoc, PublishedQuestionDoc, SrsCardDoc } from '@/domain/schemas';
import { AuthGate } from '@/components/auth/AuthGate';
import { useApp } from '@/components/providers/AppProviders';
import { StarCardsRunner } from '@/components/study/StarCardsRunner';
import { getClientDb } from '@/lib/firebase-client';

interface PageProps {
  params: Promise<{ deckId: string }>;
}

export default function StarCardsPage({ params }: PageProps) {
  const { deckId } = use(params);
  const { user, sessionRole, activeLearnerId } = useApp();

  const [deck, setDeck] = useState<DeckDoc | null>(null);
  const [questions, setQuestions] = useState<PublishedQuestionDoc[]>([]);
  const [srsCards, setSrsCards] = useState<SrsCardDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !sessionRole) return;
    let cancelled = false;
    const db = getClientDb();

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const deckSnap = await getDoc(doc(db, 'decks', deckId));
        if (!deckSnap.exists()) {
          if (!cancelled) setError('Study deck not found or not available offline yet.');
          return;
        }
        const deckData = deckSnap.data() as DeckDoc;
        const qSnap = await getDocs(collection(db, 'decks', deckId, 'questions'));
        const qList = qSnap.docs
          .map((d) => d.data() as PublishedQuestionDoc)
          .sort((a, b) => a.orderIndex - b.orderIndex);

        let srsList: SrsCardDoc[] = [];
        if (activeLearnerId) {
          const srsSnap = await getDocs(
            query(
              collection(db, 'learners', activeLearnerId, 'srsCards'),
              where('deckId', '==', deckId),
            ),
          );
          srsList = srsSnap.docs.map((d) => d.data() as SrsCardDoc);
        }

        if (!cancelled) {
          setDeck(deckData);
          setQuestions(qList);
          setSrsCards(srsList);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Unable to load Star Cards deck.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [user, sessionRole, activeLearnerId, deckId]);

  return (
    <AuthGate>
      {loading ? (
        <main className="mx-auto flex min-h-screen max-w-xl items-center justify-center p-6">
          <p className="text-base font-semibold text-ink-muted">Loading Star Cards...</p>
        </main>
      ) : error || !deck || questions.length === 0 ? (
        <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center gap-4 p-6 text-center">
          <p role="alert" className="text-base font-bold text-cosmic-rose">
            {error ?? 'This deck has no published questions yet.'}
          </p>
          <Link
            href="/"
            className="touch-target-control inline-flex items-center rounded-xl bg-brand-700 px-5 py-2.5 text-sm font-bold text-white"
          >
            Back to Decks
          </Link>
        </main>
      ) : (
        <StarCardsRunner
          deckId={deckId}
          deck={deck}
          questions={questions}
          existingSrsCards={srsCards}
        />
      )}
    </AuthGate>
  );
}

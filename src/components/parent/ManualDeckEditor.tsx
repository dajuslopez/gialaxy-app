'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
} from 'firebase/firestore';
import {
  PublishedQuestionDocSchema,
  type DeckDoc,
  type GlossaryEntry,
  type Locale,
  type PublishedQuestionDoc,
} from '@/domain/schemas';
import { useApp } from '@/components/providers/AppProviders';
import { getClientDb } from '@/lib/firebase-client';

interface ManualDeckEditorProps {
  deckId?: string;
}

type QuestionKind = PublishedQuestionDoc['type'];

function makeDefaultQuestion(kind: QuestionKind, orderIndex: number): PublishedQuestionDoc {
  const id = `q-${Date.now()}-${orderIndex}`;
  switch (kind) {
    case 'SINGLE_CHOICE':
      return {
        id,
        type: 'SINGLE_CHOICE',
        orderIndex,
        weight: 1,
        prompt: { en: '' },
        options: [
          { id: 'a', text: { en: '' }, isCorrect: true },
          { id: 'b', text: { en: '' }, isCorrect: false },
        ],
        reviewFlags: [],
      };
    case 'MULTI_SELECT':
      return {
        id,
        type: 'MULTI_SELECT',
        orderIndex,
        weight: 1,
        prompt: { en: '' },
        options: [
          { id: 'a', text: { en: '' }, isCorrect: true },
          { id: 'b', text: { en: '' }, isCorrect: true },
          { id: 'c', text: { en: '' }, isCorrect: false },
        ],
        reviewFlags: [],
      };
    case 'FILL_IN_BLANK':
      return {
        id,
        type: 'FILL_IN_BLANK',
        subType: 'TEXT_SINGLE',
        orderIndex,
        weight: 1,
        prompt: { en: 'Type your sentence with {{b1}} here.' },
        blanks: [{ id: 'b1', acceptedAnswers: { shared: [''] } }],
        reviewFlags: [],
      };
    case 'MATCH_DRAG_DROP':
      return {
        id,
        type: 'MATCH_DRAG_DROP',
        variant: 'PAIR_MATCH',
        orderIndex,
        weight: 1,
        prompt: { en: 'Match each pair.' },
        pairs: [
          { pairId: 'p1', left: { en: '' }, right: { en: '' } },
          { pairId: 'p2', left: { en: '' }, right: { en: '' } },
        ],
        reviewFlags: [],
      };
    case 'REORDER_SEQUENCE':
      return {
        id,
        type: 'REORDER_SEQUENCE',
        orderIndex,
        weight: 1,
        prompt: { en: 'Put these steps in order.' },
        directionLabel: { en: 'First to last' },
        scoringMode: 'POSITIONAL',
        items: [
          { itemId: 'i1', text: { en: '' } },
          { itemId: 'i2', text: { en: '' } },
          { itemId: 'i3', text: { en: '' } },
        ],
        reviewFlags: [],
      };
  }
}

function cleanLocalized(en?: string, fil?: string): { en?: string; fil?: string } {
  const out: { en?: string; fil?: string } = {};
  if (en?.trim()) out.en = en.trim();
  if (fil?.trim()) out.fil = fil.trim();
  return out;
}

export function ManualDeckEditor({ deckId }: ManualDeckEditorProps) {
  const router = useRouter();
  const { user, sessionRole, getIdToken } = useApp();

  const [currentDeckId, setCurrentDeckId] = useState<string | null>(deckId ?? null);
  const [existingDeck, setExistingDeck] = useState<DeckDoc | null>(null);
  const [loading, setLoading] = useState(Boolean(deckId));

  const [titleEn, setTitleEn] = useState('');
  const [titleFil, setTitleFil] = useState('');
  const [subject, setSubject] = useState('Science');
  const [primaryLocale, setPrimaryLocale] = useState<Locale>('en');
  const [defaultTimeLimitSec, setDefaultTimeLimitSec] = useState(30);
  const [glossary, setGlossary] = useState<GlossaryEntry[]>([]);
  const [questions, setQuestions] = useState<PublishedQuestionDoc[]>(() => [
    makeDefaultQuestion('SINGLE_CHOICE', 0),
  ]);

  const [newTerm, setNewTerm] = useState('');
  const [newDefEn, setNewDefEn] = useState('');
  const [newDefFil, setNewDefFil] = useState('');

  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!deckId || !user || sessionRole !== 'PARENT_ADMIN') return;
    let cancelled = false;
    const db = getClientDb();

    async function loadExisting() {
      setLoading(true);
      try {
        const deckSnap = await getDoc(doc(db, 'decks', deckId!));
        if (!deckSnap.exists()) {
          if (!cancelled) setErrorMsg('Deck not found.');
          return;
        }
        const d = deckSnap.data() as DeckDoc;
        const qSnap = await getDocs(collection(db, 'decks', deckId!, 'draftQuestions'));
        const loadedQs = qSnap.docs
          .map((item) => item.data() as PublishedQuestionDoc)
          .sort((a, b) => a.orderIndex - b.orderIndex);

        if (!cancelled) {
          setExistingDeck(d);
          setTitleEn(d.title.en ?? '');
          setTitleFil(d.title.fil ?? '');
          setSubject(d.subject);
          setPrimaryLocale(d.primaryLocale);
          setDefaultTimeLimitSec(d.defaultTimeLimitSec ?? 30);
          setGlossary(d.glossary ?? []);
          setQuestions(
            loadedQs.length > 0 ? loadedQs : [makeDefaultQuestion('SINGLE_CHOICE', 0)],
          );
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : 'Failed to load deck.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadExisting();
    return () => {
      cancelled = true;
    };
  }, [deckId, user, sessionRole]);

  const updateQuestion = (index: number, updater: (q: PublishedQuestionDoc) => PublishedQuestionDoc) => {
    setQuestions((prev) => prev.map((q, idx) => (idx === index ? updater(q) : q)));
  };

  const handleAddGlossaryTerm = () => {
    if (!newTerm.trim() || (!newDefEn.trim() && !newDefFil.trim())) return;
    setGlossary((prev) => [
      ...prev,
      {
        term: newTerm.trim(),
        aliases: [],
        definition: cleanLocalized(newDefEn, newDefFil),
        source: 'MANUAL',
      },
    ]);
    setNewTerm('');
    setNewDefEn('');
    setNewDefFil('');
  };

  const persistDraft = async (): Promise<string | null> => {
    setErrorMsg(null);
    setStatusMsg(null);

    const cleanedTitle = cleanLocalized(titleEn, titleFil);
    if (!cleanedTitle.en && !cleanedTitle.fil) {
      setErrorMsg('Enter a deck title in English or Filipino.');
      return null;
    }
    if (!subject.trim()) {
      setErrorMsg('Enter a subject.');
      return null;
    }

    const sanitizedQuestions: PublishedQuestionDoc[] = [];
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i]!;
      const cleanedPrompt = cleanLocalized(q.prompt.en, q.prompt.fil);
      const cleanedExp = cleanLocalized(q.explanation?.en, q.explanation?.fil);
      const cleanedHint = cleanLocalized(q.subtleHint?.en, q.subtleHint?.fil);

      const { explanation: _oldExp, subtleHint: _oldHint, ...restQ } = q;
      void _oldExp;
      void _oldHint;
      const candidate = {
        ...restQ,
        orderIndex: i,
        prompt: cleanedPrompt,
        ...(cleanedExp.en || cleanedExp.fil ? { explanation: cleanedExp } : {}),
        ...(cleanedHint.en || cleanedHint.fil ? { subtleHint: cleanedHint } : {}),
      };

      const parsed = PublishedQuestionDocSchema.safeParse(candidate);
      if (!parsed.success) {
        setErrorMsg(
          `Question #${i + 1}: ${parsed.error.issues[0]?.message ?? 'Please fill in all required fields.'}`,
        );
        return null;
      }
      // Strip any undefined optional keys before Firestore WriteBatch.set()
      sanitizedQuestions.push(JSON.parse(JSON.stringify(parsed.data)) as PublishedQuestionDoc);
    }

    const db = getClientDb();
    const now = new Date().toISOString();
    const targetId = currentDeckId ?? doc(collection(db, 'decks')).id;
    const deckRef = doc(db, 'decks', targetId);

    // Fetch existing draftQuestion IDs to clean up removed items
    const existingDraftSnap = currentDeckId
      ? await getDocs(collection(db, 'decks', targetId, 'draftQuestions'))
      : null;

    const batch = writeBatch(db);
    if (!currentDeckId) {
      const newDeckDoc: DeckDoc = {
        schemaVersion: 1,
        deckVersion: 1,
        publishState: 'DRAFT_REVIEW',
        title: cleanedTitle,
        subject: subject.trim(),
        primaryLocale,
        defaultTimeLimitSec: Math.max(3, Number(defaultTimeLimitSec) || 30),
        questionCount: sanitizedQuestions.length,
        glossary,
        unresolvedReviewFlagsCount: 0,
        hasUnpublishedChanges: true,
        createdAt: now,
        updatedAt: now,
      };
      batch.set(deckRef, newDeckDoc);
    } else {
      batch.update(deckRef, {
        title: cleanedTitle,
        subject: subject.trim(),
        primaryLocale,
        defaultTimeLimitSec: Math.max(3, Number(defaultTimeLimitSec) || 30),
        glossary,
        hasUnpublishedChanges: true,
        updatedAt: now,
      });
    }

    const nextIds = new Set(sanitizedQuestions.map((q) => q.id));
    if (existingDraftSnap) {
      for (const oldDoc of existingDraftSnap.docs) {
        if (!nextIds.has(oldDoc.id)) {
          batch.delete(oldDoc.ref);
        }
      }
    }

    for (const q of sanitizedQuestions) {
      batch.set(doc(db, 'decks', targetId, 'draftQuestions', q.id), q);
    }

    await batch.commit();
    setCurrentDeckId(targetId);
    setQuestions(sanitizedQuestions);
    return targetId;
  };

  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const savedId = await persistDraft();
      if (savedId) {
        setStatusMsg('Draft saved! Kids cannot see this deck until you publish.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save draft.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAndPublish = async () => {
    setPublishing(true);
    try {
      const savedId = await persistDraft();
      if (!savedId) return;

      const token = await getIdToken();
      const res = await fetch(`/api/decks/${savedId}/publish`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = (await res.json()) as { deckVersion?: number; questionCount?: number; error?: string };
      if (!res.ok) {
        setErrorMsg(data.error ?? 'Publishing failed.');
        return;
      }
      setStatusMsg(
        `Published v${data.deckVersion} with ${data.questionCount} questions! Now live in Kid Mode.`,
      );
      router.push('/parent');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to publish deck.');
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return <p className="p-8 text-center text-sm text-ink-muted">Loading deck draft...</p>;
  }

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <header className="border-b border-border-subtle bg-surface shadow-xs">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/parent"
              className="touch-target-control inline-flex items-center rounded-xl border border-border-subtle bg-canvas px-3.5 py-2 text-sm font-bold text-ink hover:bg-slate-100"
            >
              ← Parent Hub
            </Link>
            <h1 className="text-xl font-extrabold text-brand-900">
              {currentDeckId ? 'Edit Deck Draft' : 'New Manual Deck'}
            </h1>
          </div>
          {existingDeck && (
            <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-900">
              {existingDeck.publishState === 'PUBLISHED'
                ? `Published v${existingDeck.deckVersion}`
                : 'Draft'}
            </span>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6">
        {errorMsg && (
          <div
            role="alert"
            data-testid="editor-error"
            className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-sm font-bold text-cosmic-rose"
          >
            {errorMsg}
          </div>
        )}
        {statusMsg && (
          <div
            role="status"
            data-testid="editor-status"
            className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4 text-sm font-bold text-emerald-950"
          >
            {statusMsg}
          </div>
        )}

        {/* Deck Metadata */}
        <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-extrabold text-brand-900">Deck Details</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="deck-title-en" className="block text-sm font-semibold text-ink">
                Title (English)
              </label>
              <input
                id="deck-title-en"
                data-testid="deck-title-en"
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder="e.g. Grade 4 Solar System"
                className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="deck-title-fil" className="block text-sm font-semibold text-ink">
                Title (Filipino — optional)
              </label>
              <input
                id="deck-title-fil"
                data-testid="deck-title-fil"
                type="text"
                value={titleFil}
                onChange={(e) => setTitleFil(e.target.value)}
                placeholder="Optional Filipino title"
                className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
              />
            </div>
            <div>
              <label htmlFor="deck-subject" className="block text-sm font-semibold text-ink">
                Subject
              </label>
              <input
                id="deck-subject"
                data-testid="deck-subject"
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="deck-primary-locale" className="block text-sm font-semibold text-ink">
                  Primary Language
                </label>
                <select
                  id="deck-primary-locale"
                  value={primaryLocale}
                  onChange={(e) => setPrimaryLocale(e.target.value as Locale)}
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
                >
                  <option value="en">English (en)</option>
                  <option value="fil">Filipino (fil)</option>
                </select>
              </div>
              <div>
                <label htmlFor="deck-time-limit" className="block text-sm font-semibold text-ink">
                  Opt-In Timer (sec)
                </label>
                <input
                  id="deck-time-limit"
                  type="number"
                  min={3}
                  max={300}
                  value={defaultTimeLimitSec}
                  onChange={(e) => setDefaultTimeLimitSec(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Deck Glossary */}
        <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
          <h2 className="text-lg font-extrabold text-brand-900">Deck Glossary (Optional)</h2>
          <p className="mt-1 text-xs text-ink-muted">
            Words here become tappable hints inside question prompts and explanations (overrides starter glossary).
          </p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Term (e.g. orbit)"
              value={newTerm}
              onChange={(e) => setNewTerm(e.target.value)}
              className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
            />
            <input
              type="text"
              placeholder="English definition"
              value={newDefEn}
              onChange={(e) => setNewDefEn(e.target.value)}
              className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
            />
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Filipino def (optional)"
                value={newDefFil}
                onChange={(e) => setNewDefFil(e.target.value)}
                className="flex-1 rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
              />
              <button
                type="button"
                onClick={handleAddGlossaryTerm}
                className="touch-target-control rounded-xl bg-brand-700 px-3 py-2 text-xs font-bold text-white"
              >
                Add
              </button>
            </div>
          </div>
          {glossary.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {glossary.map((g, idx) => (
                <li
                  key={`${g.term}-${idx}`}
                  className="flex items-center gap-2 rounded-full border border-teal-300 bg-teal-50 px-3 py-1 text-xs font-bold text-teal-950"
                >
                  <span>{g.term}</span>
                  <button
                    type="button"
                    aria-label={`Remove glossary term ${g.term}`}
                    onClick={() => setGlossary((prev) => prev.filter((_, i) => i !== idx))}
                    className="min-h-0 px-1 text-rose-700"
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Questions Builder */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold text-brand-900">
              Questions ({questions.length})
            </h2>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['SINGLE_CHOICE', '+ Single Choice'],
                  ['MULTI_SELECT', '+ Multi Select'],
                  ['FILL_IN_BLANK', '+ Fill Blank'],
                  ['MATCH_DRAG_DROP', '+ Pair Match'],
                  ['REORDER_SEQUENCE', '+ Reorder'],
                ] as const
              ).map(([kind, label]) => (
                <button
                  key={kind}
                  type="button"
                  data-testid={`add-question-${kind}`}
                  onClick={() =>
                    setQuestions((prev) => [...prev, makeDefaultQuestion(kind, prev.length)])
                  }
                  className="touch-target-control rounded-xl border border-brand-700 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-900 hover:bg-brand-100"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {questions.map((q, qIdx) => (
            <article
              key={q.id}
              data-testid={`editor-question-${qIdx}`}
              className="space-y-4 rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-extrabold text-brand-900">
                  #{qIdx + 1} • {q.type}
                </span>
                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                    className="touch-target-control rounded-xl border border-rose-300 bg-rose-50 px-3 py-1 text-xs font-bold text-cosmic-rose"
                  >
                    Remove
                  </button>
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-bold text-ink-muted">Prompt (English)</label>
                  <input
                    type="text"
                    data-testid={`q-${qIdx}-prompt-en`}
                    value={q.prompt.en ?? ''}
                    onChange={(e) =>
                      updateQuestion(qIdx, (cur) => ({
                        ...cur,
                        prompt: { ...cur.prompt, en: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-ink-muted">
                    Prompt (Filipino — optional)
                  </label>
                  <input
                    type="text"
                    data-testid={`q-${qIdx}-prompt-fil`}
                    value={q.prompt.fil ?? ''}
                    onChange={(e) =>
                      updateQuestion(qIdx, (cur) => ({
                        ...cur,
                        prompt: { ...cur.prompt, fil: e.target.value },
                      }))
                    }
                    className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              {/* Type-specific editor fields */}
              {(q.type === 'SINGLE_CHOICE' || q.type === 'MULTI_SELECT') && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink-muted">
                    Options ({q.type === 'SINGLE_CHOICE' ? 'mark 1 correct' : 'mark >= 1 correct'})
                  </p>
                  {q.options.map((opt, oIdx) => (
                    <div key={opt.id} className="flex flex-wrap items-center gap-2">
                      <input
                        type={q.type === 'SINGLE_CHOICE' ? 'radio' : 'checkbox'}
                        name={`correct-${q.id}`}
                        checked={opt.isCorrect}
                        aria-label={`Mark option ${oIdx + 1} correct`}
                        onChange={() =>
                          updateQuestion(qIdx, (cur) => {
                            if (cur.type === 'SINGLE_CHOICE') {
                              return {
                                ...cur,
                                options: cur.options.map((o, i) => ({
                                  ...o,
                                  isCorrect: i === oIdx,
                                })),
                              };
                            }
                            if (cur.type === 'MULTI_SELECT') {
                              return {
                                ...cur,
                                options: cur.options.map((o, i) =>
                                  i === oIdx ? { ...o, isCorrect: !o.isCorrect } : o,
                                ),
                              };
                            }
                            return cur;
                          })
                        }
                        className="h-5 w-5"
                      />
                      <input
                        type="text"
                        placeholder={`Option ${oIdx + 1} (EN)`}
                        data-testid={`q-${qIdx}-opt-${oIdx}-en`}
                        value={opt.text.en ?? ''}
                        onChange={(e) =>
                          updateQuestion(qIdx, (cur) =>
                            cur.type === 'SINGLE_CHOICE' || cur.type === 'MULTI_SELECT'
                              ? {
                                  ...cur,
                                  options: cur.options.map((o, i) =>
                                    i === oIdx
                                      ? { ...o, text: { ...o.text, en: e.target.value } }
                                      : o,
                                  ),
                                }
                              : cur,
                          )
                        }
                        className="flex-1 rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                      />
                      <input
                        type="text"
                        placeholder={`Option ${oIdx + 1} (FIL opt)`}
                        value={opt.text.fil ?? ''}
                        onChange={(e) =>
                          updateQuestion(qIdx, (cur) =>
                            cur.type === 'SINGLE_CHOICE' || cur.type === 'MULTI_SELECT'
                              ? {
                                  ...cur,
                                  options: cur.options.map((o, i) =>
                                    i === oIdx
                                      ? { ...o, text: { ...o.text, fil: e.target.value } }
                                      : o,
                                  ),
                                }
                              : cur,
                          )
                        }
                        className="flex-1 rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                      />
                    </div>
                  ))}
                  {q.options.length < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        updateQuestion(qIdx, (cur) =>
                          cur.type === 'SINGLE_CHOICE' || cur.type === 'MULTI_SELECT'
                            ? {
                                ...cur,
                                options: [
                                  ...cur.options,
                                  {
                                    id: String.fromCharCode(97 + cur.options.length),
                                    text: { en: '' },
                                    isCorrect: false,
                                  },
                                ],
                              }
                            : cur,
                        )
                      }
                      className="touch-target-control rounded-xl border border-border-subtle bg-canvas px-3 py-1 text-xs font-bold text-ink"
                    >
                      + Add Option
                    </button>
                  )}
                </div>
              )}

              {q.type === 'FILL_IN_BLANK' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink-muted">
                    Accepted answers for {`{{b1}}`} (pipe-separated, e.g. Manila|Maynila)
                  </p>
                  {q.blanks.map((blank, bIdx) => (
                    <input
                      key={blank.id}
                      type="text"
                      data-testid={`q-${qIdx}-blank-${bIdx}`}
                      value={(blank.acceptedAnswers.shared ?? blank.acceptedAnswers.en ?? []).join('|')}
                      onChange={(e) => {
                        const vals = e.target.value.split('|').map((s) => s.trim());
                        updateQuestion(qIdx, (cur) =>
                          cur.type === 'FILL_IN_BLANK'
                            ? {
                                ...cur,
                                blanks: cur.blanks.map((b, i) =>
                                  i === bIdx ? { ...b, acceptedAnswers: { shared: vals } } : b,
                                ),
                              }
                            : cur,
                        );
                      }}
                      className="w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                    />
                  ))}
                </div>
              )}

              {q.type === 'MATCH_DRAG_DROP' && (
                <div className="space-y-2">
                  <p className="text-xs font-bold text-ink-muted">Pairs (2–6)</p>
                  {q.pairs.map((pair, pIdx) => (
                    <div key={pair.pairId} className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder={`Left ${pIdx + 1}`}
                        value={pair.left.en ?? ''}
                        onChange={(e) =>
                          updateQuestion(qIdx, (cur) =>
                            cur.type === 'MATCH_DRAG_DROP'
                              ? {
                                  ...cur,
                                  pairs: cur.pairs.map((p, i) =>
                                    i === pIdx ? { ...p, left: { ...p.left, en: e.target.value } } : p,
                                  ),
                                }
                              : cur,
                          )
                        }
                        className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                      />
                      <input
                        type="text"
                        placeholder={`Right ${pIdx + 1}`}
                        value={pair.right.en ?? ''}
                        onChange={(e) =>
                          updateQuestion(qIdx, (cur) =>
                            cur.type === 'MATCH_DRAG_DROP'
                              ? {
                                  ...cur,
                                  pairs: cur.pairs.map((p, i) =>
                                    i === pIdx
                                      ? { ...p, right: { ...p.right, en: e.target.value } }
                                      : p,
                                  ),
                                }
                              : cur,
                          )
                        }
                        className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                      />
                    </div>
                  ))}
                </div>
              )}

              {q.type === 'REORDER_SEQUENCE' && (
                <div className="space-y-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      placeholder="Direction label (e.g. First to last)"
                      value={q.directionLabel.en ?? ''}
                      onChange={(e) =>
                        updateQuestion(qIdx, (cur) =>
                          cur.type === 'REORDER_SEQUENCE'
                            ? { ...cur, directionLabel: { ...cur.directionLabel, en: e.target.value } }
                            : cur,
                        )
                      }
                      className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                    />
                    <select
                      value={q.scoringMode}
                      onChange={(e) =>
                        updateQuestion(qIdx, (cur) =>
                          cur.type === 'REORDER_SEQUENCE'
                            ? { ...cur, scoringMode: e.target.value as 'EXACT' | 'POSITIONAL' }
                            : cur,
                        )
                      }
                      className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                    >
                      <option value="POSITIONAL">Positional partial credit</option>
                      <option value="EXACT">Exact order only</option>
                    </select>
                  </div>
                  {q.items.map((item, iIdx) => (
                    <input
                      key={item.itemId}
                      type="text"
                      placeholder={`Step #${iIdx + 1} (canonical order)`}
                      value={item.text.en ?? ''}
                      onChange={(e) =>
                        updateQuestion(qIdx, (cur) =>
                          cur.type === 'REORDER_SEQUENCE'
                            ? {
                                ...cur,
                                items: cur.items.map((it, i) =>
                                  i === iIdx ? { ...it, text: { ...it.text, en: e.target.value } } : it,
                                ),
                              }
                            : cur,
                        )
                      }
                      className="w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                    />
                  ))}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Explanation (English — optional)"
                  value={q.explanation?.en ?? ''}
                  onChange={(e) =>
                    updateQuestion(qIdx, (cur) => ({
                      ...cur,
                      explanation: { ...cur.explanation, en: e.target.value },
                    }))
                  }
                  className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                />
                <input
                  type="text"
                  placeholder="Subtle hint (English — optional)"
                  value={q.subtleHint?.en ?? ''}
                  onChange={(e) =>
                    updateQuestion(qIdx, (cur) => ({
                      ...cur,
                      subtleHint: { ...cur.subtleHint, en: e.target.value },
                    }))
                  }
                  className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                />
              </div>
            </article>
          ))}
        </section>

        {/* Action Bar */}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            data-testid="save-draft-btn"
            disabled={saving || publishing}
            onClick={() => void handleSaveDraft()}
            className="touch-target-answer rounded-2xl border-2 border-brand-700 bg-brand-50 px-6 py-3 text-base font-extrabold text-brand-900 hover:bg-brand-100 disabled:opacity-50"
          >
            {saving ? 'Saving Draft...' : 'Save Draft'}
          </button>
          <button
            type="button"
            data-testid="save-and-publish-btn"
            disabled={saving || publishing}
            onClick={() => void handleSaveAndPublish()}
            className="touch-target-answer rounded-2xl bg-brand-700 px-6 py-3 text-base font-extrabold text-white shadow-sm hover:bg-brand-800 disabled:opacity-50"
          >
            {publishing ? 'Publishing...' : 'Save & Publish Deck'}
          </button>
        </div>
      </main>
    </div>
  );
}

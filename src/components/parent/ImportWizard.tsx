'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { collection, doc, writeBatch } from 'firebase/firestore';
import {
  parseDeckJson,
  parseFlatCsv,
  REQUIRED_CSV_HEADERS,
  type ImportError,
  type ImportedDeckPayload,
} from '@/domain/importers';
import type { DeckDoc, Locale } from '@/domain/schemas';
import { useApp } from '@/components/providers/AppProviders';
import { getClientDb } from '@/lib/firebase-client';

const SAMPLE_CSV = [
  REQUIRED_CSV_HEADERS.join(','),
  'SINGLE_CHOICE,"Which planet is known as the Red Planet?","Aling planeta ang kilala bilang Pulang Planeta?",Venus,Mars,Jupiter,Saturn,B,"Iron oxide dust gives Mars its reddish color.","Kulay pula ang Mars dahil sa iron oxide."',
  'FILL_IN_BLANK,"Earth orbits the {{b1}}.","Ang Daigdig ay umiikot sa {{b1}}.",,,,,"Sun|Araw","The Sun is at the center of our solar system.","Ang Araw ang sentro ng solar system."',
].join('\n');

export function ImportWizard() {
  const router = useRouter();
  const { getIdToken } = useApp();

  const [tab, setTab] = useState<'CSV' | 'JSON'>('CSV');
  const [titleEn, setTitleEn] = useState('');
  const [titleFil, setTitleFil] = useState('');
  const [subject, setSubject] = useState('Science');
  const [primaryLocale, setPrimaryLocale] = useState<Locale>('en');

  const [rawText, setRawText] = useState('');
  const [errors, setErrors] = useState<ImportError[]>([]);
  const [importing, setImporting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setErrors([]);
  };

  const runImport = async (publishAfterSave: boolean) => {
    setErrors([]);
    setStatusMsg(null);

    let payload: ImportedDeckPayload;

    if (tab === 'CSV') {
      if (!titleEn.trim() && !titleFil.trim()) {
        setErrors([{ line: 1, field: 'title', message: 'Enter a deck title before importing CSV.' }]);
        return;
      }
      if (!subject.trim()) {
        setErrors([{ line: 1, field: 'subject', message: 'Enter a subject before importing CSV.' }]);
        return;
      }
      const csvRes = parseFlatCsv(rawText);
      if (!csvRes.ok) {
        setErrors(csvRes.errors);
        return;
      }
      payload = {
        title: {
          ...(titleEn.trim() ? { en: titleEn.trim() } : {}),
          ...(titleFil.trim() ? { fil: titleFil.trim() } : {}),
        },
        subject: subject.trim(),
        primaryLocale,
        defaultTimeLimitSec: 30,
        glossary: [],
        questions: csvRes.questions,
      };
    } else {
      const jsonRes = parseDeckJson(rawText);
      if (!jsonRes.ok) {
        setErrors(jsonRes.errors);
        return;
      }
      payload = jsonRes.deck;
    }

    setImporting(true);
    try {
      const db = getClientDb();
      const now = new Date().toISOString();
      const deckRef = doc(collection(db, 'decks'));

      const newDeck: DeckDoc = {
        schemaVersion: 1,
        deckVersion: 1,
        publishState: 'DRAFT_REVIEW',
        title: payload.title,
        subject: payload.subject,
        primaryLocale: payload.primaryLocale,
        defaultTimeLimitSec: payload.defaultTimeLimitSec,
        questionCount: payload.questions.length,
        glossary: payload.glossary,
        unresolvedReviewFlagsCount: 0,
        hasUnpublishedChanges: true,
        createdAt: now,
        updatedAt: now,
      };

      const batch = writeBatch(db);
      batch.set(deckRef, JSON.parse(JSON.stringify(newDeck)));
      for (const q of payload.questions) {
        batch.set(doc(db, 'decks', deckRef.id, 'draftQuestions', q.id), JSON.parse(JSON.stringify(q)));
      }
      await batch.commit();

      if (publishAfterSave) {
        const token = await getIdToken();
        const res = await fetch(`/api/decks/${deckRef.id}/publish`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const data = (await res.json().catch(() => ({}))) as { error?: string };
          setErrors([{ line: 1, field: 'publish', message: data.error ?? 'Publish failed.' }]);
          return;
        }
        setStatusMsg(`Imported and published ${payload.questions.length} questions!`);
      } else {
        setStatusMsg(`Imported ${payload.questions.length} questions as Draft!`);
      }

      router.push('/parent');
    } catch (err) {
      setErrors([
        {
          line: 1,
          field: 'firestore',
          message: err instanceof Error ? err.message : 'Import failed.',
        },
      ]);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas pb-16">
      <header className="border-b border-border-subtle bg-surface shadow-xs">
        <div className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-4 sm:px-6">
          <Link
            href="/parent"
            className="touch-target-control inline-flex items-center rounded-xl border border-border-subtle bg-canvas px-3.5 py-2 text-sm font-bold text-ink hover:bg-slate-100"
          >
            ← Parent Hub
          </Link>
          <h1 className="text-xl font-extrabold text-brand-900">Import Deck (CSV / JSON)</h1>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6">
        <div role="tablist" className="flex gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'CSV'}
            data-testid="import-tab-csv"
            onClick={() => {
              setTab('CSV');
              setErrors([]);
            }}
            className={`touch-target-control rounded-xl px-4 py-2 text-sm font-extrabold ${
              tab === 'CSV' ? 'bg-brand-700 text-white' : 'border border-border-subtle bg-surface text-ink'
            }`}
          >
            Flat CSV (up to 200 rows)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'JSON'}
            data-testid="import-tab-json"
            onClick={() => {
              setTab('JSON');
              setErrors([]);
            }}
            className={`touch-target-control rounded-xl px-4 py-2 text-sm font-extrabold ${
              tab === 'JSON' ? 'bg-brand-700 text-white' : 'border border-border-subtle bg-surface text-ink'
            }`}
          >
            Deck JSON Backup
          </button>
        </div>

        <section className="space-y-4 rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
          {tab === 'CSV' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="csv-title-en" className="block text-sm font-semibold text-ink">
                  Deck Title (English)
                </label>
                <input
                  id="csv-title-en"
                  data-testid="csv-title-en"
                  type="text"
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  placeholder="e.g. Solar System Quiz"
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="csv-title-fil" className="block text-sm font-semibold text-ink">
                  Deck Title (Filipino — optional)
                </label>
                <input
                  id="csv-title-fil"
                  data-testid="csv-title-fil"
                  type="text"
                  value={titleFil}
                  onChange={(e) => setTitleFil(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="csv-subject" className="block text-sm font-semibold text-ink">
                  Subject
                </label>
                <input
                  id="csv-subject"
                  data-testid="csv-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="csv-locale" className="block text-sm font-semibold text-ink">
                  Primary Language
                </label>
                <select
                  id="csv-locale"
                  value={primaryLocale}
                  onChange={(e) => setPrimaryLocale(e.target.value as Locale)}
                  className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                >
                  <option value="en">English (en)</option>
                  <option value="fil">Filipino (fil)</option>
                </select>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="import-file" className="text-sm font-semibold text-ink">
                Upload {tab} file or paste below
              </label>
              {tab === 'CSV' && (
                <button
                  type="button"
                  data-testid="load-sample-csv-btn"
                  onClick={() => {
                    setRawText(SAMPLE_CSV);
                    setErrors([]);
                  }}
                  className="touch-target-control rounded-xl border border-brand-600 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-900"
                >
                  Load Sample CSV
                </button>
              )}
            </div>
            <input
              id="import-file"
              type="file"
              accept={tab === 'CSV' ? '.csv,text/csv' : '.json,application/json'}
              onChange={(e) => void handleFileChange(e)}
              className="block w-full text-sm text-ink-muted"
            />
            <textarea
              data-testid="import-raw-textarea"
              rows={8}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                tab === 'CSV'
                  ? REQUIRED_CSV_HEADERS.join(',')
                  : '{"title": {"en": "..."}, "subject": "...", "questions": [...]}'
              }
              className="w-full rounded-2xl border border-border-subtle bg-white p-3 font-mono text-xs text-ink"
            />
          </div>

          {errors.length > 0 && (
            <div
              role="alert"
              data-testid="import-errors"
              className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-sm text-cosmic-rose"
            >
              <p className="font-extrabold">Please fix these issues (nothing was saved):</p>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-xs font-semibold">
                {errors.map((err, i) => (
                  <li key={i}>
                    Line {err.line} ({err.field}): {err.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {statusMsg && (
            <p role="status" className="text-sm font-bold text-cosmic-teal">
              {statusMsg}
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <button
              type="button"
              data-testid="import-draft-btn"
              disabled={importing || !rawText.trim()}
              onClick={() => void runImport(false)}
              className="touch-target-answer rounded-2xl border-2 border-brand-700 bg-brand-50 px-5 py-3 text-sm font-extrabold text-brand-900 disabled:opacity-50"
            >
              Import as Draft
            </button>
            <button
              type="button"
              data-testid="import-publish-btn"
              disabled={importing || !rawText.trim()}
              onClick={() => void runImport(true)}
              className="touch-target-answer rounded-2xl bg-brand-700 px-5 py-3 text-sm font-extrabold text-white disabled:opacity-50"
            >
              {importing ? 'Importing...' : 'Import & Publish'}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

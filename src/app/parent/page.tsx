'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  addDoc,
  collection,
  getDocs,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { exportDeckJson } from '@/domain/importers';
import {
  AVATAR_CATALOG,
  DEFAULT_AVATAR_PRESET_ID,
  type AllowlistEntry,
  type AllowlistRole,
  type AvatarPresetId,
  type DeckDoc,
  type PublishedQuestionDoc,
} from '@/domain/schemas';
import { AuthGate } from '@/components/auth/AuthGate';
import { ParentPinModal } from '@/components/auth/ParentPinModal';
import { useApp } from '@/components/providers/AppProviders';
import { getClientDb } from '@/lib/firebase-client';
import { isValidPinFormat } from '@/lib/pin-crypto';

interface DeckWithId extends DeckDoc {
  id: string;
}

export default function ParentHubPage() {
  const {
    user,
    sessionRole,
    sessionEmail,
    learners,
    hasParentPin,
    isParentUnlocked,
    unlockParentArea,
    switchToKidMode,
    getIdToken,
    signOut,
  } = useApp();

  const [allowlist, setAllowlist] = useState<AllowlistEntry[]>([]);
  const [allowlistEmail, setAllowlistEmail] = useState('');
  const [allowlistRole, setAllowlistRole] = useState<AllowlistRole>('LEARNER');
  const [allowlistMsg, setAllowlistMsg] = useState<string | null>(null);

  const [childName, setChildName] = useState('');
  const [childLinkedEmail, setChildLinkedEmail] = useState('');
  const [childAvatar, setChildAvatar] = useState<AvatarPresetId>(DEFAULT_AVATAR_PRESET_ID);
  const [childMsg, setChildMsg] = useState<string | null>(null);

  const [newPin, setNewPin] = useState('');
  const [currentPin, setCurrentPin] = useState('');
  const [pinMsg, setPinMsg] = useState<string | null>(null);
  const [needPinNotice, setNeedPinNotice] = useState(false);

  const [decks, setDecks] = useState<DeckWithId[]>([]);
  const [deckActionMsg, setDeckActionMsg] = useState<string | null>(null);
  const [confirmDeleteDeckId, setConfirmDeleteDeckId] = useState<string | null>(null);

  const loadAllowlist = useCallback(async () => {
    if (!user || sessionRole !== 'PARENT_ADMIN') return;
    try {
      const token = await getIdToken();
      const res = await fetch('/api/admin/allowlist', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = (await res.json()) as { entries: AllowlistEntry[] };
        setAllowlist(data.entries);
      }
    } catch {
      // Offline or unreachable
    }
  }, [user, sessionRole, getIdToken]);

  useEffect(() => {
    void loadAllowlist();
  }, [loadAllowlist]);

  useEffect(() => {
    if (!user || sessionRole !== 'PARENT_ADMIN') return;
    const db = getClientDb();
    const unsub = onSnapshot(
      query(collection(db, 'decks'), orderBy('updatedAt', 'desc')),
      (snap) => {
        setDecks(snap.docs.map((d) => ({ id: d.id, ...(d.data() as DeckDoc) })));
      },
      () => {},
    );
    return () => unsub();
  }, [user, sessionRole]);

  const handleAddAllowlist = async (e: React.FormEvent) => {
    e.preventDefault();
    setAllowlistMsg(null);
    if (!allowlistEmail.trim()) return;
    try {
      const token = await getIdToken();
      const res = await fetch('/api/admin/allowlist', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'UPSERT',
          email: allowlistEmail.trim().toLowerCase(),
          role: allowlistRole,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAllowlistMsg(data.error ?? 'Could not update allowlist.');
        return;
      }
      setAllowlistEmail('');
      setAllowlistMsg('Family account saved.');
      await loadAllowlist();
    } catch {
      setAllowlistMsg('Network error updating allowlist.');
    }
  };

  const handleToggleAllowlist = async (entry: AllowlistEntry) => {
    setAllowlistMsg(null);
    try {
      const token = await getIdToken();
      const res = await fetch('/api/admin/allowlist', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: entry.enabled ? 'DISABLE' : 'UPSERT',
          email: entry.email,
          role: entry.role,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setAllowlistMsg(data.error ?? 'Could not update member status.');
        return;
      }
      setAllowlistMsg(entry.enabled ? 'Account disabled and tokens revoked.' : 'Account re-enabled.');
      await loadAllowlist();
    } catch {
      setAllowlistMsg('Network error updating member status.');
    }
  };

  const handleCreateChildProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setChildMsg(null);
    if (!childName.trim() || !user) return;
    try {
      const db = getClientDb();
      const normalizedEmail = childLinkedEmail.trim().toLowerCase();
      await addDoc(collection(db, 'learners'), {
        displayName: childName.trim(),
        ...(normalizedEmail ? { linkedEmail: normalizedEmail } : {}),
        linkedUid: null,
        managedByParentUid: user.uid,
        preferredLocale: 'en',
        avatarPresetId: childAvatar,
        unlockedAccentIds: [],
        active: true,
        createdAt: new Date().toISOString(),
      });
      setChildName('');
      setChildLinkedEmail('');
      setChildMsg('Child profile added!');
    } catch (err) {
      setChildMsg(err instanceof Error ? err.message : 'Failed to create child profile.');
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinMsg(null);
    if (!isValidPinFormat(newPin)) {
      setPinMsg('PIN must be 4 to 6 numeric digits.');
      return;
    }
    try {
      const token = await getIdToken();
      const res = await fetch('/api/parent-pin/set', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          newPin,
          ...(currentPin ? { currentPin } : {}),
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setPinMsg(data.error ?? 'Could not save PIN.');
        return;
      }
      setNewPin('');
      setCurrentPin('');
      setNeedPinNotice(false);
      setPinMsg('Parent PIN saved (cached offline for shared tablets).');
    } catch {
      setPinMsg('Network error saving Parent PIN.');
    }
  };

  const handleSwitchToKidMode = () => {
    if (!hasParentPin) {
      setNeedPinNotice(true);
      return;
    }
    switchToKidMode();
  };

  const handleExportDeckJson = async (deck: DeckWithId) => {
    setDeckActionMsg(null);
    try {
      const db = getClientDb();
      const subCol = deck.publishState === 'PUBLISHED' ? 'questions' : 'draftQuestions';
      const qSnap = await getDocs(collection(db, 'decks', deck.id, subCol));
      const questions = qSnap.docs
        .map((d) => d.data() as PublishedQuestionDoc)
        .sort((a, b) => a.orderIndex - b.orderIndex);
      const json = exportDeckJson({
        title: deck.title,
        subject: deck.subject,
        primaryLocale: deck.primaryLocale,
        defaultTimeLimitSec: deck.defaultTimeLimitSec,
        glossary: deck.glossary,
        questions,
      });
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${deck.id}-backup.json`;
      a.click();
      URL.revokeObjectURL(url);
      setDeckActionMsg(`Exported ${deck.title.en ?? deck.title.fil ?? deck.id} as JSON.`);
    } catch {
      setDeckActionMsg('Could not export deck right now.');
    }
  };

  const handleDeleteDeck = async (deckId: string) => {
    setDeckActionMsg(null);
    try {
      const token = await getIdToken();
      const res = await fetch(`/api/decks/${deckId}/delete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setDeckActionMsg(data.error ?? 'Could not delete deck.');
        return;
      }
      setDeckActionMsg('Deck deleted.');
    } catch {
      setDeckActionMsg('Network error deleting deck.');
    }
  };

  if (sessionRole === 'LEARNER') {
    return null;
  }

  const requiresPinUnlock = sessionRole === 'PARENT_ADMIN' && hasParentPin && !isParentUnlocked;

  return (
    <AuthGate>
      <div className="min-h-screen bg-canvas pb-16">
        <header className="border-b border-border-subtle bg-surface shadow-xs">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
            <div>
              <h1 className="text-2xl font-extrabold text-brand-900">Gialaxy Parent Hub</h1>
              <p className="text-sm text-ink-muted">Signed in as {sessionEmail}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/parent/progress"
                data-testid="nav-progress-link"
                className="touch-target-control inline-flex items-center rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-slate-50"
              >
                📊 Household Progress
              </Link>
              <button
                type="button"
                data-testid="switch-to-kid-mode-btn"
                onClick={handleSwitchToKidMode}
                className="touch-target-control rounded-xl bg-cosmic-teal px-4 py-2 text-sm font-extrabold text-white shadow-xs hover:opacity-95"
              >
                🚀 Switch to Kid Mode
              </button>
              <button
                type="button"
                onClick={() => void signOut()}
                className="touch-target-control rounded-xl border border-border-subtle bg-surface px-3.5 py-2 text-sm font-semibold text-ink-muted hover:bg-slate-50"
              >
                Sign out
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl space-y-6 px-4 pt-6 sm:px-6">
          {needPinNotice && (
            <div
              role="alert"
              data-testid="need-pin-notice"
              className="rounded-2xl border-2 border-amber-400 bg-amber-50 p-4 text-sm font-semibold text-amber-900"
            >
              Create a 4–6 digit Parent PIN below first so children on a shared tablet cannot wander back into the Parent Hub.
            </div>
          )}

          {/* Decks Management Section */}
          <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-extrabold text-brand-900">Study Decks</h2>
                <p className="text-sm text-ink-muted">
                  One deck powers both Star Cards and Cosmic Quiz. Drafts stay hidden from kids until published.
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <Link
                  href="/parent/decks/new"
                  data-testid="new-deck-link"
                  className="touch-target-control inline-flex items-center rounded-xl bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800"
                >
                  + New Manual Deck
                </Link>
                <Link
                  href="/parent/import"
                  data-testid="import-deck-link"
                  className="touch-target-control inline-flex items-center rounded-xl border-2 border-brand-700 bg-brand-50 px-4 py-2 text-sm font-bold text-brand-900 hover:bg-brand-100"
                >
                  ⬆ Import JSON / CSV
                </Link>
              </div>
            </div>

            {deckActionMsg && (
              <p role="status" className="mt-3 text-sm font-semibold text-cosmic-teal">
                {deckActionMsg}
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {decks.map((deck) => (
                <article
                  key={deck.id}
                  data-testid={`parent-deck-${deck.id}`}
                  className="flex flex-col justify-between rounded-2xl border border-border-subtle bg-canvas p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-xs font-bold text-brand-900">
                        {deck.subject}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                          deck.publishState === 'PUBLISHED'
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {deck.publishState === 'PUBLISHED'
                          ? `Published v${deck.deckVersion}`
                          : 'Draft (Hidden from kids)'}
                      </span>
                    </div>
                    <h3 className="mt-2 text-base font-extrabold text-ink">
                      {deck.title.en ?? deck.title.fil}
                    </h3>
                    {deck.title.fil && deck.title.en && (
                      <p className="text-xs text-ink-muted">{deck.title.fil}</p>
                    )}
                    <p className="mt-1 text-xs font-medium text-ink-muted">
                      {deck.questionCount} questions
                      {deck.hasUnpublishedChanges ? ' • Unsaved publish changes' : ''}
                    </p>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link
                      href={`/parent/decks/${deck.id}/edit`}
                      className="touch-target-control inline-flex items-center rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:bg-slate-50"
                    >
                      Edit Draft
                    </Link>
                    {deck.publishState === 'PUBLISHED' && (
                      <Link
                        href={`/study/${deck.id}/star-cards`}
                        className="touch-target-control inline-flex items-center rounded-xl border border-brand-600 bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-900 hover:bg-brand-100"
                      >
                        Preview
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleExportDeckJson(deck)}
                      className="touch-target-control rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:bg-slate-50"
                    >
                      Export JSON
                    </button>
                    {confirmDeleteDeckId === deck.id ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteDeckId(null);
                            void handleDeleteDeck(deck.id);
                          }}
                          className="touch-target-control rounded-xl bg-cosmic-rose px-3 py-1.5 text-xs font-extrabold text-white hover:opacity-95"
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDeckId(null)}
                          className="touch-target-control rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-bold text-ink hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteDeckId(deck.id)}
                        className="touch-target-control rounded-xl border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-bold text-cosmic-rose hover:bg-rose-100"
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Shared-Tablet Child Profiles */}
            <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-extrabold text-brand-900">Child Profiles</h2>
              <p className="mt-1 text-sm text-ink-muted">
                Add one-tap shared-tablet profiles (optionally linked to a child&apos;s Google email).
              </p>

              <form onSubmit={handleCreateChildProfile} className="mt-4 space-y-3">
                <div>
                  <label htmlFor="child-name" className="block text-sm font-semibold text-ink">
                    Child Display Name
                  </label>
                  <input
                    id="child-name"
                    data-testid="child-name-input"
                    type="text"
                    required
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="e.g. Maya"
                    className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="child-email" className="block text-sm font-semibold text-ink">
                    Optional Linked Google Email (for personal device)
                  </label>
                  <input
                    id="child-email"
                    data-testid="child-email-input"
                    type="email"
                    value={childLinkedEmail}
                    onChange={(e) => setChildLinkedEmail(e.target.value)}
                    placeholder="maya@example.com"
                    className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
                  />
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Starter Avatar</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {AVATAR_CATALOG.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        aria-pressed={childAvatar === av.id}
                        onClick={() => setChildAvatar(av.id)}
                        className={`touch-target-control rounded-xl border-2 px-3 py-1.5 text-sm font-semibold ${
                          childAvatar === av.id
                            ? 'border-brand-700 bg-brand-50 text-brand-900'
                            : 'border-border-subtle bg-white text-ink'
                        }`}
                      >
                        {av.symbol} {av.label}
                      </button>
                    ))}
                  </div>
                </div>

                {childMsg && (
                  <p role="status" className="text-sm font-semibold text-cosmic-teal">
                    {childMsg}
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="create-child-btn"
                  className="touch-target-control w-full rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
                >
                  Add Child Profile
                </button>
              </form>

              {learners.length > 0 && (
                <ul className="mt-5 space-y-2">
                  {learners.map((l) => {
                    const av = AVATAR_CATALOG.find((a) => a.id === l.avatarPresetId) ?? AVATAR_CATALOG[0]!;
                    return (
                      <li
                        key={l.id}
                        data-testid={`parent-learner-item-${l.displayName.toLowerCase()}`}
                        className="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas px-3 py-2.5 text-sm"
                      >
                        <span className="font-bold text-ink">
                          {av.symbol} {l.displayName}
                        </span>
                        <span className="text-xs text-ink-muted">
                          {l.linkedEmail ? `Linked: ${l.linkedEmail}` : 'Shared tablet profile'}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Parent PIN + Family Allowlist */}
            <div className="space-y-6">
              <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
                <h2 className="text-lg font-extrabold text-brand-900">
                  Shared-Tablet Parent PIN {hasParentPin ? '(Active)' : '(Not Set Yet)'}
                </h2>
                <p className="mt-1 text-sm text-ink-muted">
                  4–6 numeric digits cached locally so you can unlock the Parent Hub even offline.
                </p>
                <form onSubmit={handleSavePin} className="mt-4 space-y-3">
                  {hasParentPin && (
                    <div>
                      <label htmlFor="current-pin" className="block text-sm font-semibold text-ink">
                        Current PIN (optional within 5 min of Google sign-in)
                      </label>
                      <input
                        id="current-pin"
                        type="password"
                        inputMode="numeric"
                        maxLength={6}
                        value={currentPin}
                        onChange={(e) => setCurrentPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
                      />
                    </div>
                  )}
                  <div>
                    <label htmlFor="new-pin" className="block text-sm font-semibold text-ink">
                      New 4–6 Digit Parent PIN
                    </label>
                    <input
                      id="new-pin"
                      data-testid="new-pin-input"
                      type="password"
                      inputMode="numeric"
                      pattern="\d{4,6}"
                      maxLength={6}
                      required
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="e.g. 2468"
                      className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
                    />
                  </div>
                  {pinMsg && (
                    <p role="status" data-testid="pin-status-msg" className="text-sm font-semibold text-cosmic-teal">
                      {pinMsg}
                    </p>
                  )}
                  <button
                    type="submit"
                    data-testid="save-pin-btn"
                    className="touch-target-control w-full rounded-xl bg-brand-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-brand-800"
                  >
                    {hasParentPin ? 'Update Parent PIN' : 'Set Parent PIN'}
                  </button>
                </form>
              </section>

              <section className="rounded-3xl border border-border-subtle bg-surface p-5 shadow-sm sm:p-6">
                <h2 className="text-lg font-extrabold text-brand-900">Household Allowlist</h2>
                <p className="mt-1 text-sm text-ink-muted">
                  Only enabled Google accounts listed here can access Gialaxy.
                </p>

                <form onSubmit={handleAddAllowlist} className="mt-4 flex flex-col gap-2 sm:flex-row">
                  <input
                    type="email"
                    required
                    aria-label="Family Google email"
                    data-testid="allowlist-email-input"
                    value={allowlistEmail}
                    onChange={(e) => setAllowlistEmail(e.target.value)}
                    placeholder="family@example.com"
                    className="flex-1 rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm text-ink"
                  />
                  <select
                    aria-label="Household role"
                    data-testid="allowlist-role-select"
                    value={allowlistRole}
                    onChange={(e) => setAllowlistRole(e.target.value as AllowlistRole)}
                    className="rounded-xl border border-border-subtle bg-white px-3 py-2 text-sm font-semibold text-ink"
                  >
                    <option value="LEARNER">Learner</option>
                    <option value="PARENT_ADMIN">Parent Admin</option>
                  </select>
                  <button
                    type="submit"
                    data-testid="allowlist-add-btn"
                    className="touch-target-control rounded-xl bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800"
                  >
                    Add
                  </button>
                </form>

                {allowlistMsg && (
                  <p role="status" data-testid="allowlist-msg" className="mt-2 text-sm font-semibold text-cosmic-teal">
                    {allowlistMsg}
                  </p>
                )}

                <ul className="mt-4 space-y-2">
                  {allowlist.map((entry) => (
                    <li
                      key={entry.email}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-canvas px-3 py-2 text-sm"
                    >
                      <div>
                        <p className="font-bold text-ink">{entry.email}</p>
                        <p className="text-xs text-ink-muted">
                          {entry.role === 'PARENT_ADMIN' ? 'Parent Admin' : 'Learner'} •{' '}
                          {entry.enabled ? 'Enabled' : 'Disabled'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleToggleAllowlist(entry)}
                        className="touch-target-control rounded-xl border border-border-subtle bg-white px-3 py-1.5 text-xs font-bold text-ink hover:bg-slate-50"
                      >
                        {entry.enabled ? 'Disable' : 'Re-enable'}
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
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

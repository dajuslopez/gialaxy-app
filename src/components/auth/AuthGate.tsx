'use client';

import React, { useState } from 'react';
import { useApp } from '@/components/providers/AppProviders';

export function AuthGate({ children }: { children: React.ReactNode }) {
  const {
    user,
    authLoading,
    sessionRole,
    sessionError,
    blockedOutsider,
    signInWithGoogle,
    signInWithEmulatorTestAccount,
  } = useApp();

  const [signingIn, setSigningIn] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [e2eEmail, setE2eEmail] = useState('parent@family.test');

  const e2eAuthEnabled = process.env.NEXT_PUBLIC_GIALAXY_E2E_AUTH === 'true';

  if (authLoading) {
    return (
      <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-4 py-12">
        <div
          role="status"
          aria-live="polite"
          className="rounded-2xl border border-border-subtle bg-surface px-8 py-6 text-center shadow-sm"
        >
          <p className="text-lg font-semibold text-brand-900">Loading Gialaxy...</p>
          <p className="mt-1 text-sm text-ink-muted">Checking your family study account</p>
        </div>
      </main>
    );
  }

  if (user && sessionRole) {
    return <>{children}</>;
  }

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    setLocalError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Sign-in was cancelled or failed.');
    } finally {
      setSigningIn(false);
    }
  };

  const handleE2eSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!e2eEmail.trim()) return;
    setSigningIn(true);
    setLocalError(null);
    try {
      await signInWithEmulatorTestAccount(e2eEmail.trim());
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Test account sign-in failed.');
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 py-10">
      <section className="w-full rounded-3xl border border-border-subtle bg-surface p-6 shadow-md sm:p-8">
        <div className="text-center">
          <div
            aria-hidden="true"
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-100 text-3xl"
          >
            🪐
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-brand-900">Gialaxy</h1>
          <p className="mt-2 text-base text-ink-muted">
            Private bilingual English &amp; Filipino family study space
          </p>
        </div>

        {(blockedOutsider || sessionError || localError) && (
          <div
            role="alert"
            data-testid="auth-error-banner"
            className="mt-6 rounded-2xl border-2 border-rose-300 bg-rose-50 p-4 text-left text-sm text-cosmic-rose"
          >
            <p className="font-bold">
              {blockedOutsider ? 'Private Family App — Access Restricted' : 'Sign-In Notice'}
            </p>
            <p className="mt-1">{sessionError ?? localError}</p>
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn}
          className="touch-target-answer mt-6 flex w-full items-center justify-center gap-3 rounded-2xl bg-brand-700 px-5 py-3 text-base font-bold text-white shadow-sm transition hover:bg-brand-800 disabled:opacity-60"
        >
          <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
        </button>

        <p className="mt-4 text-center text-xs text-ink-muted">
          Invited household accounts only. Uninvited sign-ins are automatically blocked and removed.
        </p>

        {e2eAuthEnabled && (
          <form
            onSubmit={handleE2eSignIn}
            data-testid="e2e-auth-form"
            className="mt-6 rounded-2xl border border-dashed border-brand-600 bg-brand-50 p-4"
          >
            <p className="text-xs font-bold uppercase tracking-wide text-brand-800">
              Emulator Test Account Helper
            </p>
            <label htmlFor="e2e-email" className="mt-2 block text-sm font-medium text-ink">
              Test Email
            </label>
            <input
              id="e2e-email"
              data-testid="e2e-email-input"
              type="email"
              required
              value={e2eEmail}
              onChange={(e) => setE2eEmail(e.target.value)}
              className="mt-1 w-full rounded-xl border border-border-subtle bg-white px-3 py-2 text-base text-ink"
              placeholder="parent@family.test"
            />
            <button
              type="submit"
              data-testid="e2e-signin-button"
              disabled={signingIn}
              className="touch-target-control mt-3 w-full rounded-xl bg-cosmic-teal px-4 py-2 text-sm font-bold text-white hover:opacity-95 disabled:opacity-60"
            >
              Sign in with Emulator Account
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

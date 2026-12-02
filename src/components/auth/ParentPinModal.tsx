'use client';

import React, { useEffect, useState } from 'react';
import {
  createInitialPinCooldown,
  getRemainingCooldownMs,
  isPinLocked,
  isValidPinFormat,
  loadPinCooldownState,
  PIN_MAX_FAILURES,
  recordPinFailure,
  savePinCooldownState,
  verifyParentPin,
  type PinCooldownState,
} from '@/lib/pin-crypto';
import { useApp } from '@/components/providers/AppProviders';

interface ParentPinModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
}

export function ParentPinModal({ open, onClose, onUnlocked }: ParentPinModalProps) {
  const { householdConfig, signInWithGoogle, isOnline } = useApp();
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [cooldown, setCooldown] = useState<PinCooldownState>(() => loadPinCooldownState());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open) return;
    setCooldown(loadPinCooldownState());
    setPin('');
    setError(null);
    setNowMs(Date.now());
  }, [open]);

  useEffect(() => {
    if (!open || !isPinLocked(cooldown, nowMs)) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [open, cooldown, nowMs]);

  if (!open) return null;

  const locked = isPinLocked(cooldown, nowMs);
  const remainingMs = getRemainingCooldownMs(cooldown, nowMs);
  const remainingMin = Math.floor(remainingMs / 60_000);
  const remainingSec = Math.ceil((remainingMs % 60_000) / 1000) % 60;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (locked) return;

    if (!householdConfig?.pinHash || !householdConfig?.pinSalt) {
      // No PIN configured yet — let parent proceed to set one
      onUnlocked();
      return;
    }

    if (!isValidPinFormat(pin)) {
      setError('Enter your 4 to 6 digit Parent PIN.');
      return;
    }

    setVerifying(true);
    setError(null);
    try {
      const ok = await verifyParentPin(pin, householdConfig.pinHash, householdConfig.pinSalt);
      if (ok) {
        const clean = createInitialPinCooldown();
        setCooldown(clean);
        savePinCooldownState(clean);
        setPin('');
        onUnlocked();
      } else {
        const next = recordPinFailure(cooldown, Date.now());
        setCooldown(next);
        savePinCooldownState(next);
        setNowMs(Date.now());
        setPin('');
        if (isPinLocked(next, Date.now())) {
          setError('Too many wrong PIN attempts. Parent PIN is locked for 15 minutes.');
        } else {
          const left = PIN_MAX_FAILURES - next.failedAttempts;
          setError(`Wrong PIN. ${left} attempt${left === 1 ? '' : 's'} remaining before cooldown.`);
        }
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleForgotPinReauth = async () => {
    setError(null);
    try {
      await signInWithGoogle();
      const clean = createInitialPinCooldown();
      setCooldown(clean);
      savePinCooldownState(clean);
      onUnlocked();
    } catch {
      setError('Reconnect online and sign in with Google to reset a forgotten Parent PIN.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="parent-pin-modal-title"
      data-testid="parent-pin-modal"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4"
    >
      <div className="w-full max-w-sm rounded-3xl border border-border-subtle bg-surface p-6 shadow-xl">
        <h2 id="parent-pin-modal-title" className="text-xl font-bold text-brand-900">
          Enter Parent PIN
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Works offline on shared tablets to open the Parent Area.
        </p>

        {locked ? (
          <div
            role="alert"
            data-testid="pin-cooldown-banner"
            className="mt-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
          >
            <p className="font-bold">PIN temporarily paused</p>
            <p className="mt-1">
              Try again in {remainingMin}:{String(remainingSec).padStart(2, '0')}.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label htmlFor="parent-pin-input" className="block text-sm font-semibold text-ink">
                4–6 Digit PIN
              </label>
              <input
                id="parent-pin-input"
                data-testid="parent-pin-input"
                type="password"
                inputMode="numeric"
                pattern="\d{4,6}"
                maxLength={6}
                autoFocus
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                className="mt-1 w-full rounded-xl border-2 border-border-subtle bg-white px-4 py-3 text-center text-2xl tracking-[0.4em] text-ink"
                placeholder="••••"
              />
            </div>

            {error && (
              <p role="alert" data-testid="pin-error-text" className="text-sm font-semibold text-cosmic-rose">
                {error}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="touch-target-control flex-1 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-bold text-ink hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="parent-pin-submit"
                disabled={verifying || pin.length < 4}
                className="touch-target-control flex-1 rounded-xl bg-brand-700 px-4 py-2 text-sm font-bold text-white hover:bg-brand-800 disabled:opacity-60"
              >
                {verifying ? 'Checking...' : 'Unlock'}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 border-t border-border-subtle pt-4">
          <button
            type="button"
            onClick={handleForgotPinReauth}
            disabled={!isOnline}
            className="touch-target-control w-full rounded-xl px-3 py-2 text-sm font-semibold text-brand-700 underline hover:bg-brand-50 disabled:text-slate-400 disabled:no-underline"
          >
            {isOnline
              ? 'Forgot PIN? Re-verify with Google'
              : 'Go online to reset a forgotten PIN via Google'}
          </button>
        </div>
      </div>
    </div>
  );
}

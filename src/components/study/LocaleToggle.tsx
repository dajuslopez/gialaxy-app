'use client';

import React from 'react';
import type { Locale } from '@/domain/schemas';
import { useApp } from '@/components/providers/AppProviders';

interface LocaleToggleProps {
  onToggleInteraction?: () => void;
}

export function LocaleToggle({ onToggleInteraction }: LocaleToggleProps) {
  const { locale, setLocale } = useApp();

  const handleSelect = async (next: Locale) => {
    onToggleInteraction?.();
    if (next !== locale) {
      await setLocale(next);
    }
  };

  return (
    <div
      role="group"
      aria-label="Study language"
      data-testid="locale-toggle"
      className="inline-flex rounded-xl border border-border-subtle bg-surface p-1 shadow-xs"
    >
      <button
        type="button"
        data-testid="locale-en"
        aria-pressed={locale === 'en'}
        onClick={() => void handleSelect('en')}
        className={`touch-target-control rounded-lg px-3 py-1.5 text-sm font-bold ${
          locale === 'en'
            ? 'bg-brand-700 text-white shadow-xs'
            : 'text-ink-muted hover:bg-brand-50 hover:text-brand-900'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        data-testid="locale-fil"
        aria-pressed={locale === 'fil'}
        onClick={() => void handleSelect('fil')}
        className={`touch-target-control rounded-lg px-3 py-1.5 text-sm font-bold ${
          locale === 'fil'
            ? 'bg-brand-700 text-white shadow-xs'
            : 'text-ink-muted hover:bg-brand-50 hover:text-brand-900'
        }`}
      >
        FIL
      </button>
    </div>
  );
}

'use client';

import React from 'react';
import { resolveLocalizedText } from '@/domain/i18n';
import type { ChoiceOption, Locale } from '@/domain/schemas';

interface SingleChoiceCardProps {
  questionId: string;
  options: ReadonlyArray<ChoiceOption>;
  selectedOptionId: string | null;
  onSelect: (optionId: string) => void;
  activeLocale: Locale;
  primaryLocale: Locale;
  disabled?: boolean;
}

export function SingleChoiceCard({
  questionId,
  options,
  selectedOptionId,
  onSelect,
  activeLocale,
  primaryLocale,
  disabled = false,
}: SingleChoiceCardProps) {
  return (
    <div
      role="radiogroup"
      aria-label="Answer choices"
      data-testid={`single-choice-${questionId}`}
      className="space-y-3"
    >
      {options.map((option, idx) => {
        const isSelected = selectedOptionId === option.id;
        const resolved = resolveLocalizedText(option.text, activeLocale, primaryLocale);
        const letter = String.fromCharCode(65 + idx);
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            data-testid={`choice-option-${option.id}`}
            onClick={() => onSelect(option.id)}
            className={`touch-target-answer flex w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-left transition ${
              isSelected
                ? 'border-brand-700 bg-brand-50 text-brand-900 shadow-xs'
                : 'border-border-subtle bg-surface text-ink hover:border-brand-600'
            } disabled:cursor-not-allowed disabled:opacity-75`}
          >
            <span
              aria-hidden="true"
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                isSelected ? 'bg-brand-700 text-white' : 'bg-slate-100 text-ink-muted'
              }`}
            >
              {letter}
            </span>
            <span className="text-base font-semibold leading-snug">{resolved.text}</span>
          </button>
        );
      })}
    </div>
  );
}

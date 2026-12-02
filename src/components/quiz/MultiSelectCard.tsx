'use client';

import React from 'react';
import { resolveLocalizedText } from '@/domain/i18n';
import type { ChoiceOption, Locale } from '@/domain/schemas';

interface MultiSelectCardProps {
  questionId: string;
  options: ReadonlyArray<ChoiceOption>;
  selectedOptionIds: ReadonlyArray<string>;
  onChange: (nextSelectedIds: string[]) => void;
  activeLocale: Locale;
  primaryLocale: Locale;
  disabled?: boolean;
}

export function MultiSelectCard({
  questionId,
  options,
  selectedOptionIds,
  onChange,
  activeLocale,
  primaryLocale,
  disabled = false,
}: MultiSelectCardProps) {
  const toggleOption = (optionId: string) => {
    if (selectedOptionIds.includes(optionId)) {
      onChange(selectedOptionIds.filter((id) => id !== optionId));
    } else {
      onChange([...selectedOptionIds, optionId]);
    }
  };

  return (
    <div
      role="group"
      aria-label="Select all answers that apply"
      data-testid={`multi-select-${questionId}`}
      className="space-y-3"
    >
      {options.map((option) => {
        const isChecked = selectedOptionIds.includes(option.id);
        const resolved = resolveLocalizedText(option.text, activeLocale, primaryLocale);
        return (
          <button
            key={option.id}
            type="button"
            role="checkbox"
            aria-checked={isChecked}
            disabled={disabled}
            data-testid={`multi-option-${option.id}`}
            onClick={() => toggleOption(option.id)}
            className={`touch-target-answer flex w-full items-center gap-3.5 rounded-2xl border-2 px-4 py-3.5 text-left transition ${
              isChecked
                ? 'border-brand-700 bg-brand-50 text-brand-900 shadow-xs'
                : 'border-border-subtle bg-surface text-ink hover:border-brand-600'
            } disabled:cursor-not-allowed disabled:opacity-75`}
          >
            <span
              aria-hidden="true"
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-extrabold ${
                isChecked
                  ? 'border-brand-700 bg-brand-700 text-white'
                  : 'border-slate-400 bg-white text-transparent'
              }`}
            >
              ✓
            </span>
            <span className="text-base font-semibold leading-snug">{resolved.text}</span>
          </button>
        );
      })}
    </div>
  );
}

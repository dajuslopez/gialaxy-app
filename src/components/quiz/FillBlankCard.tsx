'use client';

import React from 'react';
import type { FillBlankSlot, GlossaryEntry, Locale } from '@/domain/schemas';
import { GlossaryText } from '@/components/study/GlossaryText';

interface FillBlankCardProps {
  questionId: string;
  promptText: string;
  blanks: ReadonlyArray<FillBlankSlot>;
  answersByBlankId: Record<string, string>;
  onChange: (nextAnswers: Record<string, string>) => void;
  deckGlossary: ReadonlyArray<GlossaryEntry>;
  activeLocale: Locale;
  primaryLocale: Locale;
  onGlossaryOpenChange?: (isOpen: boolean) => void;
  disabled?: boolean;
}

export function FillBlankCard({
  questionId,
  promptText,
  blanks,
  answersByBlankId,
  onChange,
  deckGlossary,
  activeLocale,
  primaryLocale,
  onGlossaryOpenChange,
  disabled = false,
}: FillBlankCardProps) {
  const validBlankIds = new Set(blanks.map((b) => b.id));

  const updateBlank = (blankId: string, value: string) => {
    onChange({
      ...answersByBlankId,
      [blankId]: value,
    });
  };

  return (
    <div data-testid={`fill-blank-${questionId}`} className="space-y-4">
      <div className="text-lg font-bold leading-relaxed text-ink">
        <GlossaryText
          text={promptText}
          deckGlossary={deckGlossary}
          activeLocale={activeLocale}
          primaryLocale={primaryLocale}
          onPopoverOpenChange={onGlossaryOpenChange}
          renderBlank={(blankId, idx) => {
            if (!validBlankIds.has(blankId)) {
              return <span key={idx}>______</span>;
            }
            const blankPosition = blanks.findIndex((b) => b.id === blankId) + 1;
            return (
              <input
                key={`${blankId}-${idx}`}
                type="text"
                autoComplete="off"
                disabled={disabled}
                aria-label={`Blank ${blankPosition}`}
                data-testid={`blank-input-${blankId}`}
                value={answersByBlankId[blankId] ?? ''}
                onChange={(e) => updateBlank(blankId, e.target.value)}
                placeholder={`Answer ${blankPosition}`}
                className="mx-1.5 my-1 inline-block min-w-[140px] max-w-full rounded-xl border-2 border-brand-600 bg-white px-3 py-1.5 text-base font-bold text-ink placeholder:font-normal placeholder:text-slate-400 focus:border-brand-800 disabled:bg-slate-100"
              />
            );
          }}
        />
      </div>
    </div>
  );
}

'use client';

import React from 'react';
import { resolveLocalizedText } from '@/domain/i18n';
import type { GlossaryEntry, Locale, PublishedQuestionDoc } from '@/domain/schemas';
import type { LearnerResponse } from '@/domain/scoring';
import { GlossaryText } from '@/components/study/GlossaryText';
import { FillBlankCard } from './FillBlankCard';
import { MultiSelectCard } from './MultiSelectCard';
import { PairMatchCard } from './PairMatchCard';
import { ReorderCard } from './ReorderCard';
import { SingleChoiceCard } from './SingleChoiceCard';

interface QuestionRendererProps {
  question: PublishedQuestionDoc;
  response: LearnerResponse;
  onChange: (nextResponse: LearnerResponse) => void;
  deckGlossary: ReadonlyArray<GlossaryEntry>;
  activeLocale: Locale;
  primaryLocale: Locale;
  onGlossaryOpenChange?: (isOpen: boolean) => void;
  disabled?: boolean;
}

export function createInitialResponse(question: PublishedQuestionDoc): LearnerResponse {
  switch (question.type) {
    case 'SINGLE_CHOICE':
      return { type: 'SINGLE_CHOICE', selectedOptionId: null };
    case 'MULTI_SELECT':
      return { type: 'MULTI_SELECT', selectedOptionIds: [] };
    case 'FILL_IN_BLANK':
      return { type: 'FILL_IN_BLANK', answersByBlankId: {} };
    case 'MATCH_DRAG_DROP':
      return { type: 'MATCH_DRAG_DROP', matchedRightByLeftPairId: {} };
    case 'REORDER_SEQUENCE': {
      // Deterministic non-canonical initial order so learner must actively order the items
      const ids = question.items.map((it) => it.itemId);
      let h = 0;
      for (let i = 0; i < question.id.length; i += 1) {
        h = (h * 31 + question.id.charCodeAt(i)) >>> 0;
      }
      for (let i = ids.length - 1; i > 0; i -= 1) {
        h = (h * 1664525 + 1013904223) >>> 0;
        const j = h % (i + 1);
        const tmp = ids[i];
        ids[i] = ids[j]!;
        ids[j] = tmp!;
      }
      if (ids.length >= 2 && ids.every((id, idx) => id === question.items[idx]?.itemId)) {
        const first = ids.shift()!;
        ids.push(first);
      }
      return { type: 'REORDER_SEQUENCE', orderedItemIds: ids };
    }
  }
}

export function QuestionRenderer({
  question,
  response,
  onChange,
  deckGlossary,
  activeLocale,
  primaryLocale,
  onGlossaryOpenChange,
  disabled = false,
}: QuestionRendererProps) {
  const promptResolved = resolveLocalizedText(question.prompt, activeLocale, primaryLocale);

  return (
    <div className="space-y-5">
      {promptResolved.fallbackBanner && (
        <div
          role="note"
          data-testid="missing-translation-banner"
          className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900"
        >
          {promptResolved.fallbackBanner}
        </div>
      )}

      {question.media && (
        <figure className="overflow-hidden rounded-2xl border border-border-subtle bg-slate-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={question.media.gcsPath}
            alt={question.media.alt}
            width={question.media.width}
            height={question.media.height}
            className="mx-auto max-h-72 w-auto object-contain"
          />
        </figure>
      )}

      {question.type !== 'FILL_IN_BLANK' && (
        <h2 className="text-lg font-extrabold leading-relaxed text-ink sm:text-xl">
          <GlossaryText
            text={promptResolved.text}
            deckGlossary={deckGlossary}
            activeLocale={activeLocale}
            primaryLocale={primaryLocale}
            onPopoverOpenChange={onGlossaryOpenChange}
          />
        </h2>
      )}

      {question.type === 'SINGLE_CHOICE' && response.type === 'SINGLE_CHOICE' && (
        <SingleChoiceCard
          questionId={question.id}
          options={question.options}
          selectedOptionId={response.selectedOptionId}
          onSelect={(selectedOptionId) =>
            onChange({ type: 'SINGLE_CHOICE', selectedOptionId })
          }
          activeLocale={activeLocale}
          primaryLocale={primaryLocale}
          disabled={disabled}
        />
      )}

      {question.type === 'MULTI_SELECT' && response.type === 'MULTI_SELECT' && (
        <MultiSelectCard
          questionId={question.id}
          options={question.options}
          selectedOptionIds={response.selectedOptionIds}
          onChange={(selectedOptionIds) =>
            onChange({ type: 'MULTI_SELECT', selectedOptionIds })
          }
          activeLocale={activeLocale}
          primaryLocale={primaryLocale}
          disabled={disabled}
        />
      )}

      {question.type === 'FILL_IN_BLANK' && response.type === 'FILL_IN_BLANK' && (
        <FillBlankCard
          questionId={question.id}
          promptText={promptResolved.text}
          blanks={question.blanks}
          answersByBlankId={response.answersByBlankId}
          onChange={(answersByBlankId) =>
            onChange({ type: 'FILL_IN_BLANK', answersByBlankId })
          }
          deckGlossary={deckGlossary}
          activeLocale={activeLocale}
          primaryLocale={primaryLocale}
          onGlossaryOpenChange={onGlossaryOpenChange}
          disabled={disabled}
        />
      )}

      {question.type === 'MATCH_DRAG_DROP' && response.type === 'MATCH_DRAG_DROP' && (
        <PairMatchCard
          questionId={question.id}
          pairs={question.pairs}
          matchedRightByLeftPairId={response.matchedRightByLeftPairId}
          onChange={(matchedRightByLeftPairId) =>
            onChange({ type: 'MATCH_DRAG_DROP', matchedRightByLeftPairId })
          }
          activeLocale={activeLocale}
          primaryLocale={primaryLocale}
          disabled={disabled}
        />
      )}

      {question.type === 'REORDER_SEQUENCE' && response.type === 'REORDER_SEQUENCE' && (
        <ReorderCard
          questionId={question.id}
          directionLabel={question.directionLabel}
          items={question.items}
          orderedItemIds={response.orderedItemIds}
          onChange={(orderedItemIds) =>
            onChange({ type: 'REORDER_SEQUENCE', orderedItemIds })
          }
          activeLocale={activeLocale}
          primaryLocale={primaryLocale}
          disabled={disabled}
        />
      )}
    </div>
  );
}

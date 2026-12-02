'use client';

import React, { useMemo, useState } from 'react';
import { mergeDeckGlossary, tokenizeGlossaryText } from '@/domain/glossary';
import { resolveLocalizedText, UI_STRINGS } from '@/domain/i18n';
import type { GlossaryEntry, Locale } from '@/domain/schemas';

interface GlossaryTextProps {
  text: string;
  deckGlossary?: ReadonlyArray<GlossaryEntry>;
  activeLocale: Locale;
  primaryLocale?: Locale;
  onPopoverOpenChange?: (isOpen: boolean) => void;
  renderBlank?: (blankId: string, index: number) => React.ReactNode;
  className?: string;
}

/**
 * Renders prompts and explanations with XSS-safe clickable glossary highlights.
 * Never used inside answer buttons; opening a word definition pauses opt-in quiz timers.
 */
export function GlossaryText({
  text,
  deckGlossary = [],
  activeLocale,
  primaryLocale = 'en',
  onPopoverOpenChange,
  renderBlank,
  className = '',
}: GlossaryTextProps) {
  const [selectedEntry, setSelectedEntry] = useState<GlossaryEntry | null>(null);
  const strings = UI_STRINGS[activeLocale];

  const mergedGlossary = useMemo(() => mergeDeckGlossary(deckGlossary), [deckGlossary]);
  const tokens = useMemo(
    () => tokenizeGlossaryText(text, mergedGlossary),
    [text, mergedGlossary],
  );

  const openEntry = (entry: GlossaryEntry) => {
    setSelectedEntry(entry);
    onPopoverOpenChange?.(true);
  };

  const closeEntry = () => {
    setSelectedEntry(null);
    onPopoverOpenChange?.(false);
  };

  const resolvedDef = selectedEntry
    ? resolveLocalizedText(selectedEntry.definition, activeLocale, primaryLocale)
    : null;

  return (
    <span className={className}>
      {tokens.map((token, idx) => {
        if (token.type === 'text') {
          return <React.Fragment key={idx}>{token.value}</React.Fragment>;
        }
        if (token.type === 'blank') {
          if (renderBlank) {
            return <React.Fragment key={idx}>{renderBlank(token.blankId, idx)}</React.Fragment>;
          }
          return <React.Fragment key={idx}>______</React.Fragment>;
        }
        return (
          <button
            key={idx}
            type="button"
            data-testid={`glossary-term-${token.entry.term.toLowerCase()}`}
            onClick={(e) => {
              e.stopPropagation();
              openEntry(token.entry);
            }}
            className="inline min-h-0 cursor-pointer rounded border-b-2 border-dotted border-cosmic-teal bg-teal-50/70 px-1 py-0.5 font-semibold text-teal-900 underline-offset-2 hover:bg-teal-100"
          >
            {token.value}
          </button>
        );
      })}

      {selectedEntry && resolvedDef && (
        <span
          role="dialog"
          aria-label={strings.glossaryLabel}
          data-testid="glossary-popover"
          onClick={(e) => e.stopPropagation()}
          className="mt-3 block rounded-2xl border-2 border-cosmic-teal bg-teal-50 p-4 text-left text-sm text-ink shadow-sm"
        >
          <span className="flex items-start justify-between gap-3">
            <span>
              <span className="block text-xs font-bold uppercase tracking-wide text-cosmic-teal">
                {strings.glossaryLabel}
              </span>
              <span className="mt-0.5 block text-base font-extrabold text-brand-900">
                {selectedEntry.term}
              </span>
              <span className="mt-1 block text-sm text-ink">{resolvedDef.text}</span>
            </span>
            <button
              type="button"
              data-testid="glossary-close"
              onClick={(e) => {
                e.stopPropagation();
                closeEntry();
              }}
              className="touch-target-control shrink-0 rounded-xl border border-teal-700 bg-white px-3 py-1 text-xs font-bold text-teal-900 hover:bg-teal-100"
            >
              {strings.close}
            </button>
          </span>
        </span>
      )}
    </span>
  );
}

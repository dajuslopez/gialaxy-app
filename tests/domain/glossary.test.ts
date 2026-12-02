import { describe, expect, it } from 'vitest';
import {
  mergeDeckGlossary,
  STARTER_GLOSSARY,
  tokenizeGlossaryText,
} from '@/domain/glossary';
import type { GlossaryEntry } from '@/domain/schemas';

describe('glossary.ts — precedence, word boundaries, XSS safety & blank skipping', () => {
  it('lets deck glossary entries override starter glossary on case-insensitive term match', () => {
    const custom: GlossaryEntry = {
      term: 'Photosynthesis',
      aliases: ['plant food making'],
      definition: { en: 'Custom deck definition' },
      source: 'MANUAL',
    };
    const merged = mergeDeckGlossary([custom], STARTER_GLOSSARY);
    const entry = merged.find((e) => e.term.toLowerCase() === 'photosynthesis');
    expect(entry?.definition.en).toBe('Custom deck definition');
    expect(entry?.source).toBe('MANUAL');
  });

  it('performs longest-match word-boundary tokenization and skips {{blankId}} placeholders', () => {
    const glossary: GlossaryEntry[] = [
      {
        term: 'water',
        aliases: [],
        definition: { en: 'Liquid H2O' },
        source: 'MANUAL',
      },
      {
        term: 'water vapor',
        aliases: [],
        definition: { en: 'Water in gas form' },
        source: 'MANUAL',
      },
    ];

    const tokens = tokenizeGlossaryText(
      'Hot {{water}} turns into water vapor, not watermelon.',
      glossary,
    );

    expect(tokens.some((t) => t.type === 'blank' && t.blankId === 'water')).toBe(true);
    const termTokens = tokens.filter((t) => t.type === 'term');
    expect(termTokens).toHaveLength(1);
    expect(termTokens[0]?.type === 'term' && termTokens[0].value).toBe('water vapor');
    // "watermelon" must NOT match "water"
    expect(tokens.some((t) => t.type === 'text' && t.value.includes('watermelon'))).toBe(true);
  });

  it('keeps arbitrary HTML strings as plain inert text tokens (XSS-safe)', () => {
    const tokens = tokenizeGlossaryText('<script>alert(1)</script> volcano', STARTER_GLOSSARY);
    expect(tokens[0]).toEqual({ type: 'text', value: '<script>alert(1)</script> ' });
    expect(tokens[1]?.type).toBe('term');
    expect(tokenizeGlossaryText('', STARTER_GLOSSARY)).toEqual([]);
    expect(tokenizeGlossaryText('Plain sentence', [])).toEqual([
      { type: 'text', value: 'Plain sentence' },
    ]);
  });
});

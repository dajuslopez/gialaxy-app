import { describe, expect, it } from 'vitest';
import { DeckDocSchema, PublishedQuestionDocSchema } from '@/domain/schemas';
import { STARTER_DECK_BUNDLES } from '@/domain/starter-decks';

describe('starter-decks.ts — two bilingual PUBLISHED starter decks', () => {
  it('validates both starter decks and all questions against strict Zod schemas', () => {
    expect(STARTER_DECK_BUNDLES).toHaveLength(2);

    const coveredTypes = new Set<string>();

    for (const bundle of STARTER_DECK_BUNDLES) {
      const parsedDeck = DeckDocSchema.parse(bundle.deck);
      expect(parsedDeck.publishState).toBe('PUBLISHED');
      expect(parsedDeck.title.en).toBeTruthy();
      expect(parsedDeck.title.fil).toBeTruthy();
      expect(parsedDeck.glossary.length).toBeGreaterThanOrEqual(1);
      expect(parsedDeck.questionCount).toBe(bundle.questions.length);

      for (const q of bundle.questions) {
        const parsedQ = PublishedQuestionDocSchema.parse(q);
        coveredTypes.add(parsedQ.type);
        expect(parsedQ.prompt.en).toBeTruthy();
        expect(parsedQ.prompt.fil).toBeTruthy();
        expect(parsedQ.subtleHint?.en).toBeTruthy();
        expect(parsedQ.explanation?.en).toBeTruthy();

        if (parsedQ.type === 'SINGLE_CHOICE' || parsedQ.type === 'MULTI_SELECT') {
          const distractors = parsedQ.options.filter((o) => !o.isCorrect);
          expect(distractors.every((d) => Boolean(d.distractorExplanation?.en))).toBe(true);
        }
      }
    }

    expect(coveredTypes).toEqual(
      new Set([
        'SINGLE_CHOICE',
        'MULTI_SELECT',
        'FILL_IN_BLANK',
        'MATCH_DRAG_DROP',
        'REORDER_SEQUENCE',
      ]),
    );
  });
});

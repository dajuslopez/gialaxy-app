import { describe, expect, it } from 'vitest';
import {
  filterActiveSrsCards,
  fsrsCardToSrsCardDoc,
  isCardDue,
  LEECH_LAPSE_THRESHOLD,
  makeSrsCardId,
  mergeNewerSrsCard,
  scheduleFirstPass,
  SRS_POLICY_VERSION,
  srsCardDocToFsrsCard,
} from '@/domain/fsrs';

describe('fsrs.ts — ts-fsrs@^5 mapping, leeches, orphan pruning & monotonic merge', () => {
  it('generates standard and ::pair:: card IDs and schedules first-pass recall', () => {
    expect(makeSrsCardId('deck1', 'q1')).toBe('deck1__q1');
    expect(makeSrsCardId('deck1', 'q2', 'p1')).toBe('deck1__q2::pair::p1');

    const now = new Date('2026-12-01T08:00:00.000Z');
    const cardDoc = scheduleFirstPass(
      null,
      { cardId: 'deck1__q1', deckId: 'deck1', questionId: 'q1' },
      'GOT_IT',
      now,
    );

    expect(cardDoc.srsPolicyVersion).toBe(SRS_POLICY_VERSION);
    expect(cardDoc.reps).toBe(1);
    expect(cardDoc.lapses).toBe(0);
    expect(cardDoc.isLeech).toBe(false);
    expect(cardDoc.lastReview).toBe(now.toISOString());
    expect(new Date(cardDoc.due).getTime()).toBeGreaterThan(now.getTime());

    // Bijective round-trip preserves learningSteps & pairId
    const withPair = scheduleFirstPass(
      null,
      { cardId: 'deck1__q2::pair::p1', deckId: 'deck1', questionId: 'q2', pairId: 'p1' },
      'NEEDS_REVIEW',
      now,
    );
    const fsrsCard = srsCardDocToFsrsCard(withPair);
    const backToDoc = fsrsCardToSrsCardDoc(
      { cardId: withPair.cardId, deckId: 'deck1', questionId: 'q2', pairId: 'p1' },
      fsrsCard,
    );
    expect(backToDoc).toEqual(withPair);
  });

  it('flags isLeech when lapses reach 6 and computes due status including unstudied cards', () => {
    const now = new Date('2026-12-01T08:00:00.000Z');
    expect(isCardDue(undefined, now)).toBe(true);

    let current = scheduleFirstPass(
      null,
      { cardId: 'deck1__q1', deckId: 'deck1', questionId: 'q1' },
      'GOT_IT',
      now,
    );
    expect(isCardDue(current, now)).toBe(false);

    // Trigger 6 review lapses
    for (let i = 1; i <= LEECH_LAPSE_THRESHOLD; i += 1) {
      const reviewDate = new Date(current.due);
      current = scheduleFirstPass(
        current,
        { cardId: 'deck1__q1', deckId: 'deck1', questionId: 'q1' },
        'NEEDS_REVIEW',
        reviewDate,
      );
      if (i < LEECH_LAPSE_THRESHOLD) {
        current = scheduleFirstPass(
          current,
          { cardId: 'deck1__q1', deckId: 'deck1', questionId: 'q1' },
          'GOT_IT',
          new Date(new Date(current.due).getTime() + 1000),
        );
      }
    }

    expect(current.lapses).toBeGreaterThanOrEqual(LEECH_LAPSE_THRESHOLD);
    expect(current.isLeech).toBe(true);
    expect(isCardDue(current, new Date('2030-01-01T00:00:00.000Z'))).toBe(true);
  });

  it('filters deleted orphan cards and merges by higher lastReview timestamp', () => {
    const t1 = new Date('2026-12-01T08:00:00.000Z');
    const t2 = new Date('2026-12-02T08:00:00.000Z');
    const older = scheduleFirstPass(
      null,
      { cardId: 'd__q1', deckId: 'd', questionId: 'q1' },
      'GOT_IT',
      t1,
    );
    const newer = scheduleFirstPass(
      older,
      { cardId: 'd__q1', deckId: 'd', questionId: 'q1' },
      'GOT_IT',
      t2,
    );
    const orphan = scheduleFirstPass(
      null,
      { cardId: 'd__deleted', deckId: 'd', questionId: 'deleted' },
      'GOT_IT',
      t1,
    );

    expect(filterActiveSrsCards([older, orphan], new Set(['d__q1']))).toEqual([older]);
    expect(mergeNewerSrsCard(older, newer)).toEqual(newer);
    expect(mergeNewerSrsCard(newer, older)).toEqual(newer);
    expect(mergeNewerSrsCard(undefined, older)).toEqual(older);
    expect(mergeNewerSrsCard(older, undefined)).toEqual(older);
    expect(
      mergeNewerSrsCard(
        { ...older, lastReview: undefined, reps: 2 },
        { ...older, lastReview: undefined, reps: 1 },
      )?.reps,
    ).toBe(2);
    expect(
      mergeNewerSrsCard(
        { ...older, lastReview: undefined, reps: 1 },
        { ...older, lastReview: undefined, reps: 3 },
      )?.reps,
    ).toBe(3);
  });
});

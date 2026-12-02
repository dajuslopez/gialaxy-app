import { describe, expect, it } from 'vitest';
import type { PublishedQuestionDoc } from '@/domain/schemas';
import {
  computeAcademicAccuracy,
  computeCosmicPoints,
  gradeQuestion,
  normalizeBlankAnswer,
} from '@/domain/scoring';

const singleChoiceQ: PublishedQuestionDoc = {
  id: 'q1',
  type: 'SINGLE_CHOICE',
  orderIndex: 0,
  weight: 1,
  prompt: { en: '2 + 2 = ?' },
  reviewFlags: [],
  options: [
    { id: 'a', text: { en: '4' }, isCorrect: true },
    { id: 'b', text: { en: '5' }, isCorrect: false },
  ],
};

const multiSelectQ: PublishedQuestionDoc = {
  id: 'q2',
  type: 'MULTI_SELECT',
  orderIndex: 1,
  weight: 2,
  prompt: { en: 'Pick mammals' },
  reviewFlags: [],
  options: [
    { id: 'a', text: { en: 'Dog' }, isCorrect: true },
    { id: 'b', text: { en: 'Cat' }, isCorrect: true },
    { id: 'c', text: { en: 'Frog' }, isCorrect: false },
  ],
};

const fillBlankQ: PublishedQuestionDoc = {
  id: 'q3',
  type: 'FILL_IN_BLANK',
  subType: 'TEXT_SINGLE',
  orderIndex: 2,
  weight: 1,
  prompt: { en: '{{b1}} is in {{b2}}.' },
  reviewFlags: [],
  blanks: [
    { id: 'b1', acceptedAnswers: { en: ['Café'], fil: ['Kapé'] } },
    { id: 'b2', acceptedAnswers: { shared: ['Quezon City'] } },
  ],
};

const pairMatchQ: PublishedQuestionDoc = {
  id: 'q4',
  type: 'MATCH_DRAG_DROP',
  variant: 'PAIR_MATCH',
  orderIndex: 3,
  weight: 1,
  prompt: { en: 'Match islands' },
  reviewFlags: [],
  pairs: [
    { pairId: 'p1', left: { en: 'Luzon' }, right: { en: 'North' } },
    { pairId: 'p2', left: { en: 'Mindanao' }, right: { en: 'South' } },
  ],
};

const reorderExactQ: PublishedQuestionDoc = {
  id: 'q5',
  type: 'REORDER_SEQUENCE',
  orderIndex: 4,
  weight: 1,
  prompt: { en: 'Order steps' },
  directionLabel: { en: 'First to last' },
  scoringMode: 'EXACT',
  reviewFlags: [],
  items: [
    { itemId: 'i1', text: { en: 'One' } },
    { itemId: 'i2', text: { en: 'Two' } },
    { itemId: 'i3', text: { en: 'Three' } },
  ],
};

const reorderPositionalQ: PublishedQuestionDoc = {
  ...reorderExactQ,
  id: 'q6',
  scoringMode: 'POSITIONAL',
};

describe('scoring.ts — Core 4 grading, accuracy isolation & Cosmic Quiz points', () => {
  it('normalizes accents, whitespace, and casing for fill-in-the-blank answers', () => {
    expect(normalizeBlankAnswer('  Café   del  Mar  ')).toBe('cafe del mar');
    expect(normalizeBlankAnswer('MAYNILA')).toBe('maynila');
  });

  it('grades all 5 Core 4 question types accurately', () => {
    expect(gradeQuestion(singleChoiceQ, { type: 'SINGLE_CHOICE', selectedOptionId: 'a' })).toBe(1);
    expect(gradeQuestion(singleChoiceQ, { type: 'SINGLE_CHOICE', selectedOptionId: 'b' })).toBe(0);
    expect(gradeQuestion(singleChoiceQ, { type: 'SINGLE_CHOICE', selectedOptionId: null })).toBe(0);

    // Multi-select net partial credit: max(0, (hits - wrong) / |C|)
    expect(
      gradeQuestion(multiSelectQ, { type: 'MULTI_SELECT', selectedOptionIds: ['a', 'b'] }),
    ).toBe(1);
    expect(
      gradeQuestion(multiSelectQ, { type: 'MULTI_SELECT', selectedOptionIds: ['a', 'a'] }),
    ).toBe(0.5);
    expect(
      gradeQuestion(multiSelectQ, { type: 'MULTI_SELECT', selectedOptionIds: ['a', 'c'] }),
    ).toBe(0);
    expect(
      gradeQuestion(multiSelectQ, { type: 'MULTI_SELECT', selectedOptionIds: ['c'] }),
    ).toBe(0);

    // Fill-in-blank
    expect(
      gradeQuestion(fillBlankQ, {
        type: 'FILL_IN_BLANK',
        answersByBlankId: { b1: 'cafe', b2: '  quezon   city ' },
      }),
    ).toBe(1);
    expect(
      gradeQuestion(fillBlankQ, {
        type: 'FILL_IN_BLANK',
        answersByBlankId: { b1: 'kape', b2: '' },
      }),
    ).toBe(0.5);

    // Pair match
    expect(
      gradeQuestion(pairMatchQ, {
        type: 'MATCH_DRAG_DROP',
        matchedRightByLeftPairId: { p1: 'p1', p2: 'p1' },
      }),
    ).toBe(0.5);

    // Reorder EXACT vs POSITIONAL
    expect(
      gradeQuestion(reorderExactQ, {
        type: 'REORDER_SEQUENCE',
        orderedItemIds: ['i1', 'i2', 'i3'],
      }),
    ).toBe(1);
    expect(
      gradeQuestion(reorderExactQ, {
        type: 'REORDER_SEQUENCE',
        orderedItemIds: ['i1', 'i3', 'i2'],
      }),
    ).toBe(0);
    expect(
      gradeQuestion(reorderExactQ, {
        type: 'REORDER_SEQUENCE',
        orderedItemIds: ['i1', 'i2'],
      }),
    ).toBe(0);
    expect(
      gradeQuestion(reorderPositionalQ, {
        type: 'REORDER_SEQUENCE',
        orderedItemIds: ['i1', 'i3', 'i2'],
      }),
    ).toBeCloseTo(1 / 3, 5);

    expect(() =>
      gradeQuestion(singleChoiceQ, { type: 'MULTI_SELECT', selectedOptionIds: [] }),
    ).toThrow(/does not match/);
  });

  it('computes weighted Academic Accuracy strictly from Attempt #1 credits', () => {
    expect(computeAcademicAccuracy([])).toBe(0);
    expect(computeAcademicAccuracy([{ credit: 1, weight: 2 }, { credit: 0.5, weight: 2 }])).toBe(75);
    expect(computeAcademicAccuracy([{ credit: 1 }, { credit: 0 }, { credit: 1 }])).toBe(66.67);
    expect(() => computeAcademicAccuracy([{ credit: 1, weight: 0 }])).toThrow(/greater than 0/);
  });

  it('computes Cosmic Quiz Game Points with untimed default, SOFT_ALLOW_LATE grace/decay, and streak cap', () => {
    // Untimed default: S_speed = 0, streak starts at 1 (no bonus until k >= 2)
    const untimed1 = computeCosmicPoints({
      credit: 1,
      timerMode: 'OFF',
      activeTimeSec: 1,
      previousStreak: 0,
    });
    expect(untimed1).toEqual({
      basePoints: 600,
      speedPoints: 0,
      streakPoints: 0,
      totalPoints: 600,
      nextStreak: 1,
    });

    // Within 2.0s grace on SOFT_ALLOW_LATE + streak k = 2
    const timedGrace = computeCosmicPoints({
      credit: 1,
      timerMode: 'SOFT_ALLOW_LATE',
      activeTimeSec: 1.5,
      timeLimitSec: 30,
      previousStreak: 1,
    });
    expect(timedGrace).toEqual({
      basePoints: 600,
      speedPoints: 400,
      streakPoints: 100,
      totalPoints: 1100,
      nextStreak: 2,
    });

    // Mid-window decay: T_eff = 22s, g = 2s, t = 12s -> 50% of 400 = 200; streak k = 5 capped at 300
    const timedMid = computeCosmicPoints({
      credit: 1,
      timerMode: 'SOFT_ALLOW_LATE',
      activeTimeSec: 12,
      timeLimitSec: 22,
      previousStreak: 4,
    });
    expect(timedMid).toEqual({
      basePoints: 600,
      speedPoints: 200,
      streakPoints: 300,
      totalPoints: 1100,
      nextStreak: 5,
    });

    // Late answer accepted with S_speed = 0
    const timedLate = computeCosmicPoints({
      credit: 1,
      timerMode: 'SOFT_ALLOW_LATE',
      activeTimeSec: 45,
      deckDefaultTimeLimitSec: 30,
      previousStreak: 2,
    });
    expect(timedLate.speedPoints).toBe(0);
    expect(timedLate.streakPoints).toBe(200);

    // Partial credit resets streak and yields 0 speed/streak bonus
    const partial = computeCosmicPoints({
      credit: 0.5,
      timerMode: 'SOFT_ALLOW_LATE',
      activeTimeSec: 1,
      previousStreak: 3,
    });
    expect(partial).toEqual({
      basePoints: 300,
      speedPoints: 0,
      streakPoints: 0,
      totalPoints: 300,
      nextStreak: 0,
    });

    // T_eff <= 2.0s throws
    expect(() =>
      computeCosmicPoints({
        credit: 1,
        timerMode: 'SOFT_ALLOW_LATE',
        activeTimeSec: 1,
        timeLimitSec: 2,
        previousStreak: 0,
      }),
    ).toThrow(/must be greater than 2/);
  });
});

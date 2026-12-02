import { describe, expect, it } from 'vitest';
import {
  ACCENT_COSTS,
  AVATAR_CATALOG,
  AVATAR_PRESET_IDS,
  DeckDocSchema,
  DEFAULT_AVATAR_PRESET_ID,
  LearnerDocSchema,
  LocalizedTextSchema,
  PublishedQuestionDocSchema,
  QuestionDocSchema,
} from '@/domain/schemas';

describe('schemas.ts — Core 4 Zod schemas & catalogs', () => {
  it('validates LocalizedText requiring at least one non-empty locale', () => {
    expect(LocalizedTextSchema.safeParse({ en: 'Hello' }).success).toBe(true);
    expect(LocalizedTextSchema.safeParse({ fil: 'Kumusta' }).success).toBe(true);
    expect(LocalizedTextSchema.safeParse({ en: '   ', fil: '' }).success).toBe(false);
    expect(LocalizedTextSchema.safeParse({}).success).toBe(false);
  });

  it('enforces SINGLE_CHOICE has exactly 1 correct option and MULTI_SELECT has >= 1', () => {
    const base = {
      id: 'q1',
      orderIndex: 0,
      weight: 1,
      prompt: { en: 'Pick one' },
      reviewFlags: [],
    };

    expect(
      QuestionDocSchema.safeParse({
        ...base,
        type: 'SINGLE_CHOICE',
        options: [
          { id: 'a', text: { en: 'A' }, isCorrect: true },
          { id: 'b', text: { en: 'B' }, isCorrect: false },
        ],
      }).success,
    ).toBe(true);

    expect(
      QuestionDocSchema.safeParse({
        ...base,
        type: 'SINGLE_CHOICE',
        options: [
          { id: 'a', text: { en: 'A' }, isCorrect: true },
          { id: 'b', text: { en: 'B' }, isCorrect: true },
        ],
      }).success,
    ).toBe(false);

    expect(
      QuestionDocSchema.safeParse({
        ...base,
        type: 'MULTI_SELECT',
        options: [
          { id: 'a', text: { en: 'A' }, isCorrect: false },
          { id: 'b', text: { en: 'B' }, isCorrect: false },
        ],
      }).success,
    ).toBe(false);

    expect(
      QuestionDocSchema.safeParse({
        ...base,
        type: 'MULTI_SELECT',
        options: [
          { id: 'a', text: { en: 'A' }, isCorrect: true },
          { id: 'b', text: { en: 'B' }, isCorrect: true },
        ],
      }).success,
    ).toBe(true);
  });

  it('enforces FILL_IN_BLANK markers across populated en/fil prompts and unique blank IDs', () => {
    const valid = QuestionDocSchema.safeParse({
      id: 'q-fib',
      type: 'FILL_IN_BLANK',
      subType: 'TEXT_SINGLE',
      orderIndex: 1,
      prompt: { en: 'The capital is {{b1}}.', fil: 'Ang kabisera ay {{b1}}.' },
      blanks: [{ id: 'b1', acceptedAnswers: { en: ['Manila'], fil: ['Maynila'] } }],
    });
    expect(valid.success).toBe(true);

    // Missing marker in fil prompt
    const missingFil = QuestionDocSchema.safeParse({
      id: 'q-fib',
      type: 'FILL_IN_BLANK',
      subType: 'TEXT_SINGLE',
      orderIndex: 1,
      prompt: { en: 'The capital is {{b1}}.', fil: 'Ang kabisera ay Maynila.' },
      blanks: [{ id: 'b1', acceptedAnswers: { en: ['Manila'] } }],
    });
    expect(missingFil.success).toBe(false);

    // Missing marker in en prompt
    const missingEn = QuestionDocSchema.safeParse({
      id: 'q-fib',
      type: 'FILL_IN_BLANK',
      subType: 'TEXT_SINGLE',
      orderIndex: 1,
      prompt: { en: 'No placeholder here' },
      blanks: [{ id: 'b1', acceptedAnswers: { shared: ['ok'] } }],
    });
    expect(missingEn.success).toBe(false);

    // Duplicate blank id & empty accepted answers
    const dupAndEmpty = QuestionDocSchema.safeParse({
      id: 'q-fib',
      type: 'FILL_IN_BLANK',
      subType: 'TEXT_SINGLE',
      orderIndex: 1,
      prompt: { en: '{{b1}} and {{b1}}' },
      blanks: [
        { id: 'b1', acceptedAnswers: { en: ['  '] } },
        { id: 'b1', acceptedAnswers: { en: ['ok'] } },
      ],
    });
    expect(dupAndEmpty.success).toBe(false);
  });

  it('validates PAIR_MATCH, REORDER_SEQUENCE, and rejects UNSUPPORTED_TYPE_FALLBACK on publish schema', () => {
    expect(
      PublishedQuestionDocSchema.safeParse({
        id: 'q-pair',
        type: 'MATCH_DRAG_DROP',
        variant: 'PAIR_MATCH',
        orderIndex: 2,
        prompt: { en: 'Match' },
        pairs: [
          { pairId: 'p1', left: { en: 'A' }, right: { en: '1' } },
          { pairId: 'p1', left: { en: 'B' }, right: { en: '2' } },
        ],
      }).success,
    ).toBe(false);

    expect(
      PublishedQuestionDocSchema.safeParse({
        id: 'q-reorder',
        type: 'REORDER_SEQUENCE',
        orderIndex: 3,
        prompt: { en: 'Sort' },
        directionLabel: { en: 'Earliest to latest' },
        scoringMode: 'POSITIONAL',
        items: [
          { itemId: 'i1', text: { en: '1' } },
          { itemId: 'i1', text: { en: '2' } },
          { itemId: 'i3', text: { en: '3' } },
        ],
      }).success,
    ).toBe(false);

    const fallback = {
      id: 'q-stub',
      type: 'UNSUPPORTED_TYPE_FALLBACK' as const,
      orderIndex: 4,
      prompt: { en: 'Label diagram' },
      rawSnippet: 'Diagram snippet',
      reason: 'Image labeling is v2',
    };
    expect(QuestionDocSchema.safeParse(fallback).success).toBe(true);
    expect(PublishedQuestionDocSchema.safeParse(fallback).success).toBe(false);
  });

  it('validates DeckDoc, LearnerDoc, and Starter Avatar/Accent catalogs', () => {
    const deck = DeckDocSchema.parse({
      schemaVersion: 1,
      deckVersion: 1,
      publishState: 'PUBLISHED',
      title: { en: 'Science' },
      subject: 'Science',
      primaryLocale: 'en',
      questionCount: 5,
      unresolvedReviewFlagsCount: 0,
      hasUnpublishedChanges: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    });
    expect(deck.defaultTimeLimitSec).toBe(30);

    const learner = LearnerDocSchema.parse({
      displayName: 'Maya',
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    expect(learner.avatarPresetId).toBe(DEFAULT_AVATAR_PRESET_ID);
    expect(AVATAR_PRESET_IDS).toHaveLength(6);
    expect(AVATAR_CATALOG).toHaveLength(6);
    expect(ACCENT_COSTS).toEqual({
      'solar-gold': 100,
      'aurora-teal': 200,
      'supernova-violet': 300,
    });
  });
});

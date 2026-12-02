import { describe, expect, it } from 'vitest';
import type { PublishedQuestionDoc } from '@/domain/schemas';
import {
  createStarCardsSession,
  getActiveStarCard,
  projectQuestionsToStarCards,
  starCardsReducer,
} from '@/domain/star-cards';

const sampleQuestions: PublishedQuestionDoc[] = [
  {
    id: 'q1',
    type: 'SINGLE_CHOICE',
    orderIndex: 0,
    weight: 1,
    prompt: { en: 'Closest star to Earth?', fil: 'Pinakamalapit na bituin?' },
    reviewFlags: [],
    options: [
      { id: 'a', text: { en: 'Sun', fil: 'Araw' }, isCorrect: true },
      { id: 'b', text: { en: 'Sirius', fil: 'Sirius' }, isCorrect: false },
    ],
  },
  {
    id: 'q2',
    type: 'FILL_IN_BLANK',
    subType: 'TEXT_SINGLE',
    orderIndex: 1,
    weight: 1,
    prompt: { en: 'Water freezes at {{b1}} degrees C.', fil: 'Nagyeyelo ang tubig sa {{b1}} C.' },
    reviewFlags: [],
    blanks: [{ id: 'b1', acceptedAnswers: { en: ['0'], fil: ['zero'] } }],
  },
  {
    id: 'q3',
    type: 'MATCH_DRAG_DROP',
    variant: 'PAIR_MATCH',
    orderIndex: 2,
    weight: 1,
    prompt: { en: 'Match planets' },
    reviewFlags: [],
    pairs: [
      { pairId: 'p1', left: { en: 'Mars' }, right: { en: 'Red Planet' } },
      { pairId: 'p2', left: { en: 'Saturn' }, right: { en: 'Ringed Planet' } },
    ],
  },
  {
    id: 'q4',
    type: 'REORDER_SEQUENCE',
    orderIndex: 3,
    weight: 1,
    prompt: { en: 'Water cycle', fil: 'Siklo ng tubig' },
    directionLabel: { en: 'First to last', fil: 'Una hanggang huli' },
    scoringMode: 'EXACT',
    reviewFlags: [],
    items: [
      { itemId: 'i1', text: { en: 'Evaporation', fil: 'Ebaporasyon' } },
      { itemId: 'i2', text: { en: 'Condensation', fil: 'Kondensasyon' } },
      { itemId: 'i3', text: { en: 'Precipitation', fil: 'Ulan' } },
    ],
  },
];

describe('star-cards.ts — projection, modes, swap, 4-slot requeue & stack undo', () => {
  it('projects Core 4 questions into Star Cards and decomposes PAIR_MATCH into ::pair:: cards', () => {
    const cards = projectQuestionsToStarCards('deck1', sampleQuestions);
    // 1 single choice + 1 fill blank + 2 pair cards + 1 reorder = 5 cards
    expect(cards).toHaveLength(5);
    expect(cards[1]?.front.en).toContain('______');
    expect(cards[1]?.front.fil).toContain('______');
    expect(cards[1]?.back.en).toBe('0');
    expect(cards[1]?.back.fil).toBe('zero');
    expect(cards[2]?.cardId).toBe('deck1__q3::pair::p1');
    expect(cards[3]?.cardId).toBe('deck1__q3::pair::p2');
    expect(cards[4]?.back.en).toBe('1. Evaporation → 2. Condensation → 3. Precipitation');
    expect(cards[4]?.back.fil).toContain('1. Ebaporasyon');
    expect(cards[4]?.front.en).toContain('Items:');
    expect(cards[4]?.front.fil).toContain('Mga aytem:');
  });

  it('supports First Look browsing, Swap, empty queues, and guards no-op actions', () => {
    const cards = projectQuestionsToStarCards('deck1', sampleQuestions);
    let state = createStarCardsSession(cards, { mode: 'FIRST_LOOK' });
    expect(getActiveStarCard(state)?.cardId).toBe(cards[0]?.cardId);

    state = starCardsReducer(state, { type: 'FLIP' });
    expect(state.isFlipped).toBe(true);

    state = starCardsReducer(state, { type: 'TOGGLE_SWAP' });
    expect(state.swap).toBe(true);
    expect(state.isFlipped).toBe(false);

    state = starCardsReducer(state, { type: 'BROWSE_NEXT' });
    expect(state.browseIndex).toBe(1);
    state = starCardsReducer(state, { type: 'BROWSE_PREV' });
    expect(state.browseIndex).toBe(0);

    // GRADE_CARD & UNDO are ignored in First Look
    state = starCardsReducer(state, { type: 'GRADE_CARD', verdict: 'GOT_IT' });
    expect(Object.keys(state.firstPassVerdicts)).toHaveLength(0);
    state = starCardsReducer(state, { type: 'UNDO' });
    expect(state.browseIndex).toBe(0);

    // Empty session returns null active card and ignores browse actions
    let emptyState = createStarCardsSession([], { mode: 'FIRST_LOOK' });
    expect(getActiveStarCard(emptyState)).toBeNull();
    emptyState = starCardsReducer(emptyState, { type: 'BROWSE_NEXT' });
    emptyState = starCardsReducer(emptyState, { type: 'BROWSE_PREV' });
    expect(emptyState.browseIndex).toBe(0);
  });

  it('runs Memory Check with 4-slot requeue and stack-based Ctrl/Cmd+Z undo', () => {
    const cards = projectQuestionsToStarCards('deck1', sampleQuestions);
    const ids = cards.map((c) => c.cardId);
    let state = createStarCardsSession(cards, { mode: 'MEMORY_CHECK' });

    // Miss card 0 -> firstPassVerdict recorded as NEEDS_REVIEW, requeued 4 slots ahead
    state = starCardsReducer(state, {
      type: 'GRADE_CARD',
      verdict: 'NEEDS_REVIEW',
      answeredAt: '2026-12-01T00:00:00.000Z',
    });
    expect(state.firstPassVerdicts[ids[0]!]?.verdict).toBe('NEEDS_REVIEW');
    expect(state.queue).toEqual([ids[1], ids[2], ids[3], ids[4], ids[0]]);

    // Undo first-pass miss -> removes pending first-pass verdict & removes requeued copy
    state = starCardsReducer(state, { type: 'UNDO' });
    expect(state.queue).toEqual(ids);
    expect(state.firstPassVerdicts[ids[0]!]).toBeUndefined();

    // Now miss card 0 again, pass cards 1..4, then pass card 0 on retry
    state = starCardsReducer(state, { type: 'GRADE_CARD', verdict: 'NEEDS_REVIEW' });
    for (let i = 0; i < 4; i += 1) {
      state = starCardsReducer(state, { type: 'GRADE_CARD', verdict: 'GOT_IT' });
    }
    expect(state.queue).toEqual([ids[0]]);
    // Retry card 0 -> GOT_IT completes session but preserves original first-pass NEEDS_REVIEW verdict!
    state = starCardsReducer(state, { type: 'GRADE_CARD', verdict: 'GOT_IT' });
    expect(state.queue).toHaveLength(0);
    expect(getActiveStarCard(state)).toBeNull();
    expect(state.firstPassVerdicts[ids[0]!]?.verdict).toBe('NEEDS_REVIEW');

    // Undo retry -> restores card 0 to queue WITHOUT clearing original first-pass verdict
    state = starCardsReducer(state, { type: 'UNDO' });
    expect(state.queue).toEqual([ids[0]]);
    expect(state.firstPassVerdicts[ids[0]!]?.verdict).toBe('NEEDS_REVIEW');

    // SET_MODE switches cleanly
    state = starCardsReducer(state, { type: 'SET_MODE', mode: 'FIRST_LOOK' });
    expect(state.mode).toBe('FIRST_LOOK');
    expect(state.history).toHaveLength(0);
  });
});

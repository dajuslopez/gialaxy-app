import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { PublishedQuestionDoc } from '@/domain/schemas';
import type { LearnerResponse } from '@/domain/scoring';
import { QuestionRenderer } from '@/components/quiz/QuestionRenderer';

describe('Core 4 Quiz Cards — interaction parity & glossary tap isolation', () => {
  it('opens glossary popover in prompt without selecting any SINGLE_CHOICE answer button and shows fallback banner', () => {
    const onChange = vi.fn();
    const onGlossaryOpenChange = vi.fn();

    const q: PublishedQuestionDoc = {
      id: 'q-sc',
      type: 'SINGLE_CHOICE',
      orderIndex: 0,
      weight: 1,
      // English only so activeLocale='fil' triggers once-per-card missing translation banner
      prompt: { en: 'What does photosynthesis produce?' },
      options: [
        { id: 'a', text: { en: 'Photosynthesis sugar' }, isCorrect: true },
        { id: 'b', text: { en: 'Plastic' }, isCorrect: false },
      ],
      reviewFlags: [],
    };

    render(
      <QuestionRenderer
        question={q}
        response={{ type: 'SINGLE_CHOICE', selectedOptionId: null }}
        onChange={onChange}
        deckGlossary={[]}
        activeLocale="fil"
        primaryLocale="en"
        onGlossaryOpenChange={onGlossaryOpenChange}
      />,
    );

    // Exact once-per-card Filipino fallback banner
    expect(screen.getByTestId('missing-translation-banner')).toHaveTextContent(
      'Ipinapakita sa Ingles — wala pang salin sa Filipino',
    );

    // Tap glossary term in prompt -> opens popover, pauses timer, and does NOT trigger answer selection
    const termButtons = screen.getAllByTestId('glossary-term-photosynthesis');
    // Only the prompt word is tokenized (NOT the option button text!)
    expect(termButtons).toHaveLength(1);
    fireEvent.click(termButtons[0]!);
    expect(screen.getByTestId('glossary-popover')).toBeInTheDocument();
    expect(onGlossaryOpenChange).toHaveBeenCalledWith(true);
    expect(onChange).not.toHaveBeenCalled();

    // Selecting answer option works normally
    fireEvent.click(screen.getByTestId('choice-option-a'));
    expect(onChange).toHaveBeenCalledWith({ type: 'SINGLE_CHOICE', selectedOptionId: 'a' });
  });

  it('supports MULTI_SELECT and FILL_IN_BLANK inline inputs', () => {
    const onMulti = vi.fn();
    const multiQ: PublishedQuestionDoc = {
      id: 'q-ms',
      type: 'MULTI_SELECT',
      orderIndex: 1,
      weight: 1,
      prompt: { en: 'Pick fruits' },
      options: [
        { id: 'mango', text: { en: 'Mango' }, isCorrect: true },
        { id: 'rock', text: { en: 'Rock' }, isCorrect: false },
      ],
      reviewFlags: [],
    };

    render(
      <QuestionRenderer
        question={multiQ}
        response={{ type: 'MULTI_SELECT', selectedOptionIds: [] }}
        onChange={onMulti}
        deckGlossary={[]}
        activeLocale="en"
        primaryLocale="en"
      />,
    );

    fireEvent.click(screen.getByTestId('multi-option-mango'));
    expect(onMulti).toHaveBeenCalledWith({ type: 'MULTI_SELECT', selectedOptionIds: ['mango'] });

    const onBlank = vi.fn();
    const fibQ: PublishedQuestionDoc = {
      id: 'q-fib',
      type: 'FILL_IN_BLANK',
      subType: 'TEXT_SINGLE',
      orderIndex: 2,
      weight: 1,
      prompt: { en: 'Capital is {{b1}}.' },
      blanks: [{ id: 'b1', acceptedAnswers: { en: ['Manila'] } }],
      reviewFlags: [],
    };

    render(
      <QuestionRenderer
        question={fibQ}
        response={{ type: 'FILL_IN_BLANK', answersByBlankId: {} }}
        onChange={onBlank}
        deckGlossary={[]}
        activeLocale="en"
        primaryLocale="en"
      />,
    );

    fireEvent.change(screen.getByTestId('blank-input-b1'), { target: { value: 'Manila' } });
    expect(onBlank).toHaveBeenCalledWith({
      type: 'FILL_IN_BLANK',
      answersByBlankId: { b1: 'Manila' },
    });
  });

  it('supports two-tap pairing and unpairing on PairMatchCard and Move Up / Move Down on ReorderCard', () => {
    let pairResponse: LearnerResponse = {
      type: 'MATCH_DRAG_DROP',
      matchedRightByLeftPairId: {},
    };
    const pairQ: PublishedQuestionDoc = {
      id: 'q-pair',
      type: 'MATCH_DRAG_DROP',
      variant: 'PAIR_MATCH',
      orderIndex: 3,
      weight: 1,
      prompt: { en: 'Match' },
      pairs: [
        { pairId: 'p1', left: { en: 'Roots' }, right: { en: 'Water' } },
        { pairId: 'p2', left: { en: 'Leaves' }, right: { en: 'Sun' } },
      ],
      reviewFlags: [],
    };

    const { rerender } = render(
      <QuestionRenderer
        question={pairQ}
        response={pairResponse}
        onChange={(r) => {
          pairResponse = r;
        }}
        deckGlossary={[]}
        activeLocale="en"
        primaryLocale="en"
      />,
    );

    // Two-tap pairing: tap left p1 then right p1
    fireEvent.click(screen.getByTestId('pair-left-p1'));
    fireEvent.click(screen.getByTestId('pair-right-p1'));
    expect(pairResponse).toEqual({
      type: 'MATCH_DRAG_DROP',
      matchedRightByLeftPairId: { p1: 'p1' },
    });

    // Re-render with paired state and tap paired item to unpair
    rerender(
      <QuestionRenderer
        question={pairQ}
        response={pairResponse}
        onChange={(r) => {
          pairResponse = r;
        }}
        deckGlossary={[]}
        activeLocale="en"
        primaryLocale="en"
      />,
    );
    fireEvent.click(screen.getByTestId('pair-left-p1'));
    expect(pairResponse).toEqual({
      type: 'MATCH_DRAG_DROP',
      matchedRightByLeftPairId: {},
    });

    // ReorderCard explicit Move Up / Move Down buttons
    const onReorder = vi.fn();
    const reorderQ: PublishedQuestionDoc = {
      id: 'q-re',
      type: 'REORDER_SEQUENCE',
      orderIndex: 4,
      weight: 1,
      prompt: { en: 'Order steps' },
      directionLabel: { en: 'First to last' },
      scoringMode: 'EXACT',
      items: [
        { itemId: 'i1', text: { en: 'One' } },
        { itemId: 'i2', text: { en: 'Two' } },
        { itemId: 'i3', text: { en: 'Three' } },
      ],
      reviewFlags: [],
    };

    render(
      <QuestionRenderer
        question={reorderQ}
        response={{ type: 'REORDER_SEQUENCE', orderedItemIds: ['i2', 'i1', 'i3'] }}
        onChange={onReorder}
        deckGlossary={[]}
        activeLocale="en"
        primaryLocale="en"
      />,
    );

    fireEvent.click(screen.getByTestId('reorder-up-i1'));
    expect(onReorder).toHaveBeenCalledWith({
      type: 'REORDER_SEQUENCE',
      orderedItemIds: ['i1', 'i2', 'i3'],
    });
  });
});

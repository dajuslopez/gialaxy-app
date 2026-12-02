import { makeSrsCardId, type FirstPassVerdict } from './fsrs';
import type { LocalizedText, PublishedQuestionDoc, QuestionMedia } from './schemas';

export type StarCardsMode = 'FIRST_LOOK' | 'MEMORY_CHECK';

export interface StarCard {
  cardId: string;
  deckId: string;
  questionId: string;
  pairId?: string;
  questionType: PublishedQuestionDoc['type'];
  front: LocalizedText;
  back: LocalizedText;
  explanation?: LocalizedText;
  media?: QuestionMedia;
  orderIndex: number;
}

export interface StarCardFirstPassRecord {
  verdict: FirstPassVerdict;
  answeredAt: string;
}

export interface StarCardsHistoryEntry {
  cardId: string;
  verdict: FirstPassVerdict;
  wasFirstPass: boolean;
  requeueInsertedAt: number | null;
}

export interface StarCardsSessionState {
  mode: StarCardsMode;
  swap: boolean;
  isFlipped: boolean;
  cardsById: Record<string, StarCard>;
  browseOrder: string[];
  browseIndex: number;
  queue: string[];
  firstPassVerdicts: Record<string, StarCardFirstPassRecord>;
  completedCount: number;
  totalUniqueCards: number;
  history: StarCardsHistoryEntry[];
}

export type StarCardsAction =
  | { type: 'SET_MODE'; mode: StarCardsMode; memoryQueue?: string[] }
  | { type: 'TOGGLE_SWAP' }
  | { type: 'FLIP' }
  | { type: 'BROWSE_NEXT' }
  | { type: 'BROWSE_PREV' }
  | { type: 'GRADE_CARD'; verdict: FirstPassVerdict; answeredAt?: string }
  | { type: 'UNDO' };

const REQUEUE_OFFSET = 4;

function deterministicShuffle<T>(items: ReadonlyArray<T>, seedKey: string): T[] {
  const arr = [...items];
  let hash = 0;
  for (let i = 0; i < seedKey.length; i += 1) {
    hash = (hash * 31 + seedKey.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i -= 1) {
    hash = (hash * 1664525 + 1013904223) >>> 0;
    const j = hash % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j] as T;
    arr[j] = tmp as T;
  }
  // Ensure at least one element moved when length >= 2 so canonical order is not revealed verbatim
  if (arr.length >= 2 && arr.every((val, idx) => val === items[idx])) {
    const first = arr.shift() as T;
    arr.push(first);
  }
  return arr;
}

function joinLocalizedLists(list: LocalizedText[], separator: string): LocalizedText {
  const enParts = list.map((t) => t.en?.trim()).filter((v): v is string => Boolean(v));
  const filParts = list.map((t) => t.fil?.trim()).filter((v): v is string => Boolean(v));
  const out: LocalizedText = {};
  if (enParts.length > 0) out.en = enParts.join(separator);
  if (filParts.length > 0) out.fil = filParts.join(separator);
  if (!out.en && !out.fil) {
    out.en = '—';
  }
  return out;
}

function replaceBlanksForCardFront(text: LocalizedText): LocalizedText {
  const clean = (s?: string) => s?.replace(/\{\{[^}]+\}\}/g, '______');
  const out: LocalizedText = {};
  const en = clean(text.en);
  const fil = clean(text.fil);
  if (en) out.en = en;
  if (fil) out.fil = fil;
  return out;
}

/**
 * Dynamically projects published Core 4 questions into Star Cards with zero duplicate storage.
 * Pair Match questions decompose into 1 atomic card per pair with independent FSRS tracking.
 */
export function projectQuestionsToStarCards(
  deckId: string,
  questions: ReadonlyArray<PublishedQuestionDoc>,
): StarCard[] {
  const sorted = [...questions].sort((a, b) => a.orderIndex - b.orderIndex);
  const cards: StarCard[] = [];

  for (const q of sorted) {
    switch (q.type) {
      case 'SINGLE_CHOICE':
      case 'MULTI_SELECT': {
        const correctTexts = q.options.filter((o) => o.isCorrect).map((o) => o.text);
        cards.push({
          cardId: makeSrsCardId(deckId, q.id),
          deckId,
          questionId: q.id,
          questionType: q.type,
          front: q.prompt,
          back: joinLocalizedLists(correctTexts, ' • '),
          explanation: q.explanation,
          media: q.media,
          orderIndex: q.orderIndex,
        });
        break;
      }

      case 'FILL_IN_BLANK': {
        const enAnswers: string[] = [];
        const filAnswers: string[] = [];
        for (const blank of q.blanks) {
          const enFirst = blank.acceptedAnswers.en?.[0] ?? blank.acceptedAnswers.shared?.[0];
          const filFirst = blank.acceptedAnswers.fil?.[0] ?? blank.acceptedAnswers.shared?.[0];
          if (enFirst) enAnswers.push(enFirst);
          if (filFirst) filAnswers.push(filFirst);
        }
        const back: LocalizedText = {};
        if (enAnswers.length > 0) back.en = enAnswers.join(', ');
        if (filAnswers.length > 0) back.fil = filAnswers.join(', ');
        if (!back.en && !back.fil) {
          const firstAny = q.blanks
            .map(
              (b) =>
                b.acceptedAnswers.shared?.[0] ??
                b.acceptedAnswers.en?.[0] ??
                b.acceptedAnswers.fil?.[0] ??
                '',
            )
            .filter(Boolean)
            .join(', ');
          back.en = firstAny || '—';
        }

        cards.push({
          cardId: makeSrsCardId(deckId, q.id),
          deckId,
          questionId: q.id,
          questionType: q.type,
          front: replaceBlanksForCardFront(q.prompt),
          back,
          explanation: q.explanation,
          media: q.media,
          orderIndex: q.orderIndex,
        });
        break;
      }

      case 'MATCH_DRAG_DROP': {
        for (const pair of q.pairs) {
          cards.push({
            cardId: makeSrsCardId(deckId, q.id, pair.pairId),
            deckId,
            questionId: q.id,
            pairId: pair.pairId,
            questionType: q.type,
            front: pair.left,
            back: pair.right,
            explanation: q.explanation,
            media: q.media,
            orderIndex: q.orderIndex,
          });
        }
        break;
      }

      case 'REORDER_SEQUENCE': {
        const shuffled = deterministicShuffle(q.items, `${deckId}:${q.id}`);
        const front: LocalizedText = {};
        if (q.prompt.en) {
          const dir = q.directionLabel.en ? ` (${q.directionLabel.en})` : '';
          const list = shuffled.map((it) => it.text.en ?? it.text.fil ?? '').join(' | ');
          front.en = `${q.prompt.en}${dir}\nItems: ${list}`;
        }
        if (q.prompt.fil) {
          const dir = q.directionLabel.fil ? ` (${q.directionLabel.fil})` : '';
          const list = shuffled.map((it) => it.text.fil ?? it.text.en ?? '').join(' | ');
          front.fil = `${q.prompt.fil}${dir}\nMga aytem: ${list}`;
        }

        const back: LocalizedText = {};
        if (q.items.some((it) => it.text.en)) {
          back.en = q.items
            .map((it, idx) => `${idx + 1}. ${it.text.en ?? it.text.fil ?? ''}`)
            .join(' → ');
        }
        if (q.items.some((it) => it.text.fil)) {
          back.fil = q.items
            .map((it, idx) => `${idx + 1}. ${it.text.fil ?? it.text.en ?? ''}`)
            .join(' → ');
        }
        if (!back.en && !back.fil) {
          back.en = q.items.map((_, idx) => `${idx + 1}`).join(' → ');
        }

        cards.push({
          cardId: makeSrsCardId(deckId, q.id),
          deckId,
          questionId: q.id,
          questionType: q.type,
          front,
          back,
          explanation: q.explanation,
          media: q.media,
          orderIndex: q.orderIndex,
        });
        break;
      }
    }
  }

  return cards;
}

export function createStarCardsSession(
  cards: ReadonlyArray<StarCard>,
  options: {
    mode: StarCardsMode;
    memoryQueueIds?: ReadonlyArray<string>;
    swap?: boolean;
  },
): StarCardsSessionState {
  const cardsById: Record<string, StarCard> = {};
  const browseOrder: string[] = [];
  for (const card of cards) {
    cardsById[card.cardId] = card;
    browseOrder.push(card.cardId);
  }

  const queue = (options.memoryQueueIds ?? browseOrder).filter((id) => Boolean(cardsById[id]));

  return {
    mode: options.mode,
    swap: options.swap ?? false,
    isFlipped: false,
    cardsById,
    browseOrder,
    browseIndex: 0,
    queue: [...queue],
    firstPassVerdicts: {},
    completedCount: 0,
    totalUniqueCards: queue.length,
    history: [],
  };
}

export function getActiveStarCard(state: StarCardsSessionState): StarCard | null {
  if (state.mode === 'FIRST_LOOK') {
    const id = state.browseOrder[state.browseIndex];
    return id ? (state.cardsById[id] ?? null) : null;
  }
  const headId = state.queue[0];
  return headId ? (state.cardsById[headId] ?? null) : null;
}

export function starCardsReducer(
  state: StarCardsSessionState,
  action: StarCardsAction,
): StarCardsSessionState {
  switch (action.type) {
    case 'SET_MODE': {
      const nextQueue = (action.memoryQueue ?? state.browseOrder).filter((id) =>
        Boolean(state.cardsById[id]),
      );
      return {
        ...state,
        mode: action.mode,
        isFlipped: false,
        browseIndex: 0,
        queue: [...nextQueue],
        firstPassVerdicts: {},
        completedCount: 0,
        totalUniqueCards: nextQueue.length,
        history: [],
      };
    }

    case 'TOGGLE_SWAP':
      return {
        ...state,
        swap: !state.swap,
        isFlipped: false,
      };

    case 'FLIP':
      return {
        ...state,
        isFlipped: !state.isFlipped,
      };

    case 'BROWSE_NEXT': {
      if (state.mode !== 'FIRST_LOOK' || state.browseOrder.length === 0) return state;
      const nextIdx = Math.min(state.browseOrder.length - 1, state.browseIndex + 1);
      return {
        ...state,
        browseIndex: nextIdx,
        isFlipped: false,
      };
    }

    case 'BROWSE_PREV': {
      if (state.mode !== 'FIRST_LOOK' || state.browseOrder.length === 0) return state;
      const prevIdx = Math.max(0, state.browseIndex - 1);
      return {
        ...state,
        browseIndex: prevIdx,
        isFlipped: false,
      };
    }

    case 'GRADE_CARD': {
      if (state.mode !== 'MEMORY_CHECK' || state.queue.length === 0) return state;
      const [currentId, ...rest] = state.queue;
      if (!currentId) return state;

      const wasFirstPass = !state.firstPassVerdicts[currentId];
      const nextVerdicts = wasFirstPass
        ? {
            ...state.firstPassVerdicts,
            [currentId]: {
              verdict: action.verdict,
              answeredAt: action.answeredAt ?? new Date().toISOString(),
            },
          }
        : state.firstPassVerdicts;

      let nextQueue: string[];
      let requeueInsertedAt: number | null = null;
      let nextCompletedCount = state.completedCount;

      if (action.verdict === 'NEEDS_REVIEW') {
        const insertIndex = Math.min(REQUEUE_OFFSET, rest.length);
        nextQueue = [...rest.slice(0, insertIndex), currentId, ...rest.slice(insertIndex)];
        requeueInsertedAt = insertIndex;
      } else {
        nextQueue = rest;
        nextCompletedCount += 1;
      }

      return {
        ...state,
        isFlipped: false,
        queue: nextQueue,
        firstPassVerdicts: nextVerdicts,
        completedCount: nextCompletedCount,
        history: [
          ...state.history,
          {
            cardId: currentId,
            verdict: action.verdict,
            wasFirstPass,
            requeueInsertedAt,
          },
        ],
      };
    }

    case 'UNDO': {
      if (state.mode !== 'MEMORY_CHECK' || state.history.length === 0) return state;
      const last = state.history[state.history.length - 1];
      if (!last) return state;

      const trimmedQueue = [...state.queue];
      if (last.requeueInsertedAt !== null && trimmedQueue[last.requeueInsertedAt] === last.cardId) {
        trimmedQueue.splice(last.requeueInsertedAt, 1);
      }

      const restoredQueue = [last.cardId, ...trimmedQueue];
      const nextVerdicts = { ...state.firstPassVerdicts };
      if (last.wasFirstPass) {
        delete nextVerdicts[last.cardId];
      }

      return {
        ...state,
        isFlipped: false,
        queue: restoredQueue,
        firstPassVerdicts: nextVerdicts,
        completedCount:
          last.verdict === 'GOT_IT' ? Math.max(0, state.completedCount - 1) : state.completedCount,
        history: state.history.slice(0, -1),
      };
    }
  }
}

import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card,
  type State,
} from 'ts-fsrs';
import type { SrsCardDoc } from './schemas';

export const SRS_POLICY_VERSION = 'fsrs-5-v1' as const;
export const LEECH_LAPSE_THRESHOLD = 6;

const scheduler = fsrs(
  generatorParameters({
    request_retention: 0.9,
    maximum_interval: 365,
    enable_short_term: false,
  }),
);

export interface SrsCardIdentity {
  cardId: string;
  deckId: string;
  questionId: string;
  pairId?: string;
}

export type FirstPassVerdict = 'GOT_IT' | 'NEEDS_REVIEW';

export function makeSrsCardId(deckId: string, questionId: string, pairId?: string): string {
  if (pairId) {
    return `${deckId}__${questionId}::pair::${pairId}`;
  }
  return `${deckId}__${questionId}`;
}

/**
 * Bijectively maps an SrsCardDoc to a ts-fsrs@^5 Card (preserving learning_steps).
 */
export function srsCardDocToFsrsCard(doc: SrsCardDoc): Card {
  return {
    due: new Date(doc.due),
    stability: doc.stability,
    difficulty: doc.difficulty,
    elapsed_days: doc.elapsedDays,
    scheduled_days: doc.scheduledDays,
    learning_steps: doc.learningSteps,
    reps: doc.reps,
    lapses: doc.lapses,
    state: doc.state as State,
    last_review: doc.lastReview ? new Date(doc.lastReview) : undefined,
  };
}

/**
 * Bijectively maps a ts-fsrs@^5 Card to an SrsCardDoc (setting isLeech when lapses >= 6).
 */
export function fsrsCardToSrsCardDoc(meta: SrsCardIdentity, card: Card): SrsCardDoc {
  const result: SrsCardDoc = {
    cardId: meta.cardId,
    deckId: meta.deckId,
    questionId: meta.questionId,
    srsPolicyVersion: SRS_POLICY_VERSION,
    state: Number(card.state),
    due: card.due.toISOString(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    learningSteps: card.learning_steps,
    reps: card.reps,
    lapses: card.lapses,
    isLeech: card.lapses >= LEECH_LAPSE_THRESHOLD,
  };

  if (meta.pairId !== undefined) {
    result.pairId = meta.pairId;
  }
  if (card.last_review) {
    result.lastReview = card.last_review.toISOString();
  }

  return result;
}

/**
 * Schedules a Star Card strictly from its first-pass active-recall verdict.
 * Never depends on Game Points, Star Coins, or intra-session requeue retries.
 */
export function scheduleFirstPass(
  existingDoc: SrsCardDoc | null | undefined,
  meta: SrsCardIdentity,
  verdict: FirstPassVerdict,
  now: Date = new Date(),
): SrsCardDoc {
  const baseCard = existingDoc ? srsCardDocToFsrsCard(existingDoc) : createEmptyCard(now);
  const rating = verdict === 'GOT_IT' ? Rating.Good : Rating.Again;
  const scheduled = scheduler.next(baseCard, now, rating);
  return fsrsCardToSrsCardDoc(meta, scheduled.card);
}

/**
 * Unstudied cards (undefined) count as due (new + due <= now).
 */
export function isCardDue(doc: SrsCardDoc | undefined, now: Date = new Date()): boolean {
  if (!doc) return true;
  return new Date(doc.due).getTime() <= now.getTime();
}

/**
 * Filters out orphaned SRS cards whose question or pair was removed from the published deck.
 */
export function filterActiveSrsCards(
  srsCards: ReadonlyArray<SrsCardDoc>,
  activeCardIds: ReadonlySet<string>,
): SrsCardDoc[] {
  return srsCards.filter((card) => activeCardIds.has(card.cardId));
}

/**
 * Cross-device monotonic conflict resolver: prefers the SRS record with the newer lastReview timestamp.
 */
export function mergeNewerSrsCard(
  local: SrsCardDoc | undefined,
  remote: SrsCardDoc | undefined,
): SrsCardDoc | undefined {
  if (!local) return remote;
  if (!remote) return local;

  const localTime = local.lastReview ? new Date(local.lastReview).getTime() : -1;
  const remoteTime = remote.lastReview ? new Date(remote.lastReview).getTime() : -1;

  if (localTime > remoteTime) return local;
  if (remoteTime > localTime) return remote;
  return local.reps >= remote.reps ? local : remote;
}

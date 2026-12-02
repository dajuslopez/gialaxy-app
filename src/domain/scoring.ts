import type { PublishedQuestionDoc } from './schemas';

export type QuizTimerMode = 'OFF' | 'SOFT_ALLOW_LATE';

export type LearnerResponse =
  | { type: 'SINGLE_CHOICE'; selectedOptionId: string | null }
  | { type: 'MULTI_SELECT'; selectedOptionIds: string[] }
  | { type: 'FILL_IN_BLANK'; answersByBlankId: Record<string, string> }
  | { type: 'MATCH_DRAG_DROP'; matchedRightByLeftPairId: Record<string, string> }
  | { type: 'REORDER_SEQUENCE'; orderedItemIds: string[] };

export interface WeightedCreditItem {
  credit: number;
  weight?: number;
}

export interface CosmicPointsInput {
  credit: number;
  timerMode: QuizTimerMode;
  activeTimeSec: number;
  timeLimitSec?: number;
  deckDefaultTimeLimitSec?: number;
  previousStreak: number;
}

export interface CosmicPointsBreakdown {
  basePoints: number;
  speedPoints: number;
  streakPoints: number;
  totalPoints: number;
  nextStreak: number;
}

export const COSMIC_GRACE_SECONDS = 2.0;
export const DEFAULT_DECK_TIME_LIMIT_SEC = 30;

/**
 * Normalizes a fill-in-the-blank answer:
 * Unicode NFD decomposition -> strip diacritics -> trim -> collapse internal spaces -> lowercase.
 */
export function normalizeBlankAnswer(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Computes per-item credit r_i in [0, 1] across all 5 Core 4 question types.
 */
export function gradeQuestion(
  question: PublishedQuestionDoc,
  response: LearnerResponse,
): number {
  if (question.type !== response.type) {
    throw new Error(`Response type "${response.type}" does not match question type "${question.type}"`);
  }

  switch (question.type) {
    case 'SINGLE_CHOICE': {
      const r = response as Extract<LearnerResponse, { type: 'SINGLE_CHOICE' }>;
      if (!r.selectedOptionId) return 0;
      const chosen = question.options.find((o) => o.id === r.selectedOptionId);
      return chosen?.isCorrect ? 1 : 0;
    }

    case 'MULTI_SELECT': {
      const r = response as Extract<LearnerResponse, { type: 'MULTI_SELECT' }>;
      const correctIds = new Set(question.options.filter((o) => o.isCorrect).map((o) => o.id));
      const selectedUnique = new Set(r.selectedOptionIds);
      let hits = 0;
      let wrongSelected = 0;
      for (const id of selectedUnique) {
        if (correctIds.has(id)) {
          hits += 1;
        } else {
          wrongSelected += 1;
        }
      }
      return Math.max(0, (hits - wrongSelected) / correctIds.size);
    }

    case 'FILL_IN_BLANK': {
      const r = response as Extract<LearnerResponse, { type: 'FILL_IN_BLANK' }>;
      let accurate = 0;
      for (const blank of question.blanks) {
        const userRaw = r.answersByBlankId[blank.id] ?? '';
        const normalizedUser = normalizeBlankAnswer(userRaw);
        if (!normalizedUser) continue;
        const accepted = [
          ...(blank.acceptedAnswers.en ?? []),
          ...(blank.acceptedAnswers.fil ?? []),
          ...(blank.acceptedAnswers.shared ?? []),
        ]
          .map(normalizeBlankAnswer)
          .filter((v) => v.length > 0);
        if (accepted.includes(normalizedUser)) {
          accurate += 1;
        }
      }
      return accurate / question.blanks.length;
    }

    case 'MATCH_DRAG_DROP': {
      const r = response as Extract<LearnerResponse, { type: 'MATCH_DRAG_DROP' }>;
      let accurate = 0;
      for (const pair of question.pairs) {
        if (r.matchedRightByLeftPairId[pair.pairId] === pair.pairId) {
          accurate += 1;
        }
      }
      return accurate / question.pairs.length;
    }

    case 'REORDER_SEQUENCE': {
      const r = response as Extract<LearnerResponse, { type: 'REORDER_SEQUENCE' }>;
      const total = question.items.length;
      if (question.scoringMode === 'EXACT') {
        if (r.orderedItemIds.length !== total) return 0;
        const allMatch = question.items.every(
          (item, index) => r.orderedItemIds[index] === item.itemId,
        );
        return allMatch ? 1 : 0;
      }

      let accurate = 0;
      for (let i = 0; i < total; i += 1) {
        const expected = question.items[i];
        if (expected && r.orderedItemIds[i] === expected.itemId) {
          accurate += 1;
        }
      }
      return accurate / total;
    }
  }
}

/**
 * Academic Accuracy (%) computed strictly from Attempt #1 credits & positive weights.
 * Completely isolated from Cosmic Quiz Game Points and Star Coins.
 */
export function computeAcademicAccuracy(items: ReadonlyArray<WeightedCreditItem>): number {
  if (items.length === 0) return 0;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const item of items) {
    const weight = item.weight ?? 1;
    if (weight <= 0) {
      throw new Error('Question weight must be strictly greater than 0');
    }
    const clampedCredit = Math.min(1, Math.max(0, item.credit));
    weightedSum += clampedCredit * weight;
    totalWeight += weight;
  }

  if (totalWeight === 0) return 0;
  return Math.round((weightedSum / totalWeight) * 10000) / 100;
}

/**
 * Cosmic Quiz Game Points:
 * - Defaults to timerMode = 'OFF' (S_speed = 0).
 * - With opt-in 'SOFT_ALLOW_LATE', grace g = 2.0s and T_eff > 2.0s.
 * - Late answers are accepted with S_speed = 0.
 * - Streak k counts consecutive r_i === 1 Attempt #1 answers and resets on r_i < 1.
 */
export function computeCosmicPoints(input: CosmicPointsInput): CosmicPointsBreakdown {
  const credit = Math.min(1, Math.max(0, input.credit));
  const tEff = input.timeLimitSec ?? input.deckDefaultTimeLimitSec ?? DEFAULT_DECK_TIME_LIMIT_SEC;
  if (tEff <= COSMIC_GRACE_SECONDS) {
    throw new Error(`Effective time limit T_eff (${tEff}s) must be greater than ${COSMIC_GRACE_SECONDS}s`);
  }

  const basePoints = Math.round(600 * credit);
  const isFullCredit = credit === 1;
  const nextStreak = isFullCredit ? input.previousStreak + 1 : 0;

  let speedPoints = 0;
  if (input.timerMode === 'SOFT_ALLOW_LATE' && isFullCredit) {
    const t = Math.max(0, input.activeTimeSec);
    if (t <= COSMIC_GRACE_SECONDS) {
      speedPoints = 400;
    } else if (t < tEff) {
      speedPoints = Math.round(
        400 * (1 - (t - COSMIC_GRACE_SECONDS) / (tEff - COSMIC_GRACE_SECONDS)),
      );
    } else {
      speedPoints = 0;
    }
  }

  const streakPoints =
    isFullCredit && nextStreak >= 2 ? Math.min(300, (nextStreak - 1) * 100) : 0;

  return {
    basePoints,
    speedPoints,
    streakPoints,
    totalPoints: basePoints + speedPoints + streakPoints,
    nextStreak,
  };
}

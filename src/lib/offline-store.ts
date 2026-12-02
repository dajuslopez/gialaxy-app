import { doc, writeBatch, type Firestore } from 'firebase/firestore';
import type { AttemptDoc, SrsCardDoc } from '@/domain/schemas';

export type StudyCheckpointMode = 'STAR_CARDS' | 'COSMIC_QUIZ';

export interface StoredCheckpoint<T> {
  deckVersion: number;
  updatedAt: string;
  payload: T;
}

export interface DegradedReplayRecord {
  attemptPayload: {
    attempt: AttemptDoc;
    srsUpdates: SrsCardDoc[];
  };
  academicCommitted: boolean;
  coinsCommitted: boolean;
}

const SRS_CHUNK_SIZE = 400;
const DEGRADED_REPLAY_PREFIX = 'gialaxy:degradedReplay:v1:';

export function makeCheckpointKey(
  learnerId: string,
  deckId: string,
  mode: StudyCheckpointMode,
): string {
  return `gialaxy:checkpoint:v1:${learnerId}:${deckId}:${mode}`;
}

export function loadStudyCheckpoint<T>(
  learnerId: string,
  deckId: string,
  mode: StudyCheckpointMode,
  expectedDeckVersion: number,
): T | null {
  if (typeof window === 'undefined') return null;
  const key = makeCheckpointKey(learnerId, deckId, mode);
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCheckpoint<T>>;
    if (parsed.deckVersion !== expectedDeckVersion || parsed.payload === undefined) {
      window.localStorage.removeItem(key);
      return null;
    }
    return parsed.payload;
  } catch {
    return null;
  }
}

export function saveStudyCheckpoint<T>(
  learnerId: string,
  deckId: string,
  mode: StudyCheckpointMode,
  deckVersion: number,
  payload: T,
): void {
  if (typeof window === 'undefined') return;
  const key = makeCheckpointKey(learnerId, deckId, mode);
  const wrapped: StoredCheckpoint<T> = {
    deckVersion,
    updatedAt: new Date().toISOString(),
    payload,
  };
  try {
    window.localStorage.setItem(key, JSON.stringify(wrapped));
  } catch {
    // Ignore quota errors in restricted browsing modes
  }
}

export function clearStudyCheckpoint(
  learnerId: string,
  deckId: string,
  mode: StudyCheckpointMode,
): void {
  if (typeof window === 'undefined') return;
  const key = makeCheckpointKey(learnerId, deckId, mode);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function makeDegradedReplayKey(learnerId: string, attemptId: string): string {
  return `${DEGRADED_REPLAY_PREFIX}${learnerId}:${attemptId}`;
}

function saveDegradedRecord(learnerId: string, record: DegradedReplayRecord): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      makeDegradedReplayKey(learnerId, record.attemptPayload.attempt.attemptId),
      JSON.stringify(record),
    );
  } catch {
    // Ignore storage errors
  }
}

function removeDegradedRecord(learnerId: string, attemptId: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(makeDegradedReplayKey(learnerId, attemptId));
  } catch {
    // Ignore storage errors
  }
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

/**
 * Commits the isolated Academic Core batch:
 * - Preceding chunks of <= 400 srsCards writes when large
 * - Final chunk holding remaining srsCards + create-only attempts/{attemptId}
 * - Zero gamification writes in this batch (segmented failure domains)
 * - When offline with persistentLocalCache, queues writes immediately to IndexedDB
 *   without blocking the learner UI waiting for server ACK.
 * - In degraded memoryLocalCache mode, stores replay record with per-phase completion flags.
 */
export async function commitAcademicAttempt(params: {
  db: Firestore;
  learnerId: string;
  attempt: AttemptDoc;
  srsUpdates: SrsCardDoc[];
  persistenceDegraded?: boolean;
}): Promise<void> {
  const { db, learnerId, attempt, srsUpdates, persistenceDegraded = false } = params;
  const cleanAttempt = stripUndefinedDeep(attempt);
  const cleanSrs = srsUpdates.map((c) => stripUndefinedDeep(c));

  const replayRecord: DegradedReplayRecord = {
    attemptPayload: { attempt: cleanAttempt, srsUpdates: cleanSrs },
    academicCommitted: false,
    coinsCommitted: true, // Sprint 2 will track coins separately
  };

  if (persistenceDegraded) {
    saveDegradedRecord(learnerId, replayRecord);
  }

  const offlineNow = isBrowserOffline();

  // Split srsUpdates so preceding chunks stay <= 400 ops and final chunk has <= 399 srsCards + 1 attempt
  const totalSrs = cleanSrs.length;
  let offset = 0;

  while (totalSrs - offset > SRS_CHUNK_SIZE - 1) {
    const chunk = cleanSrs.slice(offset, offset + SRS_CHUNK_SIZE);
    const batch = writeBatch(db);
    for (const card of chunk) {
      batch.set(doc(db, 'learners', learnerId, 'srsCards', card.cardId), card);
    }
    const p = batch.commit();
    if (offlineNow) {
      p.catch(() => {});
    } else {
      await p;
    }
    offset += chunk.length;
  }

  const finalBatch = writeBatch(db);
  for (const card of cleanSrs.slice(offset)) {
    finalBatch.set(doc(db, 'learners', learnerId, 'srsCards', card.cardId), card);
  }
  finalBatch.set(doc(db, 'learners', learnerId, 'attempts', cleanAttempt.attemptId), cleanAttempt);

  const finalPromise = finalBatch.commit();
  if (offlineNow) {
    // Queue locally into Firestore persistentLocalCache without blocking on server ACK while offline
    finalPromise
      .then(() => {
        if (persistenceDegraded) {
          replayRecord.academicCommitted = true;
          saveDegradedRecord(learnerId, replayRecord);
          if (replayRecord.coinsCommitted) {
            removeDegradedRecord(learnerId, cleanAttempt.attemptId);
          }
        }
      })
      .catch(() => {});
    return;
  }

  await finalPromise;

  if (persistenceDegraded) {
    replayRecord.academicCommitted = true;
    saveDegradedRecord(learnerId, replayRecord);
    if (replayRecord.coinsCommitted) {
      removeDegradedRecord(learnerId, cleanAttempt.attemptId);
    }
  }
}

/**
 * Replays any uncommitted Academic Core records retained during degraded memoryLocalCache mode.
 */
export async function replayDegradedAttempts(db: Firestore, learnerId: string): Promise<number> {
  if (typeof window === 'undefined') return 0;
  const prefix = `${DEGRADED_REPLAY_PREFIX}${learnerId}:`;
  const keys: string[] = [];
  for (let i = 0; i < window.localStorage.length; i += 1) {
    const k = window.localStorage.key(i);
    if (k && k.startsWith(prefix)) {
      keys.push(k);
    }
  }

  let replayed = 0;
  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const record = JSON.parse(raw) as DegradedReplayRecord;
      if (!record.academicCommitted) {
        await commitAcademicAttempt({
          db,
          learnerId,
          attempt: record.attemptPayload.attempt,
          srsUpdates: record.attemptPayload.srsUpdates,
          persistenceDegraded: true,
        });
        replayed += 1;
      } else {
        window.localStorage.removeItem(key);
      }
    } catch {
      // Retain record for next online attempt
    }
  }

  return replayed;
}

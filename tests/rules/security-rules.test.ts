import fs from 'node:fs';
import path from 'node:path';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadBytes, getBytes } from 'firebase/storage';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const PROJECT_ID = 'demo-gialaxy';
const ROOT_DIR = process.cwd();

let testEnv: RulesTestEnvironment;

function parseHostPort(envVal: string | undefined, fallbackHost: string, fallbackPort: number) {
  if (!envVal) return { host: fallbackHost, port: fallbackPort };
  const [host, portStr] = envVal.split(':');
  return {
    host: host || fallbackHost,
    port: Number(portStr) || fallbackPort,
  };
}

describe('Gialaxy Sprint 1 Security Rules (Firestore + Storage)', () => {
  beforeAll(async () => {
    const firestoreHost = parseHostPort(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1', 8080);
    const storageHost = parseHostPort(process.env.FIREBASE_STORAGE_EMULATOR_HOST, '127.0.0.1', 9199);

    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      firestore: {
        host: firestoreHost.host,
        port: firestoreHost.port,
        rules: fs.readFileSync(path.join(ROOT_DIR, 'firestore.rules'), 'utf8'),
      },
      storage: {
        host: storageHost.host,
        port: storageHost.port,
        rules: fs.readFileSync(path.join(ROOT_DIR, 'storage.rules'), 'utf8'),
      },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await testEnv.clearStorage();

    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      const now = new Date().toISOString();

      await setDoc(doc(db, 'familyAllowlist', 'parent@family.test'), {
        email: 'parent@family.test',
        role: 'PARENT_ADMIN',
        enabled: true,
        createdAt: now,
      });
      await setDoc(doc(db, 'familyAllowlist', 'kid1@family.test'), {
        email: 'kid1@family.test',
        role: 'LEARNER',
        enabled: true,
        createdAt: now,
      });
      await setDoc(doc(db, 'familyAllowlist', 'kid2@family.test'), {
        email: 'kid2@family.test',
        role: 'LEARNER',
        enabled: true,
        createdAt: now,
      });
      await setDoc(doc(db, 'familyAllowlist', 'disabled@family.test'), {
        email: 'disabled@family.test',
        role: 'LEARNER',
        enabled: false,
        createdAt: now,
      });

      await setDoc(doc(db, 'householdConfig', 'default'), {
        pinHash: 'dummy-hash',
        pinSalt: 'dummy-salt',
        updatedAt: now,
      });

      await setDoc(doc(db, 'learners', 'learner-1'), {
        displayName: 'Maya',
        linkedEmail: 'kid1@family.test',
        linkedUid: 'kid1-uid',
        preferredLocale: 'en',
        avatarPresetId: 'astro-cat',
        unlockedAccentIds: [],
        active: true,
        createdAt: now,
      });

      await setDoc(doc(db, 'learners', 'learner-2'), {
        displayName: 'Leo',
        linkedEmail: 'kid2@family.test',
        linkedUid: 'kid2-uid',
        preferredLocale: 'fil',
        avatarPresetId: 'star-owl',
        unlockedAccentIds: [],
        active: true,
        createdAt: now,
      });

      await setDoc(doc(db, 'decks', 'deck-pub'), {
        schemaVersion: 1,
        deckVersion: 1,
        publishState: 'PUBLISHED',
        title: { en: 'Science Starter' },
        subject: 'Science',
        primaryLocale: 'en',
        defaultTimeLimitSec: 30,
        questionCount: 1,
        glossary: [],
        unresolvedReviewFlagsCount: 0,
        hasUnpublishedChanges: false,
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'decks', 'deck-pub', 'questions', 'q1'), {
        id: 'q1',
        type: 'SINGLE_CHOICE',
        orderIndex: 0,
        weight: 1,
        prompt: { en: 'Published question?' },
      });

      await setDoc(doc(db, 'decks', 'deck-pub', 'draftQuestions', 'q1'), {
        id: 'q1',
        type: 'SINGLE_CHOICE',
        orderIndex: 0,
        weight: 1,
        prompt: { en: 'Draft question?' },
      });

      await setDoc(doc(db, 'decks', 'deck-draft'), {
        schemaVersion: 1,
        deckVersion: 1,
        publishState: 'DRAFT_REVIEW',
        title: { en: 'Unpublished Draft' },
        subject: 'Math',
        primaryLocale: 'en',
        defaultTimeLimitSec: 30,
        questionCount: 1,
        glossary: [],
        unresolvedReviewFlagsCount: 1,
        hasUnpublishedChanges: true,
        createdAt: now,
        updatedAt: now,
      });

      await setDoc(doc(db, 'decks', 'deck-draft', 'questions', 'q1'), {
        id: 'q1',
        type: 'SINGLE_CHOICE',
        orderIndex: 0,
        weight: 1,
        prompt: { en: 'Draft published snapshot?' },
      });

      const storage = ctx.storage();
      await uploadBytes(
        ref(storage, 'decks/deck-pub/media/fig1.webp'),
        new Uint8Array([1, 2, 3, 4]),
        { contentType: 'image/webp' },
      );
      await uploadBytes(
        ref(storage, 'decks/deck-draft/media/fig2.webp'),
        new Uint8Array([5, 6, 7, 8]),
        { contentType: 'image/webp' },
      );
      await uploadBytes(
        ref(storage, 'ingestion-staging/job1/page-0.jpg'),
        new Uint8Array([9, 9]),
        { contentType: 'image/jpeg' },
      );
      await uploadBytes(
        ref(storage, 'tts-cache/abc.mp3'),
        new Uint8Array([7, 7]),
        { contentType: 'audio/mpeg' },
      );
    });
  });

  it('enforces lowercased email matching, verified emails, and enabled allowlist checks', async () => {
    const parentMixedCase = testEnv.authenticatedContext('parent-uid', {
      email: 'Parent@Family.Test',
      email_verified: true,
    });
    await assertSucceeds(getDoc(doc(parentMixedCase.firestore(), 'decks', 'deck-draft')));
    await assertSucceeds(getDoc(doc(parentMixedCase.firestore(), 'householdConfig', 'default')));
    await assertFails(getDoc(doc(parentMixedCase.firestore(), 'familyAllowlist', 'parent@family.test')));
    await assertFails(getDoc(doc(parentMixedCase.firestore(), 'systemQuotas', '2026-12')));

    const disabledUser = testEnv.authenticatedContext('disabled-uid', {
      email: 'disabled@family.test',
      email_verified: true,
    });
    await assertFails(getDoc(doc(disabledUser.firestore(), 'decks', 'deck-pub')));

    const unverifiedUser = testEnv.authenticatedContext('parent-uid', {
      email: 'parent@family.test',
      email_verified: false,
    });
    await assertFails(getDoc(doc(unverifiedUser.firestore(), 'decks', 'deck-pub')));

    const outsider = testEnv.authenticatedContext('outsider-uid', {
      email: 'stranger@outside.test',
      email_verified: true,
    });
    await assertFails(getDoc(doc(outsider.firestore(), 'decks', 'deck-pub')));
  });

  it('enforces deck draft vs published isolation and blocks client-side publish bypass', async () => {
    const parentDb = testEnv
      .authenticatedContext('parent-uid', { email: 'parent@family.test', email_verified: true })
      .firestore();
    const kidDb = testEnv
      .authenticatedContext('kid1-uid', { email: 'kid1@family.test', email_verified: true })
      .firestore();

    // Parent can create DRAFT_REVIEW deck, not PUBLISHED deck
    await assertSucceeds(
      setDoc(doc(parentDb, 'decks', 'new-draft'), {
        schemaVersion: 1,
        deckVersion: 1,
        publishState: 'DRAFT_REVIEW',
        title: { en: 'New Draft' },
        subject: 'Science',
        primaryLocale: 'en',
        defaultTimeLimitSec: 30,
        questionCount: 0,
        glossary: [],
        unresolvedReviewFlagsCount: 0,
        hasUnpublishedChanges: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }),
    );

    await assertFails(
      setDoc(doc(parentDb, 'decks', 'sneaky-pub'), {
        schemaVersion: 1,
        deckVersion: 1,
        publishState: 'PUBLISHED',
        title: { en: 'Sneaky' },
      }),
    );

    // Parent can edit metadata but cannot flip publishState or bump deckVersion client-side
    await assertSucceeds(
      updateDoc(doc(parentDb, 'decks', 'deck-draft'), {
        subject: 'Updated Math',
        hasUnpublishedChanges: true,
      }),
    );
    await assertFails(
      updateDoc(doc(parentDb, 'decks', 'deck-draft'), {
        publishState: 'PUBLISHED',
      }),
    );
    await assertFails(
      updateDoc(doc(parentDb, 'decks', 'deck-pub'), {
        deckVersion: 2,
      }),
    );
    await assertFails(deleteDoc(doc(parentDb, 'decks', 'deck-draft')));

    // Parent can edit draftQuestions, but cannot directly write immutable questions snapshot
    await assertSucceeds(
      setDoc(doc(parentDb, 'decks', 'deck-draft', 'draftQuestions', 'q2'), { id: 'q2' }),
    );
    await assertFails(
      setDoc(doc(parentDb, 'decks', 'deck-pub', 'questions', 'q2'), { id: 'q2' }),
    );

    // Learner reads only PUBLISHED deck & questions, never DRAFT_REVIEW or draftQuestions
    await assertSucceeds(getDoc(doc(kidDb, 'decks', 'deck-pub')));
    await assertSucceeds(getDoc(doc(kidDb, 'decks', 'deck-pub', 'questions', 'q1')));
    await assertFails(getDoc(doc(kidDb, 'decks', 'deck-pub', 'draftQuestions', 'q1')));
    await assertFails(getDoc(doc(kidDb, 'decks', 'deck-draft')));
    await assertFails(getDoc(doc(kidDb, 'decks', 'deck-draft', 'questions', 'q1')));
  });

  it('scopes learner profile field updates and supports a 30-item batch without 20-lookup failure', async () => {
    const kid1Db = testEnv
      .authenticatedContext('kid1-uid', { email: 'kid1@family.test', email_verified: true })
      .firestore();

    // Own learner read & allowed self-update
    await assertSucceeds(getDoc(doc(kid1Db, 'learners', 'learner-1')));
    await assertFails(getDoc(doc(kid1Db, 'learners', 'learner-2')));
    await assertSucceeds(
      updateDoc(doc(kid1Db, 'learners', 'learner-1'), {
        preferredLocale: 'fil',
        avatarPresetId: 'comet-fox',
      }),
    );

    // Restricted fields blocked for LEARNER
    await assertFails(
      updateDoc(doc(kid1Db, 'learners', 'learner-1'), {
        unlockedAccentIds: ['solar-gold'],
      }),
    );
    await assertFails(
      updateDoc(doc(kid1Db, 'learners', 'learner-1'), {
        displayName: 'Hacked',
      }),
    );

    // 30-item batch: 29 srsCards + 1 create-only attempt succeeds under 20-lookup limit
    const batch = writeBatch(kid1Db);
    const now = new Date().toISOString();
    for (let i = 0; i < 29; i += 1) {
      batch.set(doc(kid1Db, 'learners', 'learner-1', 'srsCards', `card-${i}`), {
        cardId: `card-${i}`,
        deckId: 'deck-pub',
        questionId: `q-${i}`,
        srsPolicyVersion: 'fsrs-5-v1',
        state: 2,
        due: now,
        stability: 1.5,
        difficulty: 5.0,
        elapsedDays: 0,
        scheduledDays: 1,
        learningSteps: 0,
        reps: 1,
        lapses: 0,
        lastReview: now,
        isLeech: false,
      });
    }
    batch.set(doc(kid1Db, 'learners', 'learner-1', 'attempts', 'attempt-batch-1'), {
      attemptId: 'attempt-batch-1',
      deckId: 'deck-pub',
      deckVersion: 1,
      mode: 'COSMIC_QUIZ',
      startedAt: now,
      completedAt: now,
      firstAttemptAccuracyPercent: 100,
      postReattemptAccuracyPercent: 100,
      gamifiedScore: 600,
      itemResults: [],
    });
    await assertSucceeds(batch.commit());

    // Attempts are create-only: update and delete must fail
    await assertFails(
      updateDoc(doc(kid1Db, 'learners', 'learner-1', 'attempts', 'attempt-batch-1'), {
        firstAttemptAccuracyPercent: 0,
      }),
    );
    await assertFails(
      deleteDoc(doc(kid1Db, 'learners', 'learner-1', 'attempts', 'attempt-batch-1')),
    );

    // Cross-learner subcollection isolation
    await assertFails(
      setDoc(doc(kid1Db, 'learners', 'learner-2', 'srsCards', 'x'), { cardId: 'x' }),
    );
  });

  it('enforces Storage rules for deck WebP media and denies direct staging/tts-cache access', async () => {
    const parentStorage = testEnv
      .authenticatedContext('parent-uid', { email: 'parent@family.test', email_verified: true })
      .storage();
    const kidStorage = testEnv
      .authenticatedContext('kid1-uid', { email: 'kid1@family.test', email_verified: true })
      .storage();

    // Parent can upload valid WebP and read deck media
    await assertSucceeds(
      uploadBytes(ref(parentStorage, 'decks/deck-pub/media/new.webp'), new Uint8Array([1, 2, 3]), {
        contentType: 'image/webp',
      }),
    );
    await assertSucceeds(getBytes(ref(parentStorage, 'decks/deck-pub/media/fig1.webp')));

    // Non-WebP rejected
    await assertFails(
      uploadBytes(ref(parentStorage, 'decks/deck-pub/media/bad.png'), new Uint8Array([1, 2, 3]), {
        contentType: 'image/png',
      }),
    );

    // Learner reads PUBLISHED deck media, denied DRAFT_REVIEW media and writes
    await assertSucceeds(getBytes(ref(kidStorage, 'decks/deck-pub/media/fig1.webp')));
    await assertFails(getBytes(ref(kidStorage, 'decks/deck-draft/media/fig2.webp')));
    await assertFails(
      uploadBytes(ref(kidStorage, 'decks/deck-pub/media/kid.webp'), new Uint8Array([1, 2]), {
        contentType: 'image/webp',
      }),
    );

    // Staging & TTS cache denied to all clients including PARENT_ADMIN
    await assertFails(getBytes(ref(parentStorage, 'ingestion-staging/job1/page-0.jpg')));
    await assertFails(getBytes(ref(parentStorage, 'tts-cache/abc.mp3')));
    await assertFails(
      uploadBytes(ref(parentStorage, 'ingestion-staging/job1/page-1.jpg'), new Uint8Array([1]), {
        contentType: 'image/jpeg',
      }),
    );
  });
});

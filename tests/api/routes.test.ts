import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetRateLimitsForTests } from '@/lib/auth-guard';
import { hashParentPin } from '@/lib/pin-crypto';

// --- Minimal in-memory Firestore + Auth + Storage mock for deterministic Node API route tests ---
type DocData = Record<string, unknown>;
const store = new Map<string, DocData>();
const mockVerifyIdToken = vi.fn();
const mockRevokeRefreshTokens = vi.fn();
const mockDeleteUser = vi.fn();
const mockGetUserByEmail = vi.fn();
const mockDeleteFiles = vi.fn();

function makeDocRef(path: string) {
  return {
    id: path.split('/').pop()!,
    path,
    async get() {
      const data = store.get(path);
      return {
        id: path.split('/').pop()!,
        exists: data !== undefined,
        ref: makeDocRef(path),
        data: () => (data ? { ...data } : undefined),
      };
    },
    async set(data: DocData, opts?: { merge?: boolean }) {
      if (opts?.merge && store.has(path)) {
        store.set(path, { ...store.get(path)!, ...data });
      } else {
        store.set(path, { ...data });
      }
    },
    async update(data: DocData) {
      const existing = store.get(path) ?? {};
      store.set(path, { ...existing, ...data });
    },
    async delete() {
      store.delete(path);
    },
    collection(sub: string) {
      return makeCollectionRef(`${path}/${sub}`);
    },
  };
}

function makeCollectionRef(
  colPath: string,
  filters: Array<{ field: string; value: unknown }> = [],
  orderField?: string,
  limitCount?: number,
) {
  return {
    doc(id: string) {
      return makeDocRef(`${colPath}/${id}`);
    },
    where(field: string, _op: string, value: unknown) {
      return makeCollectionRef(colPath, [...filters, { field, value }], orderField, limitCount);
    },
    orderBy(field: string) {
      return makeCollectionRef(colPath, filters, field, limitCount);
    },
    limit(n: number) {
      return makeCollectionRef(colPath, filters, orderField, n);
    },
    async get() {
      const prefix = `${colPath}/`;
      let docs = Array.from(store.entries())
        .filter(([k]) => {
          if (!k.startsWith(prefix)) return false;
          const rest = k.slice(prefix.length);
          return !rest.includes('/');
        })
        .map(([k, v]) => ({
          id: k.slice(prefix.length),
          exists: true,
          ref: makeDocRef(k),
          data: () => ({ ...v }),
        }));

      for (const f of filters) {
        docs = docs.filter((d) => d.data()[f.field] === f.value);
      }

      if (orderField) {
        docs.sort((a, b) =>
          String(a.data()[orderField] ?? '').localeCompare(String(b.data()[orderField] ?? '')),
        );
      }

      if (typeof limitCount === 'number') {
        docs = docs.slice(0, limitCount);
      }

      return {
        empty: docs.length === 0,
        size: docs.length,
        docs,
      };
    },
  };
}

const mockDb = {
  collection(name: string) {
    return makeCollectionRef(name);
  },
  batch() {
    const ops: Array<() => Promise<void>> = [];
    return {
      set(ref: ReturnType<typeof makeDocRef>, data: DocData, opts?: { merge?: boolean }) {
        ops.push(() => ref.set(data, opts));
      },
      update(ref: ReturnType<typeof makeDocRef>, data: DocData) {
        ops.push(() => ref.update(data));
      },
      delete(ref: ReturnType<typeof makeDocRef>) {
        ops.push(() => ref.delete());
      },
      async commit() {
        for (const op of ops) {
          await op();
        }
      },
    };
  },
};

vi.mock('@/lib/firebase-admin', () => ({
  getAdminAuth: () => ({
    verifyIdToken: mockVerifyIdToken,
    revokeRefreshTokens: mockRevokeRefreshTokens,
    deleteUser: mockDeleteUser,
    getUserByEmail: mockGetUserByEmail,
  }),
  getAdminDb: () => mockDb,
  getAdminBucket: () => ({
    deleteFiles: mockDeleteFiles,
  }),
}));

import { GET as healthGet } from '@/app/api/health/route';
import { POST as sessionPost } from '@/app/api/auth/session/route';
import { GET as allowlistGet, POST as allowlistPost } from '@/app/api/admin/allowlist/route';
import { POST as pinSetPost } from '@/app/api/parent-pin/set/route';
import { POST as deckPublishPost } from '@/app/api/decks/[deckId]/publish/route';
import { POST as deckDeletePost } from '@/app/api/decks/[deckId]/delete/route';

function makeAuthRequest(url: string, options: { method?: string; token?: string; body?: unknown } = {}) {
  const headers = new Headers();
  if (options.token) headers.set('Authorization', `Bearer ${options.token}`);
  if (options.body !== undefined) headers.set('Content-Type', 'application/json');
  return new Request(url, {
    method: options.method ?? 'POST',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe('Sprint 1 API Routes (Node env)', () => {
  beforeEach(() => {
    store.clear();
    resetRateLimitsForTests();
    vi.clearAllMocks();
    process.env.BOOTSTRAP_ADMIN_EMAILS = 'parent@family.test';
    process.env.GIALAXY_REGION = 'asia-southeast1';
    process.env.GIALAXY_USE_MOCKS = 'true';
  });

  it('GET /api/health returns 200 with region and mocksEnabled', async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      status: 'ok',
      region: 'asia-southeast1',
      mocksEnabled: true,
    });
  });

  it('POST /api/auth/session bootstraps allowlist + 2 starter decks, binds learner UID, and deletes outsiders', async () => {
    // Missing token -> 401
    const noToken = await sessionPost(makeAuthRequest('http://localhost/api/auth/session'));
    expect(noToken.status).toBe(401);

    // Bootstrap parent sign-in -> seeds allowlist & 2 starter decks
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: 'parent-1',
      email: 'Parent@Family.Test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });

    const parentRes = await sessionPost(
      makeAuthRequest('http://localhost/api/auth/session', { token: 'parent-tok' }),
    );
    expect(parentRes.status).toBe(200);
    expect(mockVerifyIdToken).toHaveBeenCalledWith('parent-tok', true);
    const parentJson = await parentRes.json();
    expect(parentJson).toEqual({
      role: 'PARENT_ADMIN',
      email: 'parent@family.test',
      linkedLearnerId: null,
      starterDecksSeeded: true,
    });
    expect(store.has('decks/starter-grade4-science')).toBe(true);
    expect(store.has('decks/starter-ph-geography')).toBe(true);

    // Outsider sign-in -> revokes tokens + deletes user + returns 403
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: 'outsider-1',
      email: 'stranger@outside.test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    const outRes = await sessionPost(
      makeAuthRequest('http://localhost/api/auth/session', { token: 'outsider-tok' }),
    );
    expect(outRes.status).toBe(403);
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('outsider-1');
    expect(mockDeleteUser).toHaveBeenCalledWith('outsider-1');

    // Learner sign-in binds linkedUid automatically
    store.set('familyAllowlist/kid@family.test', {
      email: 'kid@family.test',
      role: 'LEARNER',
      enabled: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    store.set('learners/maya-1', {
      displayName: 'Maya',
      linkedEmail: 'kid@family.test',
      linkedUid: null,
      active: true,
    });
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: 'kid-uid-1',
      email: 'kid@family.test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    const kidRes = await sessionPost(
      makeAuthRequest('http://localhost/api/auth/session', { token: 'kid-tok' }),
    );
    expect(kidRes.status).toBe(200);
    const kidJson = await kidRes.json();
    expect(kidJson.linkedLearnerId).toBe('maya-1');
    expect(store.get('learners/maya-1')?.linkedUid).toBe('kid-uid-1');

    // Duplicate linkedEmail returns 409
    store.set('learners/maya-dup', {
      displayName: 'Maya Copy',
      linkedEmail: 'kid@family.test',
      linkedUid: null,
      active: true,
    });
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: 'kid-uid-1',
      email: 'kid@family.test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });
    const dupRes = await sessionPost(
      makeAuthRequest('http://localhost/api/auth/session', { token: 'kid-tok' }),
    );
    expect(dupRes.status).toBe(409);
  });

  it('GET & POST /api/admin/allowlist enforces PARENT_ADMIN, blocks LAST_ADMIN lockout, and revokes tokens on disable', async () => {
    store.set('familyAllowlist/parent@family.test', {
      email: 'parent@family.test',
      role: 'PARENT_ADMIN',
      enabled: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    mockVerifyIdToken.mockResolvedValue({
      uid: 'parent-1',
      email: 'parent@family.test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });

    // Cannot disable last enabled PARENT_ADMIN
    const lastAdminRes = await allowlistPost(
      makeAuthRequest('http://localhost/api/admin/allowlist', {
        token: 'p-tok',
        body: { action: 'DISABLE', email: 'parent@family.test' },
      }),
    );
    expect(lastAdminRes.status).toBe(409);
    expect((await lastAdminRes.json()).code).toBe('LAST_ADMIN');

    // Upsert learner email & disable it -> revokes tokens
    const addRes = await allowlistPost(
      makeAuthRequest('http://localhost/api/admin/allowlist', {
        token: 'p-tok',
        body: { action: 'UPSERT', email: 'Kid@Family.Test', role: 'LEARNER' },
      }),
    );
    expect(addRes.status).toBe(200);

    mockGetUserByEmail.mockResolvedValueOnce({ uid: 'kid-uid-9' });
    const disableRes = await allowlistPost(
      makeAuthRequest('http://localhost/api/admin/allowlist', {
        token: 'p-tok',
        body: { action: 'DISABLE', email: 'kid@family.test' },
      }),
    );
    expect(disableRes.status).toBe(200);
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith('kid-uid-9');

    const listRes = await allowlistGet(
      makeAuthRequest('http://localhost/api/admin/allowlist', { method: 'GET', token: 'p-tok' }),
    );
    expect(listRes.status).toBe(200);
    const listed = await listRes.json();
    expect(listed.entries).toHaveLength(2);
  });

  it('POST /api/parent-pin/set enforces format, re-auth guard after setup, and rate limiting', async () => {
    store.set('familyAllowlist/parent@family.test', {
      email: 'parent@family.test',
      role: 'PARENT_ADMIN',
      enabled: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });

    const staleAuthTime = Math.floor(Date.now() / 1000) - 600;
    mockVerifyIdToken.mockResolvedValue({
      uid: 'parent-1',
      email: 'parent@family.test',
      email_verified: true,
      auth_time: staleAuthTime,
    });

    // Bad format -> 400
    const badRes = await pinSetPost(
      makeAuthRequest('http://localhost/api/parent-pin/set', {
        token: 'p-tok',
        body: { newPin: '12' },
      }),
    );
    expect(badRes.status).toBe(400);

    // Initial PIN setup allowed with no existing PIN
    const initRes = await pinSetPost(
      makeAuthRequest('http://localhost/api/parent-pin/set', {
        token: 'p-tok',
        body: { newPin: '2468' },
      }),
    );
    expect(initRes.status).toBe(200);

    // Existing PIN + stale auth_time + missing currentPin -> 403 PIN_REAUTH_REQUIRED
    const blockedRes = await pinSetPost(
      makeAuthRequest('http://localhost/api/parent-pin/set', {
        token: 'p-tok',
        body: { newPin: '9999' },
      }),
    );
    expect(blockedRes.status).toBe(403);
    expect((await blockedRes.json()).code).toBe('PIN_REAUTH_REQUIRED');

    // Valid currentPin -> 200
    const { pinHash, pinSalt } = await hashParentPin('2468');
    store.set('householdConfig/default', { pinHash, pinSalt, updatedAt: '2026-12-01T00:00:00.000Z' });
    const okRes = await pinSetPost(
      makeAuthRequest('http://localhost/api/parent-pin/set', {
        token: 'p-tok',
        body: { newPin: '1357', currentPin: '2468' },
      }),
    );
    expect(okRes.status).toBe(200);

    // Fresh Google sign-in (< 5 min) resets PIN without currentPin
    mockVerifyIdToken.mockResolvedValue({
      uid: 'parent-1',
      email: 'parent@family.test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000) - 10,
    });
    const freshRes = await pinSetPost(
      makeAuthRequest('http://localhost/api/parent-pin/set', {
        token: 'p-tok',
        body: { newPin: '7777' },
      }),
    );
    expect(freshRes.status).toBe(200);

    // Rate limit hits 429 after 10 requests in 15 minutes
    let hitRateLimit = false;
    for (let i = 0; i < 10; i += 1) {
      const r = await pinSetPost(
        makeAuthRequest('http://localhost/api/parent-pin/set', {
          token: 'p-tok',
          body: { newPin: '12' },
        }),
      );
      if (r.status === 429) {
        hitRateLimit = true;
        break;
      }
    }
    expect(hitRateLimit).toBe(true);
  });

  it('POST /api/decks/[deckId]/publish enforces review-flag lock, bumps deckVersion, and /delete cleans up', async () => {
    store.set('familyAllowlist/parent@family.test', {
      email: 'parent@family.test',
      role: 'PARENT_ADMIN',
      enabled: true,
      createdAt: '2026-12-01T00:00:00.000Z',
    });
    mockVerifyIdToken.mockResolvedValue({
      uid: 'parent-1',
      email: 'parent@family.test',
      email_verified: true,
      auth_time: Math.floor(Date.now() / 1000),
    });

    store.set('decks/d1', {
      schemaVersion: 1,
      deckVersion: 1,
      publishState: 'DRAFT_REVIEW',
      title: { en: 'Test Deck' },
      subject: 'Science',
      primaryLocale: 'en',
      questionCount: 1,
      unresolvedReviewFlagsCount: 1,
      hasUnpublishedChanges: true,
    });

    // Unresolved review flag -> 409 REVIEW_FLAGS_OPEN
    store.set('decks/d1/draftQuestions/q1', {
      id: 'q1',
      type: 'SINGLE_CHOICE',
      orderIndex: 0,
      weight: 1,
      prompt: { en: 'Q1?' },
      options: [
        { id: 'a', text: { en: 'Yes' }, isCorrect: true },
        { id: 'b', text: { en: 'No' }, isCorrect: false },
      ],
      reviewFlags: [{ code: 'VISUAL_VERIFY_REQUIRED', resolved: false }],
    });

    const flagRes = await deckPublishPost(
      makeAuthRequest('http://localhost/api/decks/d1/publish', { token: 'p-tok' }),
      { params: Promise.resolve({ deckId: 'd1' }) },
    );
    expect(flagRes.status).toBe(409);

    // Resolve flag -> publish succeeds (v1 -> PUBLISHED), second publish bumps to v2
    store.set('decks/d1/draftQuestions/q1', {
      id: 'q1',
      type: 'SINGLE_CHOICE',
      orderIndex: 0,
      weight: 1,
      prompt: { en: 'Q1?' },
      options: [
        { id: 'a', text: { en: 'Yes' }, isCorrect: true },
        { id: 'b', text: { en: 'No' }, isCorrect: false },
      ],
      reviewFlags: [{ code: 'VISUAL_VERIFY_REQUIRED', resolved: true }],
    });
    store.set('decks/d1/questions/stale-q', { id: 'stale-q' });

    const pub1 = await deckPublishPost(
      makeAuthRequest('http://localhost/api/decks/d1/publish', { token: 'p-tok' }),
      { params: Promise.resolve({ deckId: 'd1' }) },
    );
    expect(pub1.status).toBe(200);
    expect(await pub1.json()).toEqual({ deckVersion: 1, questionCount: 1 });
    expect(store.has('decks/d1/questions/stale-q')).toBe(false);
    expect(store.has('decks/d1/questions/q1')).toBe(true);

    const pub2 = await deckPublishPost(
      makeAuthRequest('http://localhost/api/decks/d1/publish', { token: 'p-tok' }),
      { params: Promise.resolve({ deckId: 'd1' }) },
    );
    expect(pub2.status).toBe(200);
    expect(await pub2.json()).toEqual({ deckVersion: 2, questionCount: 1 });

    // Delete deck cleans up subcollections + storage prefix
    const delRes = await deckDeletePost(
      makeAuthRequest('http://localhost/api/decks/d1/delete', { token: 'p-tok' }),
      { params: Promise.resolve({ deckId: 'd1' }) },
    );
    expect(delRes.status).toBe(200);
    expect(store.has('decks/d1')).toBe(false);
    expect(store.has('decks/d1/questions/q1')).toBe(false);
    expect(mockDeleteFiles).toHaveBeenCalledWith({ prefix: 'decks/d1/media/' });
  });
});

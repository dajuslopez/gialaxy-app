import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AllowlistRoleSchema, type AllowlistEntry } from '@/domain/schemas';
import { checkRateLimit, verifyRequestAuth } from '@/lib/auth-guard';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { logStructured } from '@/lib/logger';

const MutateAllowlistSchema = z.object({
  action: z.enum(['UPSERT', 'DISABLE']),
  email: z.string().email().transform((e) => e.trim().toLowerCase()),
  role: AllowlistRoleSchema.optional(),
});

export async function GET(req: Request) {
  const start = Date.now();
  const route = '/api/admin/allowlist';

  const authRes = await verifyRequestAuth(req, 'PARENT_ADMIN');
  if (!authRes.ok) {
    logStructured({ severity: 'WARNING', route, status: authRes.status, durationMs: Date.now() - start, code: authRes.code });
    return authRes.response;
  }

  const snap = await getAdminDb()
    .collection('familyAllowlist')
    .orderBy('createdAt', 'asc')
    .get();

  const entries: AllowlistEntry[] = snap.docs.map((d) => {
    const data = d.data() as Partial<AllowlistEntry>;
    return {
      email: (data.email ?? d.id).toLowerCase(),
      role: data.role ?? 'LEARNER',
      enabled: Boolean(data.enabled),
      createdAt: data.createdAt ?? '',
      ...(data.updatedAt ? { updatedAt: data.updatedAt } : {}),
    };
  });

  logStructured({ severity: 'INFO', route, status: 200, durationMs: Date.now() - start });
  return NextResponse.json({ entries }, { status: 200 });
}

export async function POST(req: Request) {
  const start = Date.now();
  const route = '/api/admin/allowlist';

  const authRes = await verifyRequestAuth(req, 'PARENT_ADMIN');
  if (!authRes.ok) {
    logStructured({ severity: 'WARNING', route, status: authRes.status, durationMs: Date.now() - start, code: authRes.code });
    return authRes.response;
  }

  const rl = checkRateLimit(`allowlist:${authRes.auth.uid}`, 30, 60_000);
  if (!rl.allowed) {
    logStructured({ severity: 'WARNING', route, status: 429, durationMs: Date.now() - start, code: 'RATE_LIMITED' });
    return NextResponse.json(
      { code: 'RATE_LIMITED', error: 'Too many requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ code: 'INVALID_JSON', error: 'Invalid request JSON' }, { status: 400 });
  }

  const parsed = MutateAllowlistSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { code: 'INVALID_PAYLOAD', error: parsed.error.issues[0]?.message ?? 'Invalid allowlist payload' },
      { status: 400 },
    );
  }

  const { action, email } = parsed.data;
  const db = getAdminDb();
  const col = db.collection('familyAllowlist');
  const docRef = col.doc(email);
  const existingSnap = await docRef.get();
  const existing = existingSnap.exists ? (existingSnap.data() as Partial<AllowlistEntry>) : undefined;

  const targetRole = parsed.data.role ?? existing?.role ?? 'LEARNER';
  const nextEnabled = action === 'UPSERT';
  const wasEnabledParent = existing?.enabled === true && existing?.role === 'PARENT_ADMIN';
  const willStopBeingEnabledParent =
    wasEnabledParent && (!nextEnabled || targetRole !== 'PARENT_ADMIN');

  if (willStopBeingEnabledParent) {
    const enabledParentsSnap = await col
      .where('role', '==', 'PARENT_ADMIN')
      .where('enabled', '==', true)
      .get();

    if (enabledParentsSnap.size <= 1) {
      logStructured({ severity: 'WARNING', route, status: 409, durationMs: Date.now() - start, code: 'LAST_ADMIN' });
      return NextResponse.json(
        {
          code: 'LAST_ADMIN',
          error: 'You cannot disable or demote the last enabled Parent Administrator.',
        },
        { status: 409 },
      );
    }
  }

  const now = new Date().toISOString();
  const entry: AllowlistEntry = {
    email,
    role: targetRole,
    enabled: nextEnabled,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };

  await docRef.set(entry, { merge: true });

  // Immediately revoke refresh tokens when disabling or demoting a user
  if (!nextEnabled || (existing?.role === 'PARENT_ADMIN' && targetRole === 'LEARNER')) {
    try {
      const userRecord = await getAdminAuth().getUserByEmail(email);
      await getAdminAuth().revokeRefreshTokens(userRecord.uid);
    } catch {
      // User may not have signed in yet
    }
  }

  logStructured({ severity: 'INFO', route, status: 200, durationMs: Date.now() - start });
  return NextResponse.json({ entry }, { status: 200 });
}

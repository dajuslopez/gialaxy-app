import { NextResponse } from 'next/server';
import { STARTER_DECK_BUNDLES } from '@/domain/starter-decks';
import type { AllowlistRole } from '@/domain/schemas';
import { extractBearerToken } from '@/lib/auth-guard';
import { getAdminAuth, getAdminDb } from '@/lib/firebase-admin';
import { logStructured } from '@/lib/logger';

function parseBootstrapAdminEmails(): string[] {
  const raw = process.env.BOOTSTRAP_ADMIN_EMAILS ?? '';
  return raw
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter((e) => e.includes('@'));
}

async function seedStarterDecksIdempotently(): Promise<boolean> {
  const db = getAdminDb();
  let seededAny = false;

  for (const bundle of STARTER_DECK_BUNDLES) {
    const deckRef = db.collection('decks').doc(bundle.deckId);
    const snap = await deckRef.get();
    if (snap.exists) continue;

    const batch = db.batch();
    batch.set(deckRef, bundle.deck);
    for (const q of bundle.questions) {
      batch.set(deckRef.collection('draftQuestions').doc(q.id), q);
      batch.set(deckRef.collection('questions').doc(q.id), q);
    }
    await batch.commit();
    seededAny = true;
  }

  return seededAny;
}

async function rejectAndDeleteOutsider(uid: string): Promise<void> {
  const adminAuth = getAdminAuth();
  try {
    await adminAuth.revokeRefreshTokens(uid);
  } catch {
    // Ignore revoke errors during cleanup
  }
  try {
    await adminAuth.deleteUser(uid);
  } catch {
    // Ignore already-deleted user
  }
}

export async function POST(req: Request) {
  const start = Date.now();
  const route = '/api/auth/session';

  const token = extractBearerToken(req);
  if (!token) {
    logStructured({ severity: 'WARNING', route, status: 401, durationMs: Date.now() - start, code: 'MISSING_AUTH_TOKEN' });
    return NextResponse.json(
      { code: 'MISSING_AUTH_TOKEN', error: 'Missing Authorization Bearer token' },
      { status: 401 },
    );
  }

  const adminAuth = getAdminAuth();
  const db = getAdminDb();

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(token, true);
  } catch {
    logStructured({ severity: 'WARNING', route, status: 401, durationMs: Date.now() - start, code: 'INVALID_OR_REVOKED_TOKEN' });
    return NextResponse.json(
      { code: 'INVALID_OR_REVOKED_TOKEN', error: 'Invalid or revoked ID token' },
      { status: 401 },
    );
  }

  const normalizedEmail = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  if (!normalizedEmail || decoded.email_verified !== true) {
    await rejectAndDeleteOutsider(decoded.uid);
    logStructured({ severity: 'WARNING', route, status: 403, durationMs: Date.now() - start, code: 'EMAIL_NOT_VERIFIED' });
    return NextResponse.json(
      { code: 'EMAIL_NOT_VERIFIED', error: 'A verified Google account email is required.' },
      { status: 403 },
    );
  }

  // Bootstrap allowlist & starter decks when familyAllowlist is empty
  let starterDecksSeeded = false;
  const allowlistCol = db.collection('familyAllowlist');
  const existingAny = await allowlistCol.limit(1).get();
  if (existingAny.empty) {
    const bootstrapEmails = parseBootstrapAdminEmails();
    if (bootstrapEmails.length > 0) {
      const now = new Date().toISOString();
      const batch = db.batch();
      for (const email of bootstrapEmails) {
        batch.set(allowlistCol.doc(email), {
          email,
          role: 'PARENT_ADMIN',
          enabled: true,
          createdAt: now,
          updatedAt: now,
        });
      }
      await batch.commit();
      starterDecksSeeded = await seedStarterDecksIdempotently();
    }
  }

  const allowSnap = await allowlistCol.doc(normalizedEmail).get();
  const allowData = allowSnap.exists
    ? (allowSnap.data() as { role?: AllowlistRole; enabled?: boolean })
    : undefined;

  if (!allowSnap.exists || allowData?.enabled !== true || !allowData.role) {
    await rejectAndDeleteOutsider(decoded.uid);
    logStructured({ severity: 'WARNING', route, status: 403, durationMs: Date.now() - start, code: 'NOT_ALLOWLISTED' });
    return NextResponse.json(
      {
        code: 'NOT_ALLOWLISTED',
        error: 'This is a private household study app. Your Google account is not on the family allowlist.',
      },
      { status: 403 },
    );
  }

  // Ensure starter decks exist for parent sign-in even if allowlist was pre-seeded
  if (allowData.role === 'PARENT_ADMIN' && !starterDecksSeeded) {
    starterDecksSeeded = await seedStarterDecksIdempotently();
  }

  let linkedLearnerId: string | null = null;
  if (allowData.role === 'LEARNER') {
    const learnersSnap = await db
      .collection('learners')
      .where('linkedEmail', '==', normalizedEmail)
      .where('active', '==', true)
      .get();

    if (learnersSnap.size > 1) {
      logStructured({ severity: 'ERROR', route, status: 409, durationMs: Date.now() - start, code: 'DUPLICATE_LINKED_EMAIL' });
      return NextResponse.json(
        {
          code: 'DUPLICATE_LINKED_EMAIL',
          error: 'Multiple active child profiles share this email. Ask a parent to resolve duplicates.',
        },
        { status: 409 },
      );
    }

    if (learnersSnap.size === 1) {
      const learnerDoc = learnersSnap.docs[0]!;
      linkedLearnerId = learnerDoc.id;
      if (learnerDoc.data().linkedUid !== decoded.uid) {
        await learnerDoc.ref.update({ linkedUid: decoded.uid });
      }
    }
  }

  logStructured({ severity: 'INFO', route, status: 200, durationMs: Date.now() - start });
  return NextResponse.json(
    {
      role: allowData.role,
      email: normalizedEmail,
      linkedLearnerId,
      starterDecksSeeded,
    },
    { status: 200 },
  );
}

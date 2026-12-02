import { NextResponse } from 'next/server';
import { checkRateLimit, verifyRequestAuth } from '@/lib/auth-guard';
import { getAdminBucket, getAdminDb } from '@/lib/firebase-admin';
import { logStructured } from '@/lib/logger';

const MAX_BATCH_OPS = 450;

interface RouteContext {
  params: Promise<{ deckId: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  const start = Date.now();
  const route = '/api/decks/[deckId]/delete';
  const { deckId } = await context.params;

  const authRes = await verifyRequestAuth(req, 'PARENT_ADMIN');
  if (!authRes.ok) {
    logStructured({ severity: 'WARNING', route, status: authRes.status, durationMs: Date.now() - start, code: authRes.code });
    return authRes.response;
  }

  const rl = checkRateLimit(`delete:${authRes.auth.uid}`, 20, 60_000);
  if (!rl.allowed) {
    logStructured({ severity: 'WARNING', route, status: 429, durationMs: Date.now() - start, code: 'RATE_LIMITED' });
    return NextResponse.json(
      { code: 'RATE_LIMITED', error: 'Too many delete requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  const db = getAdminDb();
  const deckRef = db.collection('decks').doc(deckId);
  const [draftSnap, pubSnap] = await Promise.all([
    deckRef.collection('draftQuestions').get(),
    deckRef.collection('questions').get(),
  ]);

  const refsToDelete: FirebaseFirestore.DocumentReference[] = [
    ...draftSnap.docs.map((d) => d.ref),
    ...pubSnap.docs.map((d) => d.ref),
    deckRef,
  ];

  for (let i = 0; i < refsToDelete.length; i += MAX_BATCH_OPS) {
    const slice = refsToDelete.slice(i, i + MAX_BATCH_OPS);
    const batch = db.batch();
    for (const ref of slice) {
      batch.delete(ref);
    }
    await batch.commit();
  }

  // Clean up any associated deck media files in Cloud Storage
  try {
    const bucket = getAdminBucket();
    await bucket.deleteFiles({ prefix: `decks/${deckId}/media/` });
  } catch {
    // Ignore storage cleanup error when no media files or bucket not provisioned in local mock
  }

  logStructured({ severity: 'INFO', route, status: 200, durationMs: Date.now() - start });
  return NextResponse.json({ deleted: true }, { status: 200 });
}

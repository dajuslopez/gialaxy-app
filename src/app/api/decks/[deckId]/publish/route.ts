import { NextResponse } from 'next/server';
import { PublishedQuestionDocSchema, type PublishedQuestionDoc } from '@/domain/schemas';
import { checkRateLimit, verifyRequestAuth } from '@/lib/auth-guard';
import { getAdminDb } from '@/lib/firebase-admin';
import { logStructured } from '@/lib/logger';

const MAX_BATCH_OPS = 450;
const MAX_DECK_QUESTIONS = 200;

interface RouteContext {
  params: Promise<{ deckId: string }>;
}

export async function POST(req: Request, context: RouteContext) {
  const start = Date.now();
  const route = '/api/decks/[deckId]/publish';
  const { deckId } = await context.params;

  const authRes = await verifyRequestAuth(req, 'PARENT_ADMIN');
  if (!authRes.ok) {
    logStructured({ severity: 'WARNING', route, status: authRes.status, durationMs: Date.now() - start, code: authRes.code });
    return authRes.response;
  }

  const rl = checkRateLimit(`publish:${authRes.auth.uid}`, 20, 60_000);
  if (!rl.allowed) {
    logStructured({ severity: 'WARNING', route, status: 429, durationMs: Date.now() - start, code: 'RATE_LIMITED' });
    return NextResponse.json(
      { code: 'RATE_LIMITED', error: 'Too many publish requests. Please wait a moment.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  const db = getAdminDb();
  const deckRef = db.collection('decks').doc(deckId);
  const deckSnap = await deckRef.get();
  if (!deckSnap.exists) {
    logStructured({ severity: 'WARNING', route, status: 404, durationMs: Date.now() - start, code: 'DECK_NOT_FOUND' });
    return NextResponse.json({ code: 'DECK_NOT_FOUND', error: 'Deck not found' }, { status: 404 });
  }

  const deckData = deckSnap.data() as { deckVersion?: number; publishState?: string };
  const draftSnap = await deckRef.collection('draftQuestions').get();

  if (draftSnap.empty || draftSnap.size > MAX_DECK_QUESTIONS) {
    logStructured({ severity: 'WARNING', route, status: 400, durationMs: Date.now() - start, code: 'INVALID_QUESTION_COUNT' });
    return NextResponse.json(
      {
        code: 'INVALID_QUESTION_COUNT',
        error: `Decks must contain between 1 and ${MAX_DECK_QUESTIONS} questions before publishing.`,
      },
      { status: 400 },
    );
  }

  const rawDrafts: Array<Record<string, unknown> & { id: string }> = draftSnap.docs
    .map((d): Record<string, unknown> & { id: string } => ({
      ...(d.data() as Record<string, unknown>),
      id: d.id,
    }))
    .sort((a, b) => Number(a.orderIndex ?? 0) - Number(b.orderIndex ?? 0));

  // Enforce zero unresolved review flags and zero UNSUPPORTED_TYPE_FALLBACK stubs
  for (const raw of rawDrafts) {
    if (raw.type === 'UNSUPPORTED_TYPE_FALLBACK') {
      logStructured({ severity: 'WARNING', route, status: 409, durationMs: Date.now() - start, code: 'REVIEW_FLAGS_OPEN' });
      return NextResponse.json(
        {
          code: 'REVIEW_FLAGS_OPEN',
          error: 'Resolve or remove all unsupported question stubs before publishing.',
        },
        { status: 409 },
      );
    }
    const flags = Array.isArray(raw.reviewFlags)
      ? (raw.reviewFlags as Array<{ resolved?: boolean }>)
      : [];
    if (flags.some((f) => f.resolved !== true)) {
      logStructured({ severity: 'WARNING', route, status: 409, durationMs: Date.now() - start, code: 'REVIEW_FLAGS_OPEN' });
      return NextResponse.json(
        {
          code: 'REVIEW_FLAGS_OPEN',
          error: 'Resolve all open review flags before publishing this deck.',
        },
        { status: 409 },
      );
    }
  }

  const validated: PublishedQuestionDoc[] = [];
  for (let i = 0; i < rawDrafts.length; i += 1) {
    const parsed = PublishedQuestionDocSchema.safeParse({
      ...rawDrafts[i],
      orderIndex: i,
    });
    if (!parsed.success) {
      logStructured({ severity: 'WARNING', route, status: 400, durationMs: Date.now() - start, code: 'INVALID_DRAFT_QUESTION' });
      return NextResponse.json(
        {
          code: 'INVALID_DRAFT_QUESTION',
          error: `Question #${i + 1} failed validation: ${parsed.error.issues[0]?.message ?? 'Invalid shape'}`,
        },
        { status: 400 },
      );
    }
    validated.push(parsed.data);
  }

  const existingPublishedSnap = await deckRef.collection('questions').get();
  const nextIds = new Set(validated.map((q) => q.id));
  const staleRefs = existingPublishedSnap.docs
    .filter((d) => !nextIds.has(d.id))
    .map((d) => d.ref);

  const nextDeckVersion =
    deckData.publishState === 'PUBLISHED' ? Number(deckData.deckVersion ?? 1) + 1 : Number(deckData.deckVersion ?? 1);
  const now = new Date().toISOString();

  // Execute chunked batch writes (<= 450 ops per batch)
  type Op =
    | { kind: 'delete'; ref: FirebaseFirestore.DocumentReference }
    | { kind: 'set'; ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown> }
    | { kind: 'update'; ref: FirebaseFirestore.DocumentReference; data: Record<string, unknown> };

  const ops: Op[] = [
    ...staleRefs.map((ref) => ({ kind: 'delete' as const, ref })),
    ...validated.map((q) => ({
      kind: 'set' as const,
      ref: deckRef.collection('questions').doc(q.id),
      data: q as unknown as Record<string, unknown>,
    })),
    {
      kind: 'update' as const,
      ref: deckRef,
      data: {
        publishState: 'PUBLISHED',
        deckVersion: nextDeckVersion,
        questionCount: validated.length,
        unresolvedReviewFlagsCount: 0,
        hasUnpublishedChanges: false,
        updatedAt: now,
      },
    },
  ];

  for (let i = 0; i < ops.length; i += MAX_BATCH_OPS) {
    const slice = ops.slice(i, i + MAX_BATCH_OPS);
    const batch = db.batch();
    for (const op of slice) {
      if (op.kind === 'delete') {
        batch.delete(op.ref);
      } else if (op.kind === 'set') {
        batch.set(op.ref, op.data);
      } else {
        batch.update(op.ref, op.data);
      }
    }
    await batch.commit();
  }

  logStructured({ severity: 'INFO', route, status: 200, durationMs: Date.now() - start });
  return NextResponse.json(
    {
      deckVersion: nextDeckVersion,
      questionCount: validated.length,
    },
    { status: 200 },
  );
}

import { NextResponse } from 'next/server';
import { z } from 'zod';
import { checkRateLimit, verifyRequestAuth } from '@/lib/auth-guard';
import { getAdminDb } from '@/lib/firebase-admin';
import { logStructured } from '@/lib/logger';
import { hashParentPin, isValidPinFormat, verifyParentPin } from '@/lib/pin-crypto';

const SetPinBodySchema = z.object({
  newPin: z.string(),
  currentPin: z.string().optional(),
});

const FRESH_AUTH_WINDOW_SECONDS = 300;

export async function POST(req: Request) {
  const start = Date.now();
  const route = '/api/parent-pin/set';

  const authRes = await verifyRequestAuth(req, 'PARENT_ADMIN');
  if (!authRes.ok) {
    logStructured({ severity: 'WARNING', route, status: authRes.status, durationMs: Date.now() - start, code: authRes.code });
    return authRes.response;
  }

  const rl = checkRateLimit(`pin-set:${authRes.auth.uid}`, 10, 15 * 60_000);
  if (!rl.allowed) {
    logStructured({ severity: 'WARNING', route, status: 429, durationMs: Date.now() - start, code: 'RATE_LIMITED' });
    return NextResponse.json(
      { code: 'RATE_LIMITED', error: 'Too many PIN change attempts. Please wait before trying again.' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ code: 'INVALID_JSON', error: 'Invalid request JSON' }, { status: 400 });
  }

  const parsed = SetPinBodySchema.safeParse(body);
  if (!parsed.success || !isValidPinFormat(parsed.data.newPin)) {
    logStructured({ severity: 'WARNING', route, status: 400, durationMs: Date.now() - start, code: 'INVALID_PIN' });
    return NextResponse.json(
      { code: 'INVALID_PIN', error: 'Parent PIN must be 4 to 6 numeric digits.' },
      { status: 400 },
    );
  }

  const configRef = getAdminDb().collection('householdConfig').doc('default');
  const existingSnap = await configRef.get();
  const existing = existingSnap.exists
    ? (existingSnap.data() as { pinHash?: string; pinSalt?: string })
    : undefined;

  if (existing?.pinHash && existing?.pinSalt) {
    const nowSec = Math.floor(Date.now() / 1000);
    const hasFreshGoogleAuth = nowSec - authRes.auth.authTime < FRESH_AUTH_WINDOW_SECONDS;
    const hasValidCurrentPin =
      typeof parsed.data.currentPin === 'string' &&
      (await verifyParentPin(parsed.data.currentPin, existing.pinHash, existing.pinSalt));

    if (!hasValidCurrentPin && !hasFreshGoogleAuth) {
      logStructured({ severity: 'WARNING', route, status: 403, durationMs: Date.now() - start, code: 'PIN_REAUTH_REQUIRED' });
      return NextResponse.json(
        {
          code: 'PIN_REAUTH_REQUIRED',
          error: 'Enter your current Parent PIN or sign in again with Google (within 5 minutes) to reset it.',
        },
        { status: 403 },
      );
    }
  }

  const { pinHash, pinSalt } = await hashParentPin(parsed.data.newPin);
  const updatedAt = new Date().toISOString();
  await configRef.set({ pinHash, pinSalt, updatedAt }, { merge: true });

  logStructured({ severity: 'INFO', route, status: 200, durationMs: Date.now() - start });
  return NextResponse.json({ updatedAt }, { status: 200 });
}

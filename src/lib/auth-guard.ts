import { NextResponse } from 'next/server';
import type { DecodedIdToken } from 'firebase-admin/auth';
import type { AllowlistRole } from '@/domain/schemas';
import { getAdminAuth, getAdminDb } from './firebase-admin';

export interface VerifiedRequestAuth {
  uid: string;
  email: string;
  role: AllowlistRole;
  authTime: number;
  decodedToken: DecodedIdToken;
}

export type VerifyAuthResult =
  | { ok: true; auth: VerifiedRequestAuth }
  | { ok: false; response: NextResponse; status: number; code: string };

const rateBuckets = new Map<string, number[]>();

/**
 * In-memory per-UID / per-key sliding-window rate limiter.
 */
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
  nowMs: number = Date.now(),
): { allowed: boolean; retryAfterSec: number } {
  const cutoff = nowMs - windowMs;
  const existing = (rateBuckets.get(key) ?? []).filter((ts) => ts > cutoff);

  if (existing.length >= maxRequests) {
    const oldest = existing[0] ?? nowMs;
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
    rateBuckets.set(key, existing);
    return { allowed: false, retryAfterSec };
  }

  existing.push(nowMs);
  rateBuckets.set(key, existing);
  return { allowed: true, retryAfterSec: 0 };
}

export function resetRateLimitsForTests(): void {
  rateBuckets.clear();
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.get('authorization') ?? req.headers.get('Authorization');
  if (!header) return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  return match?.[1]?.trim() || null;
}

/**
 * Verifies Authorization: Bearer <idToken> with checkRevoked = true, email_verified === true,
 * and live enabled familyAllowlist/{email.lower()} verification.
 */
export async function verifyRequestAuth(
  req: Request,
  requiredRole?: AllowlistRole,
): Promise<VerifyAuthResult> {
  const token = extractBearerToken(req);
  if (!token) {
    return {
      ok: false,
      status: 401,
      code: 'MISSING_AUTH_TOKEN',
      response: NextResponse.json(
        { code: 'MISSING_AUTH_TOKEN', error: 'Missing Authorization Bearer token' },
        { status: 401 },
      ),
    };
  }

  let decoded: DecodedIdToken;
  try {
    decoded = await getAdminAuth().verifyIdToken(token, true);
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_OR_REVOKED_TOKEN',
      response: NextResponse.json(
        { code: 'INVALID_OR_REVOKED_TOKEN', error: 'Invalid or revoked ID token' },
        { status: 401 },
      ),
    };
  }

  const rawEmail = typeof decoded.email === 'string' ? decoded.email.trim().toLowerCase() : '';
  if (!rawEmail || decoded.email_verified !== true) {
    return {
      ok: false,
      status: 403,
      code: 'EMAIL_NOT_VERIFIED',
      response: NextResponse.json(
        { code: 'EMAIL_NOT_VERIFIED', error: 'Verified Google email required' },
        { status: 403 },
      ),
    };
  }

  const allowlistSnap = await getAdminDb().collection('familyAllowlist').doc(rawEmail).get();
  if (!allowlistSnap.exists) {
    return {
      ok: false,
      status: 403,
      code: 'NOT_ALLOWLISTED',
      response: NextResponse.json(
        { code: 'NOT_ALLOWLISTED', error: 'Account is not in the household allowlist' },
        { status: 403 },
      ),
    };
  }

  const data = allowlistSnap.data() as { role?: AllowlistRole; enabled?: boolean } | undefined;
  if (data?.enabled !== true || (data.role !== 'PARENT_ADMIN' && data.role !== 'LEARNER')) {
    return {
      ok: false,
      status: 403,
      code: 'ACCOUNT_DISABLED',
      response: NextResponse.json(
        { code: 'ACCOUNT_DISABLED', error: 'Account is disabled in the household allowlist' },
        { status: 403 },
      ),
    };
  }

  if (requiredRole === 'PARENT_ADMIN' && data.role !== 'PARENT_ADMIN') {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_ROLE',
      response: NextResponse.json(
        { code: 'FORBIDDEN_ROLE', error: 'Parent administrator privileges required' },
        { status: 403 },
      ),
    };
  }

  return {
    ok: true,
    auth: {
      uid: decoded.uid,
      email: rawEmail,
      role: data.role,
      authTime: decoded.auth_time,
      decodedToken: decoded,
    },
  };
}

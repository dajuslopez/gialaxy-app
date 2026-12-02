export const PIN_REGEX = /^\d{4,6}$/;
export const PIN_PBKDF2_ITERATIONS = 100_000;
export const PIN_SALT_BYTES = 16;
export const PIN_KEY_BYTES = 32;
export const PIN_MAX_FAILURES = 5;
export const PIN_COOLDOWN_MS = 15 * 60 * 1000;
export const PIN_COOLDOWN_STORAGE_KEY = 'gialaxy:pinCooldown:v1';

export interface PinHashResult {
  pinHash: string;
  pinSalt: string;
}

export interface PinCooldownState {
  failedAttempts: number;
  lockedUntilMs: number | null;
}

function getSubtleCrypto(): SubtleCrypto {
  const cryptoObj = globalThis.crypto;
  if (!cryptoObj?.subtle) {
    throw new Error('WebCrypto SubtleCrypto is unavailable in this environment');
  }
  return cryptoObj.subtle;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  if (hex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(hex)) {
    throw new Error('Invalid hexadecimal input');
  }
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  }
  return diff === 0;
}

export function isValidPinFormat(pin: string): boolean {
  return PIN_REGEX.test(pin);
}

/**
 * Hashes a 4-6 digit Parent PIN via isomorphic WebCrypto PBKDF2-SHA256 (100,000 iterations, 16-byte salt).
 */
export async function hashParentPin(
  pin: string,
  existingSaltHex?: string,
): Promise<PinHashResult> {
  if (!isValidPinFormat(pin)) {
    throw new Error('PIN must be 4 to 6 numeric digits');
  }

  const subtle = getSubtleCrypto();
  const salt = existingSaltHex
    ? hexToBytes(existingSaltHex)
    : globalThis.crypto.getRandomValues(new Uint8Array(PIN_SALT_BYTES));

  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(pin),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );

  const derivedBits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: PIN_PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    PIN_KEY_BYTES * 8,
  );

  return {
    pinHash: bytesToHex(new Uint8Array(derivedBits)),
    pinSalt: bytesToHex(salt),
  };
}

/**
 * Verifies a 4-6 digit PIN offline using WebCrypto PBKDF2-SHA256 and constant-time comparison.
 */
export async function verifyParentPin(
  pin: string,
  storedHashHex: string,
  storedSaltHex: string,
): Promise<boolean> {
  if (!isValidPinFormat(pin)) return false;
  try {
    const candidate = await hashParentPin(pin, storedSaltHex);
    return constantTimeEqual(hexToBytes(candidate.pinHash), hexToBytes(storedHashHex));
  } catch {
    return false;
  }
}

export function createInitialPinCooldown(): PinCooldownState {
  return { failedAttempts: 0, lockedUntilMs: null };
}

export function isPinLocked(state: PinCooldownState, nowMs: number = Date.now()): boolean {
  return state.lockedUntilMs !== null && state.lockedUntilMs > nowMs;
}

export function getRemainingCooldownMs(state: PinCooldownState, nowMs: number = Date.now()): number {
  if (state.lockedUntilMs === null) return 0;
  return Math.max(0, state.lockedUntilMs - nowMs);
}

export function recordPinFailure(
  state: PinCooldownState,
  nowMs: number = Date.now(),
): PinCooldownState {
  // If a previous cooldown already expired, reset failure counter cleanly before counting
  const baseFailures =
    state.lockedUntilMs !== null && state.lockedUntilMs <= nowMs ? 0 : state.failedAttempts;
  const nextFailures = baseFailures + 1;
  if (nextFailures >= PIN_MAX_FAILURES) {
    return {
      failedAttempts: nextFailures,
      lockedUntilMs: nowMs + PIN_COOLDOWN_MS,
    };
  }
  return {
    failedAttempts: nextFailures,
    lockedUntilMs: null,
  };
}

export function loadPinCooldownState(): PinCooldownState {
  if (typeof window === 'undefined') return createInitialPinCooldown();
  try {
    const raw = window.localStorage.getItem(PIN_COOLDOWN_STORAGE_KEY);
    if (!raw) return createInitialPinCooldown();
    const parsed = JSON.parse(raw) as Partial<PinCooldownState>;
    return {
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockedUntilMs: typeof parsed.lockedUntilMs === 'number' ? parsed.lockedUntilMs : null,
    };
  } catch {
    return createInitialPinCooldown();
  }
}

export function savePinCooldownState(state: PinCooldownState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PIN_COOLDOWN_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

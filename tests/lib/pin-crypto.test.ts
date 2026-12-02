import { describe, expect, it } from 'vitest';
import {
  createInitialPinCooldown,
  getRemainingCooldownMs,
  hashParentPin,
  isPinLocked,
  isValidPinFormat,
  PIN_COOLDOWN_MS,
  PIN_MAX_FAILURES,
  recordPinFailure,
  verifyParentPin,
} from '@/lib/pin-crypto';

describe('pin-crypto.ts — WebCrypto PBKDF2-SHA256 & 5-attempt 15-min cooldown', () => {
  it('validates 4-6 digit PINs and hashes/verifies offline via PBKDF2-SHA256', async () => {
    expect(isValidPinFormat('1234')).toBe(true);
    expect(isValidPinFormat('123456')).toBe(true);
    expect(isValidPinFormat('123')).toBe(false);
    expect(isValidPinFormat('1234567')).toBe(false);
    expect(isValidPinFormat('12ab')).toBe(false);

    const { pinHash, pinSalt } = await hashParentPin('4829');
    expect(pinHash).toHaveLength(64);
    expect(pinSalt).toHaveLength(32);

    expect(await verifyParentPin('4829', pinHash, pinSalt)).toBe(true);
    expect(await verifyParentPin('4820', pinHash, pinSalt)).toBe(false);
    expect(await verifyParentPin('bad', pinHash, pinSalt)).toBe(false);
    await expect(hashParentPin('12')).rejects.toThrow(/4 to 6/);
  });

  it('triggers a 15-minute cooldown after 5 consecutive failed attempts and resets after expiry', () => {
    const startMs = 1_700_000_000_000;
    let state = createInitialPinCooldown();

    for (let i = 1; i < PIN_MAX_FAILURES; i += 1) {
      state = recordPinFailure(state, startMs + i * 1000);
      expect(isPinLocked(state, startMs + i * 1000)).toBe(false);
      expect(getRemainingCooldownMs(state, startMs + i * 1000)).toBe(0);
    }

    const fifthFailureAt = startMs + 5000;
    state = recordPinFailure(state, fifthFailureAt);
    expect(isPinLocked(state, fifthFailureAt)).toBe(true);
    expect(getRemainingCooldownMs(state, fifthFailureAt)).toBe(PIN_COOLDOWN_MS);

    // After 15 minutes pass, lock clears
    const afterCooldown = fifthFailureAt + PIN_COOLDOWN_MS + 1;
    expect(isPinLocked(state, afterCooldown)).toBe(false);
    const nextFailure = recordPinFailure(state, afterCooldown);
    expect(nextFailure.failedAttempts).toBe(1);
    expect(nextFailure.lockedUntilMs).toBeNull();
  });
});

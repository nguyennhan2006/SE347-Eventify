import { describe, expect, it } from 'vitest';
import { formatCountdown, remainingMs, countdownTone } from '@/lib/countdown';
import { cardLast4, checkoutSchema, formatCardNumber } from './checkout-schema';

const base = {
  fullName: 'Nguyễn Minh Anh',
  email: 'demo@eventify.vn',
  phone: '0901234567',
  method: 'MOMO' as const,
  cardNumber: '',
};

describe('checkoutSchema', () => {
  it('accepts a wallet payment without card number', () => {
    expect(checkoutSchema.safeParse(base).success).toBe(true);
  });

  it('accepts +84 phone numbers and rejects short ones', () => {
    expect(checkoutSchema.safeParse({ ...base, phone: '+84901234567' }).success).toBe(true);
    const bad = checkoutSchema.safeParse({ ...base, phone: '09012' });
    expect(bad.success).toBe(false);
    expect(bad.error?.issues[0]?.path).toEqual(['phone']);
  });

  it('requires 16 card digits only when paying by card', () => {
    const missing = checkoutSchema.safeParse({ ...base, method: 'CARD' });
    expect(missing.error?.issues[0]?.path).toEqual(['cardNumber']);
    const ok = checkoutSchema.safeParse({
      ...base,
      method: 'CARD',
      cardNumber: '4242 4242 4242 4242',
    });
    expect(ok.success).toBe(true);
  });
});

describe('card helpers', () => {
  it('groups digits and strips anything else', () => {
    expect(formatCardNumber('4242-4242 4242424299')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('12345')).toBe('1234 5');
  });

  it('sends only the last four digits', () => {
    expect(cardLast4('4000 0000 0000 0002')).toBe('0002');
  });
});

describe('countdown', () => {
  const now = Date.parse('2026-12-01T12:00:00Z');

  it('counts down to the server deadline and never goes negative', () => {
    expect(remainingMs('2026-12-01T12:05:00Z', now)).toBe(300_000);
    expect(remainingMs('2026-12-01T11:59:00Z', now)).toBe(0);
  });

  it('formats as mm:ss and rounds partial seconds up', () => {
    expect(formatCountdown(300_000)).toBe('05:00');
    expect(formatCountdown(61_001)).toBe('01:02');
    expect(formatCountdown(0)).toBe('00:00');
  });

  it('turns urgent in the last two minutes', () => {
    expect(countdownTone(180_000)).toBe('calm');
    expect(countdownTone(90_000)).toBe('warn');
    expect(countdownTone(30_000)).toBe('danger');
  });
});

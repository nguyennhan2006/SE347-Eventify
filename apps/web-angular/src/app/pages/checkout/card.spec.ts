import { describe, expect, it } from 'vitest';
import { cardLast4, formatCardNumber } from './card';

describe('card', () => {
  it('groups digits by four and drops the rest', () => {
    expect(formatCardNumber('4242a4242424242424299')).toBe('4242 4242 4242 4242');
    expect(formatCardNumber('42424')).toBe('4242 4');
  });
  it('keeps only the last four digits', () => {
    expect(cardLast4('4242 4242 4242 0002')).toBe('0002');
  });
});

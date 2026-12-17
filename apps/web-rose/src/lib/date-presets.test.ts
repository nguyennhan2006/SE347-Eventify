import { describe, expect, it } from 'vitest';
import { matchPreset, presetRange } from './date-presets';
import { formatVnd, formatVndShort, vnDateKey } from './format';
import { safeNext } from './redirect';

// 2026-12-02 is a Wednesday. 20:00 UTC is already Thursday 03:00 in Vietnam.
const wedNoonVn = new Date('2026-12-02T05:00:00Z');
const thuEarlyVn = new Date('2026-12-02T20:00:00Z');

describe('vnDateKey', () => {
  it('uses the Vietnam calendar day, not UTC', () => {
    expect(vnDateKey(wedNoonVn)).toBe('2026-12-02');
    expect(vnDateKey(thuEarlyVn)).toBe('2026-12-03');
  });
});

describe('presetRange', () => {
  it('covers today, the next 7 and 30 days inclusively', () => {
    expect(presetRange('today', wedNoonVn)).toEqual({ from: '2026-12-02', to: '2026-12-02' });
    expect(presetRange('week', wedNoonVn)).toEqual({ from: '2026-12-02', to: '2026-12-08' });
    expect(presetRange('month', wedNoonVn).to).toBe('2026-12-31');
  });

  it('picks the coming Saturday and Sunday', () => {
    expect(presetRange('weekend', wedNoonVn)).toEqual({ from: '2026-12-05', to: '2026-12-06' });
    const saturday = new Date('2026-12-05T05:00:00Z');
    expect(presetRange('weekend', saturday)).toEqual({ from: '2026-12-05', to: '2026-12-06' });
    const sunday = new Date('2026-12-06T05:00:00Z');
    expect(presetRange('weekend', sunday)).toEqual({ from: '2026-12-06', to: '2026-12-06' });
  });

  it('maps a range back to its preset', () => {
    expect(matchPreset('2026-12-02', '2026-12-08', wedNoonVn)).toBe('week');
    expect(matchPreset('2026-12-10', '2026-12-10', wedNoonVn)).toBe('custom');
    expect(matchPreset(null, null, wedNoonVn)).toBe('');
  });
});

describe('formatVnd', () => {
  it('formats Vietnamese dong without decimals', () => {
    expect(formatVnd(1_500_000).replace(/\s/g, ' ')).toBe('1.500.000 ₫');
    expect(formatVndShort(1_500_000)).toBe('1,5 tr');
    expect(formatVndShort(550_000)).toBe('550k');
  });
});

describe('safeNext', () => {
  it('only allows same-site paths', () => {
    expect(safeNext('/checkout/abc')).toBe('/checkout/abc');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('/\\evil.example')).toBe('/');
    expect(safeNext(null, '/me/tickets')).toBe('/me/tickets');
  });
});

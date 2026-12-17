import { describe, expect, it } from 'vitest';
import { monthGrid } from './date-field';

describe('monthGrid', () => {
  it('starts on the Monday before the 1st and covers six weeks', () => {
    // 1 December 2026 is a Tuesday.
    const days = monthGrid(2026, 11);
    expect(days).toHaveLength(42);
    expect(days[0]).toEqual({ key: '2026-11-30', num: 30, inMonth: false });
    expect(days[1]).toEqual({ key: '2026-12-01', num: 1, inMonth: true });
    expect(days.filter((d) => d.inMonth)).toHaveLength(31);
  });

  it('starts on the 1st itself when the month begins on a Monday', () => {
    // 1 June 2026 is a Monday.
    expect(monthGrid(2026, 5)[0]!.key).toBe('2026-06-01');
  });
});

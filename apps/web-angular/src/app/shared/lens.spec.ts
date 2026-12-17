import { describe, expect, it } from 'vitest';
import { rimOffset } from './lens';

describe('rimOffset', () => {
  // 200x60 rect, 20px corners, 16px bezel; offsets are relative to the centre.
  const at = (px: number, py: number) =>
    rimOffset(px, py, 100, 30, 20, 16).map((v) => +v.toFixed(3));

  it('leaves the centre alone', () => expect(at(0, 0)).toEqual([0, 0]));
  it('pulls inwards at each side', () => {
    expect(at(-99.5, 0)[0]).toBeGreaterThan(0.8);
    expect(at(99.5, 0)[0]).toBeLessThan(-0.8);
    expect(at(0, -29.5)[1]).toBeGreaterThan(0.8);
  });
  it('fades to zero one bezel in', () => expect(at(-84, 0)).toEqual([0, 0]));
  it('ignores the cut-off corner', () => expect(at(-99.5, -29.5)).toEqual([0, 0]));
});

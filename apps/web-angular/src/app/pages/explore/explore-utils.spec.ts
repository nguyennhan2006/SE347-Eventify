import { describe, expect, it } from 'vitest';
import { isSort, pageItems } from './explore-utils';

describe('pageItems', () => {
  it('lists every page when there are few', () => {
    expect(pageItems(1, 5)).toEqual([1, 2, 3, 4, 5]);
  });
  it('collapses far pages into ellipses', () => {
    expect(pageItems(5, 12)).toEqual([1, '…', 4, 5, 6, '…', 12]);
    expect(pageItems(1, 12)).toEqual([1, 2, '…', 12]);
    expect(pageItems(12, 12)).toEqual([1, '…', 11, 12]);
  });
});

describe('isSort', () => {
  it('accepts only known sort keys', () => {
    expect(isSort('popular')).toBe(true);
    expect(isSort('newest')).toBe(false);
    expect(isSort(undefined)).toBe(false);
  });
});

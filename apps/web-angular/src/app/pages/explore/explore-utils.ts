import type { EventSort } from '@eventify/contracts';

export const PAGE_SIZE = 12;

export const SORTS: { value: EventSort; label: string }[] = [
  { value: 'date', label: 'Sắp diễn ra' },
  { value: 'popular', label: 'Bán chạy' },
  { value: 'price-asc', label: 'Giá thấp đến cao' },
  { value: 'price-desc', label: 'Giá cao đến thấp' },
];

export const isSort = (v: string | undefined): v is EventSort => SORTS.some((s) => s.value === v);

/** Page numbers with ellipses: 1 … 4 5 6 … 12. */
export function pageItems(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | '…')[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) items.push('…');
  for (let p = start; p <= end; p++) items.push(p);
  if (end < total - 1) items.push('…');
  items.push(total);
  return items;
}

// Copied unchanged from apps/web/src/lib: plain TypeScript, no framework.
import { vnDateKey } from './format';

export type DatePreset = 'today' | 'weekend' | 'week' | 'month';

export const DATE_PRESETS: { value: DatePreset; label: string }[] = [
  { value: 'today', label: 'Hôm nay' },
  { value: 'weekend', label: 'Cuối tuần này' },
  { value: 'week', label: '7 ngày tới' },
  { value: 'month', label: '30 ngày tới' },
];

const DAY = 86_400_000;

/** Day of week in Vietnam time, 0 = Sunday. */
function vnWeekday(date: Date): number {
  const name = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'short',
  }).format(date);
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(name);
}

/** from/to (YYYY-MM-DD, Vietnam time, inclusive) for a quick date filter. */
export function presetRange(
  preset: DatePreset,
  now: Date = new Date(),
): { from: string; to: string } {
  const today = vnDateKey(now);
  const plus = (days: number) => vnDateKey(new Date(now.getTime() + days * DAY));
  switch (preset) {
    case 'today':
      return { from: today, to: today };
    case 'weekend': {
      const wd = vnWeekday(now);
      // On Sunday "this weekend" is just today; otherwise the coming Saturday and Sunday.
      if (wd === 0) return { from: today, to: today };
      return { from: plus(wd === 6 ? 0 : 6 - wd), to: plus(7 - wd) };
    }
    case 'week':
      return { from: today, to: plus(6) };
    case 'month':
      return { from: today, to: plus(29) };
  }
}

/** Which preset (if any) a from/to pair corresponds to, for the filter select. */
export function matchPreset(from: string | null, to: string | null, now = new Date()) {
  if (!from && !to) return '';
  const hit = DATE_PRESETS.find(({ value }) => {
    const r = presetRange(value, now);
    return r.from === from && r.to === to;
  });
  return hit?.value ?? 'custom';
}

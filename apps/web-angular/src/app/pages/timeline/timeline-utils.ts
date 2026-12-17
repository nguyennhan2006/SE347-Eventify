import type { MilestoneKind, TimelineItemDto } from '@eventify/contracts';

export type TimelineFilter = 'all' | 'going' | 'following';

export interface Entry {
  /** Unique per session and day; also its view-transition name. */
  key: string;
  item: TimelineItemDto;
  day: number;
  at: number;
  milestones: { kind: MilestoneKind; at: number }[];
}

export interface Day {
  at: number;
  entries: Entry[];
}

export const DAY = 86_400_000;
/** A show's doors, start and end stay together on the day it starts, even past midnight. */
const SHOW: MilestoneKind[] = ['DOORS_OPEN', 'STARTS', 'ENDS'];

export const dayStart = (t: number) => new Date(t).setHours(0, 0, 0, 0);

export function matches(item: TimelineItemDto, filter: TimelineFilter): boolean {
  if (filter === 'going') return item.relation !== 'FAVORITE';
  if (filter === 'following') return item.favorite;
  return true;
}

/**
 * Upcoming entries grouped by local day (today always first, even when empty), and shows that
 * have ended, newest first. An entry whose moments are all behind us is dropped, unless its show ended.
 */
export function buildDays(
  items: TimelineItemDto[],
  now: number,
  filter: TimelineFilter,
): { days: Day[]; past: Entry[] } {
  const upcoming: Entry[] = [];
  const past: Entry[] = [];
  for (const item of items) {
    if (!matches(item, filter)) continue;
    const start = Date.parse(item.session.startsAt);
    const byDay = new Map<number, Entry>();
    for (const m of item.milestones) {
      const at = Date.parse(m.at);
      const day = dayStart(SHOW.includes(m.kind) ? start : at);
      let entry = byDay.get(day);
      if (!entry) {
        entry = { key: `${item.session.id}-${day}`, item, day, at, milestones: [] };
        byDay.set(day, entry);
      }
      entry.milestones.push({ kind: m.kind, at });
    }
    for (const e of byDay.values()) {
      if (item.stage === 'ENDED') {
        if (e.milestones.some((m) => m.kind === 'STARTS')) past.push(e);
      } else if (e.milestones.some((m) => m.at > now)) {
        upcoming.push(e);
      }
    }
  }
  const today = dayStart(now);
  const days = new Map<number, Day>([[today, { at: today, entries: [] }]]);
  for (const e of upcoming.sort((a, b) => a.at - b.at)) {
    const d = days.get(e.day) ?? { at: e.day, entries: [] };
    d.entries.push(e);
    days.set(e.day, d);
  }
  return {
    days: [...days.values()].sort((a, b) => a.at - b.at),
    past: past.sort((a, b) => b.at - a.at),
  };
}

const weekday = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
});

export function dayLabel(day: number, now: number): string {
  const diff = Math.round((day - dayStart(now)) / DAY);
  if (diff === 0) return 'Hôm nay';
  if (diff === 1) return 'Ngày mai';
  if (diff === -1) return 'Hôm qua';
  const s = weekday.format(day);
  return s[0].toUpperCase() + s.slice(1);
}

const rtf = new Intl.RelativeTimeFormat('vi', { numeric: 'auto' });

/** "15 phút nữa", "sau 3 giờ nữa", "ngày mai", "2 ngày trước"... by the nearest sensible unit. */
export function fromNow(t: number, now: number): string {
  const diff = t - now;
  const text =
    Math.abs(diff) < 3_600_000
      ? rtf.format(Math.round(diff / 60_000), 'minute')
      : Math.abs(diff) < DAY
        ? rtf.format(Math.round(diff / 3_600_000), 'hour')
        : rtf.format(Math.round((dayStart(t) - dayStart(now)) / DAY), 'day');
  // "Ngày mai" comes capitalised; these labels sit mid-sentence.
  return text[0].toLowerCase() + text.slice(1);
}

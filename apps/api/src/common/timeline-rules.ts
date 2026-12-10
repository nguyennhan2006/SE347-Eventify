/** Pure timeline rules: what stage a session is in, its milestones, and which sessions overlap. */
import type { MilestoneKind, SessionStage, TimelineRelation } from '@eventify/contracts';

// ponytail: sessions without endsAt are assumed to last 2 hours; use the event's duration if that matters.
const ASSUMED_LENGTH_MS = 2 * 3600_000;

export interface TimedSession {
  startsAt: Date;
  endsAt: Date | null;
  doorsOpenAt: Date | null;
  saleStartsAt: Date | null;
}

/** From doors (or start) to the end: when a ticket holder cannot be anywhere else. */
export function busyWindow(s: TimedSession): { from: Date; until: Date } {
  return {
    from: s.doorsOpenAt ?? s.startsAt,
    until: s.endsAt ?? new Date(s.startsAt.getTime() + ASSUMED_LENGTH_MS),
  };
}

export function sessionStage(s: TimedSession, now: Date): SessionStage {
  if (now >= busyWindow(s).until) return 'ENDED';
  if (now >= s.startsAt) return 'LIVE';
  if (s.doorsOpenAt && now >= s.doorsOpenAt) return 'DOORS_OPEN';
  if (s.saleStartsAt && now < s.saleStartsAt) return 'SALE_SOON';
  return 'ON_SALE';
}

export function milestonesOf(
  s: TimedSession,
  holdExpiresAt: Date | null,
  reveals: Date[] = [],
): { kind: MilestoneKind; at: Date }[] {
  const all: [MilestoneKind, Date | null][] = [
    ...reveals.map((at): [MilestoneKind, Date] => ['LINEUP_REVEAL', at]),
    ['SALE_OPENS', s.saleStartsAt],
    ['HOLD_EXPIRES', holdExpiresAt],
    ['DOORS_OPEN', s.doorsOpenAt],
    ['STARTS', s.startsAt],
    ['ENDS', busyWindow(s).until],
  ];
  return all
    .filter((m): m is [MilestoneKind, Date] => m[1] !== null)
    .map(([kind, at]) => ({ kind, at }))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
}

/**
 * Overlapping sessions, per session id. Two you are going to (ticket or hold) are a HARD clash;
 * one you only follow against one you are going to is SOFT. Two followed ones are not reported.
 */
export function findConflicts(
  items: { id: string; relation: TimelineRelation; session: TimedSession }[],
): Map<string, { sessionId: string; severity: 'HARD' | 'SOFT' }[]> {
  const out = new Map(
    items.map((i) => [i.id, [] as { sessionId: string; severity: 'HARD' | 'SOFT' }[]]),
  );
  // ponytail: pairwise O(n^2); a user has tens of sessions, sort-and-sweep if that ever grows.
  for (const [i, a] of items.entries()) {
    for (const b of items.slice(i + 1)) {
      const committed = [a, b].filter((x) => x.relation !== 'FAVORITE').length;
      if (committed === 0) continue;
      const wa = busyWindow(a.session);
      const wb = busyWindow(b.session);
      if (!(wa.from < wb.until && wb.from < wa.until)) continue;
      const severity = committed === 2 ? 'HARD' : 'SOFT';
      out.get(a.id)?.push({ sessionId: b.id, severity });
      out.get(b.id)?.push({ sessionId: a.id, severity });
    }
  }
  return out;
}

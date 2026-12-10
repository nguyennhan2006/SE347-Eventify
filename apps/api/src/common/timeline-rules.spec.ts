import { busyWindow, findConflicts, milestonesOf, sessionStage } from './timeline-rules';

const now = new Date('2026-12-10T12:00:00Z');
const h = (n: number) => new Date(now.getTime() + n * 3600_000);
const session = (startH: number, extra: Partial<Record<string, Date | null>> = {}) => ({
  startsAt: h(startH),
  endsAt: h(startH + 2),
  doorsOpenAt: h(startH - 1),
  saleStartsAt: null,
  ...extra,
});

describe('sessionStage', () => {
  it('walks from sale to the end', () => {
    expect(sessionStage(session(48, { saleStartsAt: h(1) }), now)).toBe('SALE_SOON');
    expect(sessionStage(session(48), now)).toBe('ON_SALE');
    expect(sessionStage(session(0.5), now)).toBe('DOORS_OPEN');
    expect(sessionStage(session(-1), now)).toBe('LIVE');
    expect(sessionStage(session(-2), now)).toBe('ENDED');
  });

  it('assumes two hours when the end is unknown', () => {
    expect(busyWindow(session(0, { endsAt: null, doorsOpenAt: null }))).toEqual({
      from: h(0),
      until: h(2),
    });
  });
});

describe('milestonesOf', () => {
  it('puts lineup reveals in time order with the rest', () => {
    const m = milestonesOf(session(48), null, [h(30), h(2)]);
    expect(m.map((x) => x.kind)).toEqual([
      'LINEUP_REVEAL',
      'LINEUP_REVEAL',
      'DOORS_OPEN',
      'STARTS',
      'ENDS',
    ]);
    expect(m[0].at).toEqual(h(2));
  });

  it('lists the known moments in time order and skips missing ones', () => {
    const m = milestonesOf(session(48, { saleStartsAt: h(1) }), h(0.1));
    expect(m.map((x) => x.kind)).toEqual([
      'HOLD_EXPIRES',
      'SALE_OPENS',
      'DOORS_OPEN',
      'STARTS',
      'ENDS',
    ]);
    expect(milestonesOf(session(5, { doorsOpenAt: null }), null).map((x) => x.kind)).toEqual([
      'STARTS',
      'ENDS',
    ]);
  });
});

describe('findConflicts', () => {
  it('flags overlaps by how committed the user is', () => {
    const c = findConflicts([
      { id: 'a', relation: 'TICKET', session: session(10) }, // busy 9..12
      { id: 'b', relation: 'HOLD', session: session(11) }, // busy 10..13
      { id: 'c', relation: 'FAVORITE', session: session(12.5) }, // busy 11.5..14.5
      { id: 'd', relation: 'FAVORITE', session: session(13) }, // overlaps only c and b
      { id: 'e', relation: 'TICKET', session: session(14) }, // starts as a ends, no clash with a
    ]);
    expect(c.get('a')).toEqual([
      { sessionId: 'b', severity: 'HARD' },
      { sessionId: 'c', severity: 'SOFT' },
    ]);
    expect(c.get('d')).toEqual([
      { sessionId: 'b', severity: 'SOFT' },
      { sessionId: 'e', severity: 'SOFT' },
    ]);
    expect(c.get('c')?.map((x) => x.sessionId)).toEqual(['a', 'b', 'e']);
  });

  it('treats touching windows as free', () => {
    const c = findConflicts([
      { id: 'a', relation: 'TICKET', session: session(10, { doorsOpenAt: null }) }, // 10..12
      { id: 'b', relation: 'TICKET', session: session(12, { doorsOpenAt: null }) }, // 12..14
    ]);
    expect(c.get('a')).toEqual([]);
  });
});

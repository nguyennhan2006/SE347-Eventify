import type { TimelineItemDto } from '@eventify/contracts';
import { describe, expect, it } from 'vitest';
import { toIcs } from '../../core/ics';
import { buildDays, dayStart, fromNow } from './timeline-utils';

const now = new Date(2026, 11, 10, 10, 0).getTime();
const at = (days: number, hour: number) => new Date(2026, 11, 10 + days, hour).toISOString();

function item(id: string, over: Partial<TimelineItemDto> = {}): TimelineItemDto {
  return {
    event: {
      id: 'e' + id,
      slug: 'show-' + id,
      title: 'Show, ' + id,
      coverImageUrl: null,
      accentHue: 0,
    },
    session: {
      id,
      startsAt: at(2, 20),
      doorsOpenAt: at(2, 19),
      venue: { id: 'v', name: 'Nhà hát; Lớn', address: '1 Tràng Tiền', city: 'Hà Nội' },
    },
    relation: 'TICKET',
    favorite: false,
    ticketCount: 2,
    hold: null,
    stage: 'ON_SALE',
    busyFrom: at(2, 19),
    busyUntil: at(3, 0),
    milestones: [
      { kind: 'DOORS_OPEN', at: at(2, 19) },
      { kind: 'STARTS', at: at(2, 20) },
      { kind: 'ENDS', at: at(3, 0) },
    ],
    conflicts: [],
    ...over,
  };
}

describe('buildDays', () => {
  it('keeps a show on its start day and always shows today', () => {
    const { days } = buildDays([item('a')], now, 'all');
    expect(days.map((d) => d.at)).toEqual([dayStart(now), dayStart(Date.parse(at(2, 0)))]);
    expect(days[1].entries[0].milestones.map((m) => m.kind)).toEqual([
      'DOORS_OPEN',
      'STARTS',
      'ENDS',
    ]);
  });

  it('puts a sale opening on its own day and drops it once it has passed', () => {
    const soon = item('b', {
      relation: 'FAVORITE',
      favorite: true,
      milestones: [{ kind: 'SALE_OPENS', at: at(1, 12) }, ...item('b').milestones],
    });
    const { days } = buildDays([soon], now, 'following');
    expect(days.map((d) => d.entries.map((e) => e.milestones[0].kind))).toEqual([
      [],
      ['SALE_OPENS'],
      ['DOORS_OPEN'],
    ]);
    expect(
      buildDays([soon], Date.parse(at(1, 13)), 'all').days.flatMap((d) => d.entries),
    ).toHaveLength(1);
  });

  it('lists ended shows apart and filters by relation', () => {
    const ended = item('c', { stage: 'ENDED' });
    const { days, past } = buildDays([ended, item('d', { relation: 'FAVORITE' })], now, 'going');
    expect(past.map((e) => e.item.session.id)).toEqual(['c']);
    expect(days.flatMap((d) => d.entries)).toEqual([]);
  });
});

describe('fromNow', () => {
  it('picks a readable unit', () => {
    expect(fromNow(now + 15 * 60_000, now)).toBe('sau 15 phút nữa');
    expect(fromNow(now + 26 * 3_600_000, now)).toBe('ngày mai');
  });
});

describe('toIcs', () => {
  it('writes one escaped VEVENT per session with CRLF line ends', () => {
    const ics = toIcs([item('a')], 'https://eventify.test', new Date(Date.UTC(2026, 11, 10)));
    expect(ics).toContain('\r\nSUMMARY:Show\\, a\r\n');
    expect(ics).toContain('LOCATION:Nhà hát\\; Lớn\\, 1 Tràng Tiền\\, Hà Nội');
    expect(ics).toContain(`DTSTART:${at(2, 20).replace(/[-:]/g, '').replace(/\.\d+/, '')}`);
    expect(ics).toContain('URL:https://eventify.test/events/show-a');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

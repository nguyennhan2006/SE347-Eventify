import type { TimelineItemDto } from '@eventify/contracts';

/** 2026-12-22T13:00:00.000Z -> 20261222T130000Z */
const stamp = (iso: string) => iso.replace(/[-:]/g, '').replace(/\.\d+/, '');
/** RFC 5545 TEXT: backslash, semicolon and comma are escaped, newlines become \n. */
const text = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');

/**
 * An iCalendar file with one event per session and a reminder two hours before.
 * ponytail: lines are not folded at 75 octets; Google, Apple and Outlook all accept long lines.
 */
export function toIcs(items: TimelineItemDto[], origin: string, now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Eventify//Timeline//VI',
    'CALSCALE:GREGORIAN',
  ];
  for (const i of items) {
    const v = i.session.venue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${i.session.id}@eventify`,
      `DTSTAMP:${stamp(now.toISOString())}`,
      `DTSTART:${stamp(new Date(i.session.startsAt).toISOString())}`,
      `DTEND:${stamp(new Date(i.busyUntil).toISOString())}`,
      `SUMMARY:${text(i.event.title)}`,
      `LOCATION:${text(`${v.name}, ${v.address}, ${v.city}`)}`,
      `URL:${origin}/events/${i.event.slug}`,
      'BEGIN:VALARM',
      'TRIGGER:-PT2H',
      'ACTION:DISPLAY',
      `DESCRIPTION:${text(`${i.event.title} bắt đầu sau 2 giờ`)}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function downloadIcs(items: TimelineItemDto[], filename: string): void {
  const url = URL.createObjectURL(
    new Blob([toIcs(items, location.origin)], { type: 'text/calendar;charset=utf-8' }),
  );
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  a.click();
  URL.revokeObjectURL(url);
}

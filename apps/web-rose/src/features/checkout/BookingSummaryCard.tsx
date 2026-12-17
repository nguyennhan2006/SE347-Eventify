import type { BookingDto } from '@eventify/contracts';
import { CalendarDays, MapPin } from 'lucide-react';
import type { ReactNode } from 'react';
import { EventCover } from '@/features/events/EventCard';
import { formatDateLong, formatTime, formatVnd } from '@/lib/format';

/** What is being paid for: event, session, held seats and the server-computed totals. */
export function BookingSummaryCard({
  booking,
  footer,
}: {
  booking: BookingDto;
  footer?: ReactNode;
}) {
  return (
    <section aria-labelledby="summary-title" className="surface-card overflow-hidden">
      <div className="flex gap-4 border-b border-line p-5">
        <EventCover event={booking.event} className="size-20 shrink-0 rounded-xl" />
        <div className="min-w-0 space-y-1">
          <h2 id="summary-title" className="line-clamp-2 font-bold">
            {booking.event.title}
          </h2>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <CalendarDays className="size-4 shrink-0" aria-hidden />
            {formatTime(booking.session.startsAt)} · {formatDateLong(booking.session.startsAt)}
          </p>
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{booking.session.venue.name}</span>
          </p>
        </div>
      </div>
      <ul className="space-y-2 p-5">
        {booking.items.map((item) => (
          <li key={item.sessionSeatId} className="flex items-center gap-3 text-sm">
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ background: item.ticketTypeColor }}
              aria-hidden
            />
            <span className="min-w-0 flex-1 truncate">
              {item.sectionName} · {item.seatLabel}{' '}
              <span className="text-subtle">· {item.ticketTypeName}</span>
            </span>
            <span className="tabular-nums">{formatVnd(item.unitPrice)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-2 border-t border-line p-5 text-sm">
        <div className="flex justify-between text-muted">
          <dt>Tạm tính ({booking.items.length} vé)</dt>
          <dd className="tabular-nums">{formatVnd(booking.subtotal)}</dd>
        </div>
        <div className="flex justify-between text-muted">
          <dt>Phí dịch vụ</dt>
          <dd className="tabular-nums">{formatVnd(booking.serviceFee)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1">
          <dt className="font-semibold">Tổng thanh toán</dt>
          <dd className="font-display text-2xl font-extrabold tabular-nums">
            {formatVnd(booking.totalAmount)}
          </dd>
        </div>
      </dl>
      {footer && <div className="border-t border-line p-5">{footer}</div>}
    </section>
  );
}

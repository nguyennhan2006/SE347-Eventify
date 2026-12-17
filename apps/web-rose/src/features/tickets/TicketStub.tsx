import type { TicketDto, TicketStatus } from '@eventify/contracts';
import { CalendarDays, MapPin } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router';
import { Badge } from '@/components/ui/misc';
import { cn } from '@/lib/cn';
import {
  accentGradient,
  formatDateLong,
  formatDateShort,
  formatTime,
  formatVnd,
} from '@/lib/format';

const STATUS: Record<TicketStatus, { label: string; tone: 'success' | 'neutral' | 'danger' }> = {
  VALID: { label: 'Hợp lệ', tone: 'success' },
  USED: { label: 'Đã check-in', tone: 'neutral' },
  CANCELLED: { label: 'Đã hủy', tone: 'danger' },
};

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const s = STATUS[status];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

/** Full e-ticket: details on top, QR below a perforated tear line. */
export function TicketStub({ ticket, large = false }: { ticket: TicketDto; large?: boolean }) {
  const used = ticket.status !== 'VALID';
  return (
    <article
      className="relative overflow-hidden rounded-3xl bg-surface-2"
      aria-label={`Vé ${ticket.event.title}, ghế ${ticket.seatLabel}`}
    >
      <div className="h-2" style={{ background: ticket.ticketTypeColor }} aria-hidden />
      <div className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-wider text-subtle uppercase">
              {ticket.ticketTypeName}
            </p>
            <h3 className={cn('mt-1 font-bold leading-snug', large ? 'text-2xl' : 'text-lg')}>
              {ticket.event.title}
            </h3>
          </div>
          <TicketStatusBadge status={ticket.status} />
        </div>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-xs text-subtle">Ngày</dt>
            <dd className="font-semibold">{formatDateShort(ticket.session.startsAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Giờ</dt>
            <dd className="font-semibold">{formatTime(ticket.session.startsAt)}</dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Khu vực</dt>
            <dd className="font-semibold">{ticket.sectionName}</dd>
          </div>
          <div>
            <dt className="text-xs text-subtle">Ghế</dt>
            <dd className="font-semibold">{ticket.seatLabel.split(' · ').at(-1)}</dd>
          </div>
        </dl>
        <p className="flex items-center gap-1.5 text-xs text-muted">
          <MapPin className="size-3.5 shrink-0" aria-hidden />
          {ticket.session.venue.name}, {ticket.session.venue.city}
        </p>
      </div>

      {/* Tear line with punched notches (circles in the page colour). */}
      <div className="relative flex items-center" aria-hidden>
        <span className="absolute -left-3 size-6 rounded-full bg-bg" />
        <div className="mx-5 w-full border-t-2 border-dashed border-line-strong" />
        <span className="absolute -right-3 size-6 rounded-full bg-bg" />
      </div>

      <div className="flex flex-col items-center gap-3 p-5">
        <div className={cn('rounded-2xl bg-white p-3', used && 'opacity-40 grayscale')}>
          <QRCodeSVG
            value={ticket.code}
            size={large ? 220 : 148}
            level="M"
            marginSize={0}
            title={`Mã QR vé ${ticket.code}`}
          />
        </div>
        <p className="font-mono text-sm tracking-[0.2em] text-muted">{ticket.code}</p>
        <p className="text-xs text-subtle">
          Đơn {ticket.orderCode} · {formatVnd(ticket.price)}
        </p>
      </div>
    </article>
  );
}

/** Compact row for the "My tickets" list. */
export function TicketRow({ ticket }: { ticket: TicketDto }) {
  return (
    <Link
      to={`/me/tickets/${ticket.code}`}
      className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-3 transition-colors hover:border-primary/50"
    >
      <div
        className="relative size-20 shrink-0 overflow-hidden rounded-xl"
        style={{ background: accentGradient(ticket.event.accentHue) }}
      >
        {ticket.event.coverImageUrl && (
          <img
            src={ticket.event.coverImageUrl}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <p className="truncate font-semibold group-hover:text-primary-soft">{ticket.event.title}</p>
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <CalendarDays className="size-4 shrink-0" aria-hidden />
          {formatTime(ticket.session.startsAt)} · {formatDateLong(ticket.session.startsAt)}
        </p>
        <p className="flex items-center gap-2 text-sm">
          <span
            className="size-2.5 rounded-full"
            style={{ background: ticket.ticketTypeColor }}
            aria-hidden
          />
          {ticket.seatLabel}
        </p>
      </div>
      <TicketStatusBadge status={ticket.status} />
    </Link>
  );
}

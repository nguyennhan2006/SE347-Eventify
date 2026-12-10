import type { EventDetailDto, SessionDto } from '@eventify/contracts';
import {
  Armchair,
  CalendarDays,
  ChevronRight,
  Clock,
  DoorOpen,
  MapPin,
  SearchX,
  ShieldAlert,
  Tag,
  UserRound,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useEvent } from '@/api/catalog';
import { Button, ButtonLink } from '@/components/ui/button';
import { Badge, EmptyState, PageSpinner } from '@/components/ui/misc';
import { EventCover } from '@/features/events/EventCard';
import { dateBadge, formatDateLong, formatTime, formatVnd } from '@/lib/format';
import { errorMessage } from '@/lib/errors';

function SeatsBar({ left, capacity }: { left: number; capacity: number }) {
  const sold = capacity > 0 ? Math.round(((capacity - left) / capacity) * 100) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs text-muted">
        <span>
          Còn <strong className="text-fg">{left}</strong>/{capacity} ghế
        </span>
        <span>Đã bán {sold}%</span>
      </div>
      <div
        className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-valuenow={sold}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Tỉ lệ ghế đã bán"
      >
        <div className="h-full rounded-full bg-brand" style={{ width: `${sold}%` }} />
      </div>
    </div>
  );
}

function SessionCard({ session, now }: { session: SessionDto; now: number }) {
  const badge = dateBadge(session.startsAt);
  const prices = session.ticketTypes.map((t) => t.price);
  const past = Date.parse(session.startsAt) <= now;
  const soldOut = session.seatsLeft === 0;
  const blocked = !session.onSale || soldOut;

  return (
    <li className="surface-card flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
      <div className="flex w-16 shrink-0 flex-col items-center rounded-2xl bg-primary/15 py-2.5 leading-none text-primary-soft">
        <span className="text-2xl font-extrabold text-fg">{badge.day}</span>
        <span className="mt-1 text-[11px] font-semibold">{badge.month}</span>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="font-semibold">
          {formatTime(session.startsAt)} · {formatDateLong(session.startsAt)}
        </p>
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <MapPin className="size-4 shrink-0" aria-hidden />
          {session.venue.name}, {session.venue.address}, {session.venue.city}
        </p>
        {session.doorsOpenAt && (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <DoorOpen className="size-4 shrink-0" aria-hidden />
            Mở cửa lúc {formatTime(session.doorsOpenAt)}
          </p>
        )}
        <ul className="flex flex-wrap gap-2 pt-1" aria-label="Hạng vé">
          {session.ticketTypes.map((t) => (
            <li
              key={t.id}
              className="flex items-center gap-1.5 rounded-full bg-surface-2 px-2.5 py-1 text-xs"
              title={t.description ?? undefined}
            >
              <span className="size-2.5 rounded-full" style={{ background: t.color }} aria-hidden />
              <span className="font-semibold">{t.name}</span>
              <span className="text-muted">{formatVnd(t.price)}</span>
              {t.remaining === 0 && <span className="text-highlight">hết</span>}
            </li>
          ))}
        </ul>
        <div className="max-w-sm pt-1">
          <SeatsBar left={session.seatsLeft} capacity={session.capacity} />
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-stretch gap-1.5 sm:w-44 sm:items-end">
        {prices.length > 0 && (
          <p className="text-sm text-muted sm:text-right">
            {formatVnd(Math.min(...prices))}
            {Math.max(...prices) !== Math.min(...prices) && ` - ${formatVnd(Math.max(...prices))}`}
          </p>
        )}
        {blocked ? (
          <Button disabled variant="secondary">
            {past ? 'Đã diễn ra' : soldOut ? 'Hết vé' : 'Chưa mở bán'}
          </Button>
        ) : (
          <ButtonLink to={`/sessions/${session.id}/seats`} variant="gradient">
            <Armchair aria-hidden /> Chọn ghế
          </ButtonLink>
        )}
      </div>
    </li>
  );
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-primary-soft">
        <Icon className="size-4" aria-hidden />
      </span>
      <div>
        <dt className="text-xs text-subtle">{label}</dt>
        <dd className="text-sm font-medium">{value}</dd>
      </div>
    </div>
  );
}

function EventBody({ event }: { event: EventDetailDto }) {
  const [now] = useState(() => Date.now());
  const bookable = event.sessions.find((s) => s.onSale && s.seatsLeft > 0);
  const capacity = event.sessions.reduce((sum, s) => sum + s.capacity, 0);
  const left = event.sessions.reduce((sum, s) => sum + s.seatsLeft, 0);

  return (
    <>
      <title>{`${event.title} · Eventify`}</title>
      <section className="relative isolate overflow-hidden border-b border-line/60">
        <EventCover event={event} eager className="absolute inset-0 -z-20 scale-105 blur-[2px]" />
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(180deg,color-mix(in_oklab,var(--color-bg)_35%,transparent)_0%,color-mix(in_oklab,var(--color-bg)_75%,transparent)_55%,var(--color-bg)_100%)]" />
        <div className="mx-auto max-w-7xl px-4 pt-24 pb-10 sm:px-6 sm:pt-40">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-white/70">
            <Link to="/explore" className="hover:text-white">
              Khám phá
            </Link>
            <ChevronRight className="size-4" aria-hidden />
            <Link to={`/explore?category=${event.category.slug}`} className="hover:text-white">
              {event.category.name}
            </Link>
          </nav>
          <h1 className="mt-4 max-w-4xl text-4xl leading-tight font-extrabold text-white sm:text-5xl">
            {event.title}
          </h1>
          {event.subtitle && (
            <p className="mt-3 max-w-3xl text-lg text-white/80">{event.subtitle}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/85">
            {event.nextSessionAt && (
              <span className="flex items-center gap-2">
                <CalendarDays className="size-4" aria-hidden />
                {formatTime(event.nextSessionAt)} · {formatDateLong(event.nextSessionAt)}
                {event.sessionCount > 1 && ` (+${event.sessionCount - 1} suất)`}
              </span>
            )}
            {event.venueName && (
              <span className="flex items-center gap-2">
                <MapPin className="size-4" aria-hidden />
                {event.venueName}, {event.city}
              </span>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto grid max-w-7xl gap-10 px-4 pt-10 sm:px-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-12">
          <section aria-labelledby="about-title">
            <h2 id="about-title" className="text-2xl font-extrabold">
              Giới thiệu
            </h2>
            <div className="mt-4 space-y-4 leading-relaxed text-muted">
              {event.description.split(/\n{2,}/).map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            {event.tags.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-2" aria-label="Thẻ">
                {event.tags.map((t) => (
                  <li key={t}>
                    <Badge>
                      <Tag aria-hidden /> {t}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="sessions-title" id="sessions" className="scroll-mt-24">
            <h2 id="sessions-title" className="text-2xl font-extrabold">
              Lịch diễn
            </h2>
            {event.sessions.length === 0 ? (
              <p className="mt-4 text-muted">Chưa có suất diễn nào được mở.</p>
            ) : (
              <ul className="mt-5 space-y-4">
                {event.sessions.map((s) => (
                  <SessionCard key={s.id} session={s} now={now} />
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="surface-card space-y-5 p-6">
            <div>
              <p className="text-sm text-muted">Giá vé từ</p>
              <p className="font-display text-3xl font-extrabold">
                {event.priceFrom != null ? formatVnd(event.priceFrom) : 'Đang cập nhật'}
              </p>
            </div>
            {capacity > 0 && <SeatsBar left={left} capacity={capacity} />}
            {bookable ? (
              <ButtonLink
                to={`/sessions/${bookable.id}/seats`}
                variant="gradient"
                size="lg"
                className="w-full"
              >
                <Armchair aria-hidden /> Chọn ghế ngay
              </ButtonLink>
            ) : (
              <Button disabled size="lg" className="w-full" variant="secondary">
                Hiện không có suất mở bán
              </Button>
            )}
            {event.sessions.length > 1 && (
              <a
                href="#sessions"
                className="block text-center text-sm text-primary-soft hover:text-fg"
              >
                Xem {event.sessions.length} suất diễn
              </a>
            )}
            <dl className="space-y-4 border-t border-line pt-5">
              <InfoRow icon={UserRound} label="Đơn vị tổ chức" value={event.organizerName} />
              {event.durationMinutes && (
                <InfoRow icon={Clock} label="Thời lượng" value={`${event.durationMinutes} phút`} />
              )}
              <InfoRow
                icon={ShieldAlert}
                label="Độ tuổi"
                value={event.ageLimit ? `Từ ${event.ageLimit} tuổi trở lên` : 'Mọi lứa tuổi'}
              />
            </dl>
          </div>
        </aside>
      </div>
    </>
  );
}

export function EventDetailPage() {
  const { slug = '' } = useParams();
  const { data, isPending, isError, error } = useEvent(slug);

  if (isPending) return <PageSpinner />;
  if (isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={SearchX}
          title="Không tìm thấy sự kiện"
          description={errorMessage(error)}
          action={<ButtonLink to="/explore">Khám phá sự kiện khác</ButtonLink>}
        />
      </div>
    );
  }
  return <EventBody event={data} />;
}

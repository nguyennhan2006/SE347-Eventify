import type { EventSummaryDto } from '@eventify/contracts';
import { Flame, MapPin } from 'lucide-react';
import { m } from 'motion/react';
import { Link } from 'react-router';
import { Badge, Skeleton } from '@/components/ui/misc';
import { cn } from '@/lib/cn';
import { accentGradient, dateBadge, formatTime, formatVnd } from '@/lib/format';
import { fadeUp, staggerDelay, TRANSITION } from '@/lib/motion';
import { isSellingFast } from './event-utils';

export function EventCover({
  event,
  className,
  eager = false,
}: {
  event: Pick<EventSummaryDto, 'coverImageUrl' | 'accentHue' | 'title'>;
  className?: string;
  eager?: boolean;
}) {
  return (
    <div
      className={cn('relative overflow-hidden bg-surface-3', className)}
      style={{ background: accentGradient(event.accentHue) }}
    >
      {event.coverImageUrl && (
        <img
          src={event.coverImageUrl}
          alt=""
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
      )}
    </div>
  );
}

export function EventCard({ event, eager }: { event: EventSummaryDto; eager?: boolean }) {
  const badge = event.nextSessionAt ? dateBadge(event.nextSessionAt) : null;
  const soldOut = event.capacity > 0 && event.seatsLeft === 0;

  return (
    <Link
      to={`/events/${event.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-card transition-[border-color,transform] duration-200 hover:-translate-y-1 hover:border-primary/50"
    >
      <div className="relative">
        <EventCover event={event} eager={eager} className="aspect-[16/10]" />
        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
        {badge && (
          <div className="absolute top-3 left-3 flex w-12 flex-col items-center rounded-xl bg-black/55 py-1.5 leading-none text-white backdrop-blur-md">
            <span className="text-lg font-bold">{badge.day}</span>
            <span className="mt-0.5 text-[10px] font-semibold tracking-wide text-white/75">
              {badge.month}
            </span>
          </div>
        )}
        <div className="absolute top-3 right-3 flex gap-1.5">
          {soldOut ? (
            <Badge tone="danger" className="bg-black/60 backdrop-blur-md">
              Hết vé
            </Badge>
          ) : (
            isSellingFast(event) && (
              <Badge tone="warning" className="bg-black/60 backdrop-blur-md">
                <Flame aria-hidden /> Sắp hết
              </Badge>
            )
          )}
        </div>
        <span className="absolute bottom-3 left-3 rounded-full bg-white/15 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-md">
          {event.category.name}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-base leading-snug font-bold group-hover:text-primary-soft">
          {event.title}
        </h3>
        {(event.venueName || event.city) && (
          <p className="flex items-center gap-1.5 text-sm text-muted">
            <MapPin className="size-4 shrink-0" aria-hidden />
            <span className="truncate">
              {[event.venueName, event.city].filter(Boolean).join(' · ')}
            </span>
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-2 pt-2">
          <div>
            <p className="text-xs text-subtle">Giá từ</p>
            <p className="font-display text-lg font-bold">
              {event.priceFrom != null ? formatVnd(event.priceFrom) : 'Chưa mở bán'}
            </p>
          </div>
          {event.nextSessionAt && (
            <p className="text-xs text-muted">
              {formatTime(event.nextSessionAt)}
              {event.sessionCount > 1 && ` · ${event.sessionCount} suất`}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}

export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface">
      <Skeleton className="aspect-[16/10] rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-5 w-4/5" />
        <Skeleton className="h-4 w-3/5" />
        <Skeleton className="h-6 w-2/5" />
      </div>
    </div>
  );
}

export function EventGrid({
  events,
  loading,
  skeletons = 8,
}: {
  events?: EventSummaryDto[];
  loading: boolean;
  skeletons?: number;
}) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {loading
        ? Array.from({ length: skeletons }, (_, i) => <EventCardSkeleton key={i} />)
        : events?.map((e, i) => (
            // Cards already on screen keep their place; only new results fade in.
            <m.div
              key={e.id}
              variants={fadeUp}
              initial="hidden"
              animate="show"
              transition={{ ...TRANSITION.slow, delay: staggerDelay(i) }}
            >
              <EventCard event={e} eager={i < 4} />
            </m.div>
          ))}
    </div>
  );
}

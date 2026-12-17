import type { TicketTypeDto } from '@eventify/contracts';
import { cn } from '@/lib/cn';
import { formatVnd } from '@/lib/format';

/**
 * Price legend that doubles as a tier filter: clicking a tier spotlights its seats
 * on the map (others are dimmed), clicking it again shows everything.
 */
export function SeatLegend({
  ticketTypes,
  focusTier,
  onFocusTier,
}: {
  ticketTypes: TicketTypeDto[];
  focusTier: string | null;
  onFocusTier: (id: string | null) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {ticketTypes.map((t) => {
        const active = focusTier === t.id;
        return (
          <button
            key={t.id}
            type="button"
            aria-pressed={active}
            onClick={() => onFocusTier(active ? null : t.id)}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-colors',
              active
                ? 'border-fg/40 bg-surface-3 text-fg'
                : 'border-line bg-surface text-muted hover:border-line-strong hover:text-fg',
              focusTier && !active && 'opacity-60',
            )}
            title={t.description ?? undefined}
          >
            <span className="size-3 rounded-[4px]" style={{ background: t.color }} aria-hidden />
            <span className="font-semibold text-fg">{t.name}</span>
            <span>{formatVnd(t.price)}</span>
            <span className={cn('text-subtle', t.remaining === 0 && 'text-highlight')}>
              {t.remaining === 0 ? 'hết' : `còn ${t.remaining}`}
            </span>
          </button>
        );
      })}
      <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
      <span className="flex items-center gap-1.5 text-xs text-muted">
        <span className="size-3 rounded-[4px] border-2 border-primary-soft bg-white" aria-hidden />
        Đang chọn
      </span>
      <span className="flex items-center gap-1.5 text-xs text-muted">
        <span className="size-3 rounded-[4px] bg-seat-taken" aria-hidden />
        Đã có người
      </span>
    </div>
  );
}

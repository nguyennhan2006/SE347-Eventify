import { Armchair, X } from 'lucide-react';
import { AnimatePresence, m } from 'motion/react';
import type { ReactNode } from 'react';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { cn } from '@/lib/cn';
import { formatVnd } from '@/lib/format';
import { TRANSITION } from '@/lib/motion';
import type { SeatDto } from '@eventify/contracts';
import type { SelectionSummary } from './selection';

/** Selected seats with prices and totals (sidebar on desktop, card on mobile). */
export function SelectionPanel({
  summary,
  max,
  holdMinutes,
  onRemove,
  titleOf,
  action,
}: {
  summary: SelectionSummary;
  max: number;
  holdMinutes: number;
  onRemove: (seatId: string) => void;
  /** Full seat name, e.g. "Khu trung tâm · A12". */
  titleOf: (seat: SeatDto) => string;
  action: ReactNode;
}) {
  const count = summary.lines.length;

  return (
    <section aria-labelledby="selection-title" className="surface-card flex flex-col p-5">
      <div className="flex items-center justify-between">
        <h2 id="selection-title" className="text-lg font-bold">
          Ghế đã chọn
        </h2>
        <m.span
          key={count}
          initial={count > 0 ? { scale: 0.75 } : false}
          animate={{ scale: 1 }}
          transition={TRANSITION.pop}
          className={cn(
            'rounded-full px-2.5 py-1 text-xs font-semibold transition-colors',
            count > 0 ? 'bg-primary/20 text-primary-soft' : 'bg-surface-3 text-muted',
          )}
        >
          {count}/{max}
        </m.span>
      </div>

      {count === 0 ? (
        <div className="my-6 flex flex-col items-center gap-2 text-center text-sm text-muted">
          <span className="grid size-12 place-items-center rounded-2xl bg-surface-2 text-primary-soft">
            <Armchair className="size-6" aria-hidden />
          </span>
          Chưa chọn ghế nào. Nhấn vào ghế trống trên sơ đồ để chọn, tối đa {max} ghế mỗi lần đặt.
        </div>
      ) : (
        <ul className="mt-4 flex flex-col gap-2" aria-live="polite">
          <AnimatePresence initial={false}>
            {summary.lines.map(({ seat, ticketType }) => (
              <m.li
                key={seat.id}
                layout
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-3 rounded-xl bg-surface-2 px-3 py-2.5"
              >
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-xs font-bold text-bg"
                  style={{ background: ticketType.color }}
                >
                  {seat.row}
                  {seat.number}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    Hàng {seat.row} · Ghế {seat.number}
                  </p>
                  <p className="truncate text-xs text-muted">
                    {titleOf(seat).split(' · ')[0]} · {ticketType.name}
                  </p>
                </div>
                <span className="text-sm font-semibold tabular-nums">
                  {formatVnd(ticketType.price)}
                </span>
                <button
                  type="button"
                  onClick={() => onRemove(seat.id)}
                  aria-label={`Bỏ chọn ${titleOf(seat)}`}
                  className="grid size-7 place-items-center rounded-lg text-subtle hover:bg-surface-3 hover:text-fg"
                >
                  <X className="size-4" aria-hidden />
                </button>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <dl className="mt-5 space-y-2 border-t border-line pt-4 text-sm">
        <div className="flex justify-between text-muted">
          <dt>Tạm tính ({count} vé)</dt>
          <dd className="tabular-nums">{formatVnd(summary.subtotal)}</dd>
        </div>
        <div className="flex justify-between text-muted">
          <dt>Phí dịch vụ</dt>
          <dd className="tabular-nums">{formatVnd(summary.serviceFee)}</dd>
        </div>
        <div className="flex items-baseline justify-between pt-1">
          <dt className="font-semibold">Tổng cộng</dt>
          <dd className="font-display text-2xl font-extrabold tabular-nums">
            <AnimatedNumber value={summary.total} format={formatVnd} />
          </dd>
        </div>
      </dl>

      <div className="mt-5">{action}</div>
      <p className="mt-3 text-center text-xs text-subtle">
        Sau khi bấm, ghế được giữ riêng cho bạn trong {holdMinutes} phút để thanh toán.
      </p>
    </section>
  );
}

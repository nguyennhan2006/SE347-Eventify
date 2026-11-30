import { Check } from 'lucide-react';
import { cn } from '@/lib/cn';

const BOOKING_STEPS = ['Chọn ghế', 'Thanh toán', 'Nhận vé'] as const;

/** Booking progress: Chọn ghế -> Thanh toán -> Nhận vé. `current` is 0-based. */
export function Stepper({ current, className }: { current: number; className?: string }) {
  return (
    <ol className={cn('flex items-center gap-2 text-sm', className)} aria-label="Các bước đặt vé">
      {BOOKING_STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={label}
            className="flex items-center gap-2"
            aria-current={active ? 'step' : undefined}
          >
            <span
              className={cn(
                'grid size-7 place-items-center rounded-full text-xs font-bold',
                done && 'bg-primary text-white',
                active && 'bg-white text-bg ring-4 ring-primary/40',
                !done && !active && 'bg-surface-3 text-subtle',
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : i + 1}
            </span>
            <span
              className={cn('hidden sm:inline', active ? 'font-semibold text-fg' : 'text-muted')}
            >
              {label}
            </span>
            {i < BOOKING_STEPS.length - 1 && (
              <span
                className={cn('mx-1 h-px w-6 sm:w-10', done ? 'bg-primary' : 'bg-line-strong')}
                aria-hidden
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

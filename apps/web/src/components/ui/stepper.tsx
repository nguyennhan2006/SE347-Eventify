import { Check } from 'lucide-react';
import { m } from 'motion/react';
import { cn } from '@/lib/cn';
import { TRANSITION } from '@/lib/motion';

const BOOKING_STEPS = ['Chọn ghế', 'Thanh toán', 'Nhận vé'] as const;

/**
 * Booking progress: Chọn ghế -> Thanh toán -> Nhận vé. `current` is 0-based.
 * Each page mounts its own stepper, so the connector into the current step fills
 * on arrival: the user sees the progress they just made.
 */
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
            <m.span
              initial={active && current > 0 ? { scale: 0.6 } : false}
              animate={{ scale: 1 }}
              transition={{ ...TRANSITION.pop, delay: 0.25 }}
              className={cn(
                'grid size-7 place-items-center rounded-full text-xs font-bold',
                done && 'bg-primary text-white',
                active && 'bg-white text-bg ring-4 ring-primary/40',
                !done && !active && 'bg-surface-3 text-subtle',
              )}
            >
              {done ? <Check className="size-4" aria-hidden /> : i + 1}
            </m.span>
            <span
              className={cn('hidden sm:inline', active ? 'font-semibold text-fg' : 'text-muted')}
            >
              {label}
            </span>
            {i < BOOKING_STEPS.length - 1 && (
              <span className="relative mx-1 h-px w-6 overflow-hidden bg-line-strong sm:w-10">
                <m.span
                  initial={{ scaleX: i < current - 1 ? 1 : 0 }}
                  animate={{ scaleX: done ? 1 : 0 }}
                  transition={{ ...TRANSITION.slow, delay: 0.05 }}
                  className="absolute inset-0 origin-left bg-primary"
                  aria-hidden
                />
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

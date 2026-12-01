import { Timer } from 'lucide-react';
import { useAnimate, useReducedMotion } from 'motion/react';
import { useEffect } from 'react';
import { cn } from '@/lib/cn';
import { countdownTone, formatCountdown } from '@/lib/countdown';

/** The seat-hold timer. The deadline comes from the server (booking.expiresAt). */
export function HoldTimer({ msLeft, className }: { msLeft: number; className?: string }) {
  const tone = countdownTone(msLeft);
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();

  // One short shake when the hold enters its last stretch, then stay still.
  useEffect(() => {
    if (tone === 'danger' && !reduce) {
      void animate(scope.current, { x: [0, -5, 5, -3, 3, 0] }, { duration: 0.35 });
    }
  }, [tone, reduce, animate, scope]);

  return (
    <div
      ref={scope}
      className={cn(
        'flex items-center gap-3 rounded-2xl border px-4 py-3 transition-colors duration-300',
        tone === 'calm' && 'border-primary/40 bg-primary/10',
        tone === 'warn' && 'border-warning/50 bg-warning/10',
        tone === 'danger' && 'border-highlight/60 bg-highlight/10',
        className,
      )}
    >
      <Timer
        className={cn(
          'size-5 shrink-0',
          tone === 'calm' && 'text-primary-soft',
          tone === 'warn' && 'text-warning',
          tone === 'danger' && 'animate-pulse-soft text-highlight',
        )}
        aria-hidden
      />
      <div className="text-sm">
        <p className="text-muted">Ghế của bạn được giữ trong</p>
        {/* Announce only the minute changes, not every tick. */}
        <span className="sr-only" aria-live="polite">
          {`Còn ${Math.ceil(msLeft / 60_000)} phút`}
        </span>
      </div>
      <p
        className={cn(
          'ml-auto font-display text-2xl font-extrabold tabular-nums',
          tone === 'danger' && 'text-highlight',
          tone === 'warn' && 'text-warning',
        )}
        aria-hidden
      >
        {formatCountdown(msLeft)}
      </p>
    </div>
  );
}

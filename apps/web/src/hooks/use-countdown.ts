import { useEffect, useRef, useState } from 'react';
import { remainingMs } from '@/lib/countdown';

/** Re-renders every second until `expiresAt`; calls `onExpire` once at zero. */
export function useCountdown(expiresAt: string | undefined, onExpire?: () => void): number {
  const [now, setNow] = useState(() => Date.now());
  const fired = useRef(false);
  const left = expiresAt ? remainingMs(expiresAt, now) : 0;

  useEffect(() => {
    fired.current = false;
  }, [expiresAt]);

  useEffect(() => {
    if (!expiresAt) return;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [expiresAt]);

  useEffect(() => {
    if (expiresAt && left === 0 && !fired.current) {
      fired.current = true;
      onExpire?.();
    }
  }, [expiresAt, left, onExpire]);

  return left;
}

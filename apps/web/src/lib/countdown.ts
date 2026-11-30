/** Milliseconds left until `expiresAt`, never negative. */
export function remainingMs(expiresAt: string | Date, now: number = Date.now()): number {
  const end = typeof expiresAt === 'string' ? Date.parse(expiresAt) : expiresAt.getTime();
  return Math.max(0, end - now);
}

/** "04:07"; rounds up so "00:00" only shows once time is really out. */
export function formatCountdown(ms: number): string {
  const total = Math.ceil(Math.max(0, ms) / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Visual urgency for the hold timer. */
export function countdownTone(ms: number): 'calm' | 'warn' | 'danger' {
  if (ms <= 60_000) return 'danger';
  if (ms <= 120_000) return 'warn';
  return 'calm';
}

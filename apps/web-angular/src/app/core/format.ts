// Copied unchanged from apps/web/src/lib: plain TypeScript, no framework.
/** All dates are shown in Vietnam time, whatever the browser's time zone is. */
const TZ = 'Asia/Ho_Chi_Minh';

const vnd = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
});

export const formatVnd = (amount: number): string => vnd.format(amount);

/** "1,5 tr" / "550k" for tight spots such as legends and chips. */
export function formatVndShort(amount: number): string {
  if (amount >= 1_000_000) {
    const m = amount / 1_000_000;
    return `${m.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  }
  if (amount >= 1_000) return `${Math.round(amount / 1_000)}k`;
  return String(amount);
}

const dateLong = new Intl.DateTimeFormat('vi-VN', {
  timeZone: TZ,
  weekday: 'long',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});
const dateShort = new Intl.DateTimeFormat('vi-VN', {
  timeZone: TZ,
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
});
const time = new Intl.DateTimeFormat('vi-VN', {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});
const dayNum = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, day: '2-digit' });
const monthNum = new Intl.DateTimeFormat('vi-VN', { timeZone: TZ, month: 'numeric' });

export const formatDateLong = (iso: string): string => dateLong.format(new Date(iso));
export const formatDateShort = (iso: string): string => dateShort.format(new Date(iso));
export const formatTime = (iso: string): string => time.format(new Date(iso));
export const formatDateTime = (iso: string): string =>
  `${formatTime(iso)} · ${formatDateShort(iso)}`;

/** Parts for a calendar-style date badge: { day: "05", month: "TH 12" }. */
export function dateBadge(iso: string): { day: string; month: string } {
  const d = new Date(iso);
  return { day: dayNum.format(d), month: `TH ${monthNum.format(d)}` };
}

/** YYYY-MM-DD of a date in Vietnam time (what the API's from/to filters expect). */
export function vnDateKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(date);
}

/** Cover gradient used when an event has no image, driven by its accent hue. */
export function accentGradient(hue: number): string {
  return `linear-gradient(135deg, hsl(${hue} 85% 55%), hsl(${(hue + 50) % 360} 80% 38%))`;
}

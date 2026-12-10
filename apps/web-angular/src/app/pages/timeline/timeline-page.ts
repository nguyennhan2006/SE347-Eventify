import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { MilestoneKind, TimelineItemDto } from '@eventify/contracts';
import {
  LucideArmchair,
  LucideCalendarClock,
  LucideCalendarPlus,
  LucideCircleAlert,
  LucideDoorOpen,
  LucideDynamicIcon,
  LucideFlag,
  LucideMapPin,
  LucideMegaphone,
  LucidePlay,
  LucideSparkles,
  LucideTicket,
  LucideTimer,
} from '@lucide/angular';
import { errorMessage } from '../../core/api';
import { countdownTone, formatCountdown, remainingMs } from '../../core/countdown';
import { accentGradient, formatTime } from '../../core/format';
import { downloadIcs } from '../../core/ics';
import { Timeline } from '../../core/timeline';
import { FollowButton } from '../../features/events/follow-button';
import {
  buildDays,
  DAY,
  type Day,
  dayLabel,
  dayStart,
  type Entry,
  fromNow,
  matches,
  type TimelineFilter,
} from './timeline-utils';

const MILESTONE = {
  LINEUP_REVEAL: { label: 'Công bố nghệ sĩ', icon: LucideSparkles },
  SALE_OPENS: { label: 'Mở bán', icon: LucideMegaphone },
  HOLD_EXPIRES: { label: 'Hết hạn giữ ghế', icon: LucideTimer },
  DOORS_OPEN: { label: 'Mở cửa', icon: LucideDoorOpen },
  STARTS: { label: 'Bắt đầu', icon: LucidePlay },
  ENDS: { label: 'Kết thúc', icon: LucideFlag },
} satisfies Record<MilestoneKind, { label: string; icon: unknown }>;

const hm = (t: number) => formatTime(new Date(t).toISOString());
/** dd/mm; vi-VN's own day-month format uses a hyphen. */
const dm = (t: number) => {
  const d = new Date(t);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const wd = new Intl.DateTimeFormat('vi-VN', { weekday: 'short' });

@Component({
  selector: 'app-timeline-page',
  imports: [
    RouterLink,
    FollowButton,
    LucideDynamicIcon,
    LucideArmchair,
    LucideCalendarClock,
    LucideCalendarPlus,
    LucideCircleAlert,
    LucideMapPin,
    LucideTicket,
  ],
  templateUrl: './timeline-page.html',
  styleUrl: './timeline-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TimelinePage {
  /** ?filter= from the URL; the router's view transition then moves the cards. */
  readonly filter = input<string>();
  protected readonly current = computed<TimelineFilter>(() => {
    const f = this.filter();
    return f === 'going' || f === 'following' ? f : 'all';
  });

  protected readonly tl = inject(Timeline);
  /** Ticks every second: hold countdowns and "15 phút nữa" stay live. */
  protected readonly now = signal(Date.now());
  protected readonly today = computed(() => dayStart(this.now()));

  protected readonly view = computed(() => buildDays(this.tl.items(), this.now(), this.current()));
  protected readonly empty = computed(
    () => !this.view().past.length && this.view().days.every((d) => !d.entries.length),
  );
  private readonly byId = computed(() => new Map(this.tl.items().map((i) => [i.session.id, i])));
  /** Upcoming sessions the user holds tickets for: what "Tải lịch" exports. */
  protected readonly going = computed(() =>
    this.tl.items().filter((i) => i.relation === 'TICKET' && i.stage !== 'ENDED'),
  );

  protected readonly tabs = computed(() =>
    (
      [
        ['all', 'Tất cả'],
        ['going', 'Sẽ tham gia'],
        ['following', 'Đang theo dõi'],
      ] as const
    ).map(([key, label]) => ({
      key,
      label,
      count: this.tl.items().filter((i) => matches(i, key)).length,
    })),
  );

  /** Two weeks from today; a dot per entry, red where two of your sessions clash. */
  protected readonly week = computed(() => {
    const days = new Map(this.view().days.map((d) => [d.at, d]));
    return Array.from({ length: 14 }, (_, i) => {
      const at = dayStart(this.today() + i * DAY + DAY / 2);
      const entries = days.get(at)?.entries ?? [];
      return {
        at,
        name: i === 0 ? 'Nay' : wd.format(at),
        num: new Date(at).getDate(),
        dots: entries.slice(0, 3).map((e) => this.hard(e.item)),
      };
    });
  });

  constructor() {
    this.tl.res.reload();
    const id = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  /** Where the "now" line goes among today's entries. */
  protected nowIndex(d: Day): number {
    const i = d.entries.findIndex((e) => e.at > this.now());
    return i < 0 ? d.entries.length : i;
  }

  protected nextOf(e: Entry) {
    return e.milestones.find((m) => m.at > this.now());
  }

  protected hard(i: TimelineItemDto): boolean {
    return i.conflicts.some((c) => c.severity === 'HARD');
  }

  protected relationLabel(i: TimelineItemDto): string {
    if (i.relation === 'TICKET') return `${i.ticketCount} vé`;
    if (i.relation === 'HOLD') return `Giữ ${i.hold?.seats} ghế`;
    return 'Theo dõi';
  }

  protected stageLabel(i: TimelineItemDto): string {
    const now = this.now();
    switch (i.stage) {
      case 'SALE_SOON': {
        const opens = i.milestones.find((m) => m.kind === 'SALE_OPENS');
        return opens ? `Mở bán ${fromNow(Date.parse(opens.at), now)}` : 'Chưa mở bán';
      }
      case 'ON_SALE':
        return i.relation === 'FAVORITE'
          ? 'Đang mở bán'
          : `Diễn ra ${fromNow(Date.parse(i.session.startsAt), now)}`;
      case 'DOORS_OPEN':
        return 'Đang mở cửa';
      case 'LIVE':
        return 'Đang diễn ra';
      default:
        return 'Đã kết thúc';
    }
  }

  protected clashes(i: TimelineItemDto) {
    return i.conflicts.flatMap((c) => {
      const o = this.byId().get(c.sessionId);
      if (!o) return [];
      const lead =
        c.severity === 'HARD'
          ? `Trùng giờ với suất bạn cũng ${o.relation === 'HOLD' ? 'đang giữ ghế' : 'đã có vé'}`
          : i.relation === 'FAVORITE'
            ? 'Trùng với suất bạn đã có vé'
            : 'Trùng với sự kiện bạn theo dõi';
      const when = `${hm(Date.parse(o.busyFrom))} - ${hm(Date.parse(o.busyUntil))}`;
      return [
        { hard: c.severity === 'HARD', lead, title: o.event.title, slug: o.event.slug, when },
      ];
    });
  }

  protected holdLeft(i: TimelineItemDto) {
    const ms = remainingMs(i.hold!.expiresAt, this.now());
    return { text: formatCountdown(ms), tone: countdownTone(ms) };
  }

  protected jump(at: number): void {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(`d-${at}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
  }

  protected exportAll(): void {
    downloadIcs(this.going(), 'eventify-lich-cua-toi.ics');
  }

  protected exportOne(i: TimelineItemDto): void {
    downloadIcs([i], `${i.event.slug}.ics`);
  }

  protected readonly MILESTONE = MILESTONE;
  protected readonly dayLabel = dayLabel;
  protected readonly fromNow = fromNow;
  protected readonly hm = hm;
  /** "20:00", or "12/12 20:00" when the milestone falls on another day (sale opening, reveal). */
  protected stamp(at: number, day: number): string {
    return dayStart(at) === day ? hm(at) : `${dm(at)} ${hm(at)}`;
  }
  protected readonly dm = dm;
  protected readonly gradient = accentGradient;
  protected readonly errorMessage = errorMessage;
}

import { NgTemplateOutlet } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import type { DataEnvelope, EventDetailDto, SessionDto, TicketTypeDto } from '@eventify/contracts';
import {
  LucideArmchair,
  LucideCircleAlert,
  LucideCalendarDays,
  LucideCheck,
  LucideChevronRight,
  LucideClock,
  LucideDoorOpen,
  LucideMapPin,
  LucideSearchX,
  LucideShieldAlert,
  LucideSparkles,
  LucideTag,
  LucideUserRound,
} from '@lucide/angular';
import { API, errorMessage } from '../../core/api';
import {
  dateBadge,
  formatDateLong,
  formatDateTime,
  formatTime,
  formatVnd,
} from '../../core/format';
import { Timeline } from '../../core/timeline';
import { Lineup } from '../../features/artists/lineup';
import { EventCover } from '../../features/events/event-cover';
import { FollowButton } from '../../features/events/follow-button';
import { RelatedEvents } from './related-events';

@Component({
  selector: 'app-event-detail-page',
  imports: [
    RouterLink,
    NgTemplateOutlet,
    EventCover,
    RelatedEvents,
    FollowButton,
    Lineup,
    LucideArmchair,
    LucideCheck,
    LucideSparkles,
    LucideCircleAlert,
    LucideCalendarDays,
    LucideChevronRight,
    LucideClock,
    LucideDoorOpen,
    LucideMapPin,
    LucideSearchX,
    LucideShieldAlert,
    LucideTag,
    LucideUserRound,
  ],
  templateUrl: './event-detail-page.html',
  styleUrl: './event-detail-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDetailPage {
  /** Route param :slug, bound by withComponentInputBinding(). */
  readonly slug = input.required<string>();

  protected readonly res = httpResource<DataEnvelope<EventDetailDto>>(
    () => `${API}/events/${encodeURIComponent(this.slug())}`,
  );
  protected readonly event = computed(() => (this.res.hasValue() ? this.res.value().data : null));
  protected readonly paragraphs = computed(() => this.event()?.description.split(/\n{2,}/) ?? []);
  protected readonly bookable = computed(() =>
    this.event()?.sessions.find((s) => s.onSale && s.seatsLeft > 0),
  );
  /** The session whose ticket tiers the "Chọn trải nghiệm" cards describe. */
  protected readonly tierSession = computed(() => {
    const sessions = this.event()?.sessions ?? [];
    return this.bookable() ?? sessions.find((s) => Date.parse(s.startsAt) > this.now);
  });
  protected readonly totals = computed(() => {
    const sessions = this.event()?.sessions ?? [];
    return {
      capacity: sessions.reduce((n, s) => n + s.capacity, 0),
      left: sessions.reduce((n, s) => n + s.seatsLeft, 0),
    };
  });
  protected readonly now = Date.now();
  private readonly timeline = inject(Timeline);

  constructor() {
    const title = inject(Title);
    effect(() => {
      const e = this.event();
      if (e) title.setTitle(`${e.title} · Eventify`);
    });
  }

  /** Seeded descriptions are comma-separated perks: "Hàng ghế đầu, Check-in ưu tiên". */
  protected perks(t: TicketTypeDto): string[] {
    return t.description?.split(/,\s*/).filter(Boolean) ?? [];
  }

  protected soldPercent(left: number, capacity: number): number {
    return capacity > 0 ? Math.round(((capacity - left) / capacity) * 100) : 0;
  }

  protected priceRange(s: SessionDto): string {
    const prices = s.ticketTypes.map((t) => t.price);
    if (!prices.length) return '';
    const lo = Math.min(...prices);
    const hi = Math.max(...prices);
    return lo === hi ? formatVnd(lo) : `${formatVnd(lo)} - ${formatVnd(hi)}`;
  }

  protected blockedLabel(s: SessionDto): string | null {
    if (Date.parse(s.startsAt) <= this.now) return 'Đã diễn ra';
    if (s.seatsLeft === 0) return 'Hết vé';
    if (s.onSale) return null;
    return s.saleStartsAt && Date.parse(s.saleStartsAt) > this.now
      ? `Mở bán ${formatDateTime(s.saleStartsAt)}`
      : 'Chưa mở bán';
  }

  /** Another session the user is going to that overlaps this one (doors to end, or start + 2h). */
  protected clashWith(s: SessionDto) {
    const from = Date.parse(s.doorsOpenAt ?? s.startsAt);
    const until = s.endsAt ? Date.parse(s.endsAt) : Date.parse(s.startsAt) + 2 * 3_600_000;
    return this.timeline
      .items()
      .find(
        (i) =>
          i.relation !== 'FAVORITE' &&
          i.session.id !== s.id &&
          Date.parse(i.busyFrom) < until &&
          from < Date.parse(i.busyUntil),
      );
  }

  protected readonly errorMessage = errorMessage;
  protected readonly dateBadge = dateBadge;
  protected readonly formatDateLong = formatDateLong;
  protected readonly formatTime = formatTime;
  protected readonly formatVnd = formatVnd;
}

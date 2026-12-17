import { NgTemplateOutlet } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  type ElementRef,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import type { BookingDto, DataEnvelope, SeatDto, SeatMapDto } from '@eventify/contracts';
import {
  LucideArmchair,
  LucideArrowLeft,
  LucideCalendarDays,
  LucideCircleAlert,
  LucideMapPin,
  LucideSearchX,
  LucideX,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { API, errorCode, errorMessage, seatIdsOf } from '../../core/api';
import { Auth } from '../../core/auth';
import { formatDateLong, formatTime, formatVnd } from '../../core/format';
import { Toasts } from '../../core/toast';
import { SeatMap } from '../../features/seatmap/seat-map';
import {
  isSelectable,
  pruneSelection,
  sameSeats,
  seatTitle,
  summarize,
  toggleSeat,
} from '../../features/seatmap/selection';
import { Glass } from '../../shared/glass';
import { Stepper } from '../../shared/stepper';

/** Seat availability changes while the user looks at it. */
const POLL_MS = 10_000;

/** Picked-but-not-held seats survive the login redirect and a reload (not a new tab). */
const draftKey = (sessionId: string) => `eventify-seats:${sessionId}`;
function loadDraft(sessionId: string): string[] {
  try {
    const ids: unknown = JSON.parse(sessionStorage.getItem(draftKey(sessionId)) ?? '[]');
    return Array.isArray(ids) ? ids.filter((id) => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

@Component({
  selector: 'app-seat-page',
  imports: [
    Glass,
    RouterLink,
    NgTemplateOutlet,
    SeatMap,
    Stepper,
    LucideArmchair,
    LucideArrowLeft,
    LucideCalendarDays,
    LucideCircleAlert,
    LucideMapPin,
    LucideSearchX,
    LucideX,
  ],
  templateUrl: './seat-page.html',
  styleUrl: './seat-page.css',
  host: { '(window:focus)': 'seatMap.reload()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatPage {
  readonly sessionId = input.required<string>();

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly auth = inject(Auth);
  private readonly toasts = inject(Toasts);

  protected readonly seatMap = httpResource<DataEnvelope<SeatMapDto>>(
    () => `${API}/sessions/${this.sessionId()}/seats`,
  );
  /** Polls keep the last value on screen (status 'reloading'), so nothing flickers. */
  protected readonly data = computed(() =>
    this.seatMap.hasValue() ? this.seatMap.value().data : null,
  );
  protected readonly selected = linkedSignal(() => loadDraft(this.sessionId()));
  protected readonly focusTier = signal<string | null>(null);
  protected readonly holding = signal(false);

  protected readonly max = computed(() => this.data()?.maxSeatsPerBooking ?? 6);
  protected readonly summary = computed(() => {
    const d = this.data();
    return d
      ? summarize(this.selected(), d.seats, d.ticketTypes, d.serviceFeePerTicket)
      : summarize([], [], [], 0);
  });
  /** Coming back to an unfinished hold with the same seats: go straight to checkout. */
  protected readonly resumesHold = computed(() => {
    const d = this.data();
    if (!d?.activeBookingId) return false;
    const mine = d.seats.filter((s) => s.heldByMe).map((s) => s.id);
    return sameSeats(mine, this.selected());
  });

  private resumed = false;
  private readonly countEl = viewChild<ElementRef<HTMLElement>>('countEl');

  constructor() {
    const id = setInterval(() => this.seatMap.reload(), POLL_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(id));

    effect(() =>
      sessionStorage.setItem(draftKey(this.sessionId()), JSON.stringify(this.selected())),
    );

    // The "2/6" badge pops whenever the count changes (Web Animations API).
    effect(() => {
      this.summary().lines.length;
      untracked(this.countEl)?.nativeElement.animate([{ scale: 0.7 }, { scale: 1 }], {
        duration: 350,
        easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      });
    });

    const title = inject(Title);
    effect(() => {
      const d = this.data();
      if (d) title.setTitle(`Chọn ghế · ${d.session.event.title} · Eventify`);
    });

    // Runs on every refresh: resume an unfinished hold, then drop seats someone else took.
    effect(() => {
      const d = this.data();
      if (!d) return;
      const selected = untracked(this.selected);
      if (!this.resumed) {
        this.resumed = true;
        const mine = d.seats.filter((s) => s.heldByMe).map((s) => s.id);
        if (mine.length && !selected.length) return this.selected.set(mine);
      }
      const selectable = new Set(d.seats.filter(isSelectable).map((s) => s.id));
      const { next, lost } = pruneSelection(selected, selectable);
      if (!lost.length) return;
      this.selected.set(next);
      this.toasts.show(
        `${this.titles(lost).join(', ')} vừa có người đặt và đã được bỏ khỏi lựa chọn của bạn.`,
        'warning',
      );
    });
  }

  protected toggle(seat: SeatDto): void {
    const { next, result } = toggleSeat(this.selected(), seat.id, this.max());
    if (result === 'limit') this.toasts.show(`Mỗi lần đặt tối đa ${this.max()} ghế.`);
    else this.selected.set(next);
  }

  protected remove(seatId: string): void {
    this.selected.update((ids) => ids.filter((id) => id !== seatId));
  }

  protected async proceed(): Promise<void> {
    const d = this.data();
    if (!d) return;
    const login = () =>
      this.router.navigate(['/login'], { queryParams: { next: this.router.url } });
    if (!this.auth.user()) {
      this.toasts.show('Đăng nhập để giữ ghế. Lựa chọn của bạn vẫn được lưu lại.');
      void login();
      return;
    }
    if (this.resumesHold() && d.activeBookingId) {
      void this.router.navigate(['/checkout', d.activeBookingId]);
      return;
    }
    this.holding.set(true);
    try {
      const res = await firstValueFrom(
        this.http.post<DataEnvelope<BookingDto>>(`${API}/bookings`, {
          sessionId: this.sessionId(),
          seatIds: this.selected(),
        }),
      );
      this.selected.set([]);
      void this.router.navigate(['/checkout', res.data.id]);
    } catch (error) {
      const code = errorCode(error);
      if (code === 'SEAT_UNAVAILABLE') {
        const lost = seatIdsOf(error);
        this.selected.update((ids) => ids.filter((id) => !lost.includes(id)));
        this.seatMap.reload();
        const labels = this.titles(lost);
        this.toasts.show(
          labels.length
            ? `${labels.join(', ')} vừa được người khác giữ. Vui lòng chọn ghế khác.`
            : errorMessage(error),
          'error',
        );
      } else if (code === 'UNAUTHORIZED') {
        void login();
      } else {
        this.toasts.show(errorMessage(error), 'error');
      }
    } finally {
      this.holding.set(false);
    }
  }

  private titles(ids: readonly string[]): string[] {
    const d = this.data();
    return d ? d.seats.filter((s) => ids.includes(s.id)).map((s) => seatTitle(s, d.layout)) : [];
  }

  protected sectionOf(seat: SeatDto): string {
    const d = this.data();
    return d ? seatTitle(seat, d.layout).split(' · ')[0]! : seat.section;
  }

  protected readonly errorMessage = errorMessage;
  protected readonly formatDateLong = formatDateLong;
  protected readonly formatTime = formatTime;
  protected readonly formatVnd = formatVnd;
}

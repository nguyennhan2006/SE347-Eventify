import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DataEnvelope, TicketDto } from '@eventify/contracts';
import { LucideCalendarDays, LucideTicket } from '@lucide/angular';
import { API, errorMessage } from '../../core/api';
import { accentGradient, formatDateLong, formatTime } from '../../core/format';
import { TICKET_STATUS } from '../../features/tickets/ticket-stub';

/** Splits tickets by whether the session has started; upcoming soonest first. */
function splitTickets(tickets: TicketDto[], now: number) {
  const at = (t: TicketDto) => Date.parse(t.session.startsAt);
  return {
    upcoming: tickets.filter((t) => at(t) >= now).sort((a, b) => at(a) - at(b)),
    past: tickets.filter((t) => at(t) < now).sort((a, b) => at(b) - at(a)),
  };
}

@Component({
  selector: 'app-my-tickets-page',
  imports: [RouterLink, LucideCalendarDays, LucideTicket],
  template: `
    <div class="page page-narrow mine">
      <h1>Vé của tôi</h1>
      <p class="sub">Mở một vé để xem mã QR khi tới cửa soát vé.</p>

      <!-- The tab lives in the URL (?tab=past), so the router's view transition slides the pill. -->
      <div class="tabs" role="tablist" aria-label="Lọc vé">
        @for (t of tabs; track t.key) {
          <a
            role="tab"
            [routerLink]="[]"
            [queryParams]="{ tab: t.key === 'upcoming' ? null : t.key }"
            replaceUrl
            [attr.aria-selected]="current() === t.key"
            [class.active]="current() === t.key"
          >
            @if (current() === t.key) {
              <span class="pill"></span>
            }
            {{ t.label }} <small>{{ groups()[t.key].length }}</small>
          </a>
        }
      </div>

      <div role="tabpanel" class="list">
        @if (res.error(); as failure) {
          <div class="empty">
            <svg lucideTicket aria-hidden="true"></svg>
            <h2>Không tải được vé</h2>
            <p>{{ errorMessage(failure) }}</p>
          </div>
        } @else if (res.hasValue()) {
          @for (t of groups()[current()]; track t.id; let i = $index) {
            <a class="row" [routerLink]="['/me/tickets', t.code]" [style.--i]="i">
              <div class="thumb" [style.background]="gradient(t.event.accentHue)">
                @if (t.event.coverImageUrl) {
                  <img [src]="t.event.coverImageUrl" alt="" loading="lazy" />
                }
              </div>
              <div class="info">
                <p class="title">{{ t.event.title }}</p>
                <p class="when">
                  <svg lucideCalendarDays aria-hidden="true"></svg>
                  {{ formatTime(t.session.startsAt) }} · {{ formatDateLong(t.session.startsAt) }}
                </p>
                <p class="seat">
                  <span class="dot" [style.background]="t.ticketTypeColor"></span> {{ t.seatLabel }}
                </p>
              </div>
              <span class="tag" [class]="status[t.status].tone">{{ status[t.status].label }}</span>
            </a>
          } @empty {
            <div class="empty">
              <svg lucideTicket aria-hidden="true"></svg>
              <h2>
                {{
                  current() === 'upcoming' ? 'Bạn chưa có vé sắp tới' : 'Chưa có vé nào đã diễn ra'
                }}
              </h2>
              <p>Tìm một đêm nhạc hay vở kịch, chọn ghế ưng ý và vé sẽ xuất hiện ở đây.</p>
              <a routerLink="/explore" class="btn btn-primary">Khám phá sự kiện</a>
            </div>
          }
        } @else {
          @for (s of [0, 1, 2]; track s) {
            <div class="skeleton" style="height: 6.5rem; border-radius: var(--radius-2xl)"></div>
          }
        }
      </div>
    </div>
  `,
  styles: `
    .mine h1 {
      font-size: 1.875rem;
      font-weight: 800;
    }
    .sub {
      margin-top: 0.5rem;
      color: var(--color-muted);
    }
    .list {
      display: grid;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 1rem;
      padding: 0.75rem;
      border: 1px solid var(--color-line);
      border-radius: var(--radius-2xl);
      background: var(--color-surface);
      transition:
        border-color 150ms,
        translate 400ms var(--ease-spring);
      animation: row-in 400ms var(--ease-out) backwards;
      animation-delay: calc(min(var(--i, 0), 8) * 50ms);
      &:hover {
        border-color: rgb(from var(--color-primary) r g b / 0.5);
        translate: 4px 0;
      }
      @media (width < 480px) {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        & .thumb {
          grid-row: span 2;
          width: 4rem;
          height: 4rem;
        }
        & .tag {
          justify-self: start;
        }
      }
    }
    @keyframes row-in {
      from {
        opacity: 0;
        translate: 0 10px;
      }
    }
    .thumb {
      position: relative;
      flex-shrink: 0;
      width: 5rem;
      height: 5rem;
      overflow: hidden;
      border-radius: var(--radius-xl);
      & img {
        position: absolute;
        inset: 0;
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }
    .info {
      display: grid;
      flex: 1;
      gap: 0.25rem;
      min-width: 0;
    }
    .title {
      overflow: hidden;
      font-weight: 600;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .row:hover .title {
      color: var(--color-primary-soft);
    }
    .when,
    .seat {
      display: flex;
      align-items: center;
      gap: 0.375rem;
      font-size: 0.875rem;
      color: var(--color-muted);
      & svg {
        flex-shrink: 0;
        width: 1rem;
        height: 1rem;
      }
    }
    .seat {
      color: var(--color-fg);
    }
    .dot {
      width: 0.625rem;
      height: 0.625rem;
      border-radius: 50%;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MyTicketsPage {
  /** ?tab= from the URL. */
  readonly tab = input<string>();
  protected readonly current = computed(() => (this.tab() === 'past' ? 'past' : 'upcoming'));

  protected readonly res = httpResource<DataEnvelope<TicketDto[]>>(() => `${API}/me/tickets`);
  private readonly now = Date.now();
  protected readonly groups = computed(() =>
    splitTickets(this.res.hasValue() ? this.res.value().data : [], this.now),
  );

  protected readonly tabs = [
    { key: 'upcoming', label: 'Sắp diễn ra' },
    { key: 'past', label: 'Đã diễn ra' },
  ] as const;
  protected readonly status = TICKET_STATUS;
  protected readonly gradient = accentGradient;
  protected readonly errorMessage = errorMessage;
  protected readonly formatDateLong = formatDateLong;
  protected readonly formatTime = formatTime;
}

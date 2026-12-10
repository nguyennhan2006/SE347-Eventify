import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DataEnvelope, OrderDto } from '@eventify/contracts';
import { LucideCheck, LucideClock, LucideSearchX, LucideTicket } from '@lucide/angular';
import { API, errorMessage } from '../../core/api';
import { formatDateLong, formatTime, formatVnd } from '../../core/format';
import { TicketStub } from '../../features/tickets/ticket-stub';
import { Stepper } from '../../shared/stepper';

@Component({
  selector: 'app-order-page',
  imports: [RouterLink, Stepper, TicketStub, LucideCheck, LucideClock, LucideSearchX, LucideTicket],
  template: `
    @if (order(); as o) {
      @if (o.status === 'PAID') {
        <div class="page order">
          <div class="top"><app-stepper [current]="2" /></div>
          <section class="done">
            <span class="badge"><svg lucideCheck aria-hidden="true"></svg></span>
            <h1>Đặt vé thành công!</h1>
            <p>
              Vé điện tử đã sẵn sàng. Đưa mã QR cho nhân viên soát vé tại cửa
              <strong>{{ o.session.venue.name }}</strong> lúc {{ formatTime(o.session.startsAt) }},
              {{ formatDateLong(o.session.startsAt) }}.
            </p>
            <dl class="stats">
              <div class="facts">
                <dt>Mã đơn</dt>
                <dd>{{ o.code }}</dd>
              </div>
              <div class="facts">
                <dt>Số vé</dt>
                <dd>{{ o.tickets.length }}</dd>
              </div>
              <div class="facts">
                <dt>Phí dịch vụ</dt>
                <dd>{{ formatVnd(o.serviceFee) }}</dd>
              </div>
              @if (o.discount) {
                <div class="facts" [title]="o.voucherCode">
                  <dt>Giảm giá</dt>
                  <dd>−{{ formatVnd(o.discount) }}</dd>
                </div>
              }
              <div class="facts">
                <dt>Đã thanh toán</dt>
                <dd>{{ formatVnd(o.totalAmount) }}</dd>
              </div>
            </dl>
          </section>

          <section aria-labelledby="tickets-title" class="tickets">
            <h2 id="tickets-title">Vé của bạn</h2>
            <div class="ticket-grid">
              @for (t of o.tickets; track t.id; let i = $index) {
                <app-ticket-stub [ticket]="t" class="deal" [style.--i]="i" />
              }
            </div>
            <div class="actions">
              <a routerLink="/me/tickets" class="btn btn-primary">
                <svg lucideTicket aria-hidden="true"></svg> Xem tất cả vé của tôi
              </a>
              <a routerLink="/explore" class="btn btn-outline">Khám phá thêm sự kiện</a>
            </div>
          </section>
        </div>
      } @else {
        <div class="page page-narrow">
          <div class="empty" style="margin-top: 3rem">
            <svg lucideClock aria-hidden="true"></svg>
            <h2>Đơn {{ o.code }} chưa được thanh toán</h2>
            <p>Nếu ghế vẫn đang được giữ, bạn có thể quay lại để hoàn tất thanh toán.</p>
            <a class="btn btn-primary" [routerLink]="['/checkout', o.bookingId]"
              >Tiếp tục thanh toán</a
            >
          </div>
        </div>
      }
    } @else if (res.error(); as failure) {
      <div class="page page-narrow">
        <div class="empty" style="margin-top: 3rem">
          <svg lucideSearchX aria-hidden="true"></svg>
          <h2>Không tìm thấy đơn hàng</h2>
          <p>{{ errorMessage(failure) }}</p>
          <a routerLink="/me/tickets" class="btn btn-primary">Xem vé của tôi</a>
        </div>
      </div>
    } @else {
      <p class="spinner" role="status">Đang tải...</p>
    }
  `,
  styles: `
    .order {
      max-width: 64rem;
    }
    .top {
      display: flex;
      justify-content: flex-end;
    }
    .done {
      display: grid;
      justify-items: center;
      margin-top: 2rem;
      text-align: center;
      & h1 {
        margin-top: 1.5rem;
        font-size: clamp(1.875rem, 4vw, 2.25rem);
        font-weight: 800;
      }
      & > p {
        max-width: 36rem;
        margin-top: 0.75rem;
        color: var(--color-muted);
        & strong {
          color: var(--color-fg);
        }
      }
    }
    /* Spring pop, then a ring that ripples out once. */
    .badge {
      position: relative;
      display: grid;
      place-items: center;
      width: 5rem;
      height: 5rem;
      border-radius: 50%;
      background: rgb(34 197 94 / 0.15);
      color: var(--color-success);
      animation: pop-in 700ms var(--ease-spring) backwards;
      & svg {
        width: 2.5rem;
        height: 2.5rem;
        stroke-width: 3;
      }
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        border-radius: 50%;
        box-shadow: 0 0 0 0 rgb(34 197 94 / 0.5);
        animation: ripple 1.2s 400ms ease-out;
      }
    }
    @keyframes ripple {
      to {
        box-shadow: 0 0 0 24px rgb(34 197 94 / 0);
      }
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 1px;
      width: 100%;
      max-width: 48rem;
      margin: 1.5rem 0 0;
      overflow: hidden;
      border: 1px solid var(--color-line);
      border-radius: var(--radius-2xl);
      background: var(--color-line);
      font-size: 0.875rem;
      text-align: left;
      /* 4 or 5 facts (with a discount): one row on wide screens, an odd last one spans on phones. */
      @media (width >= 640px) {
        grid-template-columns: none;
        grid-auto-columns: 1fr;
        grid-auto-flow: column;
      }
      & > div {
        padding: 0.75rem 1rem;
        background: var(--color-surface);
        @media (width < 640px) {
          &:last-child:nth-child(odd) {
            grid-column: span 2;
          }
        }
      }
    }
    .tickets {
      margin-top: 3rem;
      & h2 {
        font-size: 1.25rem;
        font-weight: 700;
      }
    }
    .ticket-grid {
      display: grid;
      gap: 1.5rem;
      margin-top: 1.25rem;
      @media (width >= 640px) {
        grid-template-columns: repeat(2, 1fr);
      }
      @media (width >= 1024px) {
        grid-template-columns: repeat(3, 1fr);
      }
    }
    /* Tickets are dealt out one after another. */
    .deal {
      display: block;
      animation: deal 600ms var(--ease-spring) backwards;
      animation-delay: calc(150ms + var(--i, 0) * 90ms);
    }
    @keyframes deal {
      from {
        opacity: 0;
        translate: 0 24px;
        rotate: -3deg;
      }
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 0.75rem;
      margin-top: 2rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderPage {
  readonly orderId = input.required<string>();
  protected readonly res = httpResource<DataEnvelope<OrderDto>>(
    () => `${API}/orders/${this.orderId()}`,
  );
  protected readonly order = computed(() => (this.res.hasValue() ? this.res.value().data : null));

  protected readonly errorMessage = errorMessage;
  protected readonly formatDateLong = formatDateLong;
  protected readonly formatTime = formatTime;
  protected readonly formatVnd = formatVnd;
}

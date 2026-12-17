import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { DataEnvelope, TicketDto } from '@eventify/contracts';
import { LucideArrowLeft, LucideSun, LucideTicket } from '@lucide/angular';
import { API, errorMessage } from '../../core/api';
import { TicketStub } from '../../features/tickets/ticket-stub';

@Component({
  selector: 'app-ticket-detail-page',
  imports: [RouterLink, TicketStub, LucideArrowLeft, LucideSun, LucideTicket],
  template: `
    @if (ticket(); as t) {
      <div class="page detail">
        <a routerLink="/me/tickets" class="back-link"
          ><svg lucideArrowLeft aria-hidden="true"></svg> Vé của tôi</a
        >
        <app-ticket-stub class="stub" [ticket]="t" [large]="true" />
        @if (t.status === 'VALID') {
          <p class="tip">
            <svg lucideSun aria-hidden="true"></svg> Tăng độ sáng màn hình khi đưa mã QR cho nhân
            viên soát vé.
          </p>
        }
      </div>
    } @else if (res.error(); as failure) {
      <div class="page page-narrow">
        <div class="empty" style="margin-top: 3rem">
          <svg lucideTicket aria-hidden="true"></svg>
          <h2>Không tìm thấy vé</h2>
          <p>{{ errorMessage(failure) }}</p>
          <a routerLink="/me/tickets" class="btn btn-primary">Về danh sách vé</a>
        </div>
      </div>
    } @else {
      <p class="spinner" role="status">Đang tải...</p>
    }
  `,
  styles: `
    .detail {
      max-width: 28rem;
    }
    .stub {
      display: block;
      margin-top: 1.25rem;
      animation: pop-in 500ms var(--ease-spring) backwards;
    }
    .tip {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      margin-top: 1.25rem;
      text-align: center;
      font-size: 0.875rem;
      color: var(--color-muted);
      & svg {
        width: 1rem;
        height: 1rem;
        color: var(--color-warning);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketDetailPage {
  readonly code = input.required<string>();
  protected readonly res = httpResource<DataEnvelope<TicketDto>>(
    () => `${API}/me/tickets/${encodeURIComponent(this.code())}`,
  );
  protected readonly ticket = computed(() => (this.res.hasValue() ? this.res.value().data : null));
  protected readonly errorMessage = errorMessage;
}

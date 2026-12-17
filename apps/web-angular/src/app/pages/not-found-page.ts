import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideCompass } from '@lucide/angular';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, LucideCompass],
  template: `
    <div class="page page-narrow">
      <div class="empty" style="margin-top: 3rem">
        <svg lucideCompass aria-hidden="true"></svg>
        <h2>Trang này không tồn tại</h2>
        <p>Có thể đường dẫn đã cũ hoặc gõ nhầm. Thử tìm sự kiện từ trang Khám phá.</p>
        <a routerLink="/explore" class="btn btn-primary">Đi tới Khám phá</a>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundPage {}

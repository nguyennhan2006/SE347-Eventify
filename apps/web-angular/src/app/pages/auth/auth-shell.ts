import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArmchair, LucideQrCode, LucideZap } from '@lucide/angular';

/** Two-column frame shared by the login and register pages. */
@Component({
  selector: 'app-auth-shell',
  imports: [RouterLink, LucideArmchair, LucideQrCode, LucideZap],
  template: `
    <div class="shell">
      <div class="promo">
        <a routerLink="/" class="logo">
          <img src="favicon.svg" alt="" width="32" height="32" />
          <span>Event<span class="text-gradient">ify</span></span>
        </a>
        <div>
          <h2>Ghế đẹp không chờ ai. <span class="text-gradient">Đặt ngay trong vài phút.</span></h2>
          <ul>
            <li>
              <svg lucideArmchair aria-hidden="true"></svg> Chọn ghế trên sơ đồ, xem giá từng khu
            </li>
            <li>
              <svg lucideZap aria-hidden="true"></svg> Ghế được giữ riêng cho bạn khi thanh toán
            </li>
            <li><svg lucideQrCode aria-hidden="true"></svg> Vé QR có ngay trong tài khoản</li>
          </ul>
        </div>
        <p class="small">Đồ án SE347 · dữ liệu mẫu</p>
      </div>
      <div class="content">
        <h1>{{ heading() }}</h1>
        <div class="sub"><ng-content select="[sub]" /></div>
        <div class="body"><ng-content /></div>
      </div>
    </div>
  `,
  styles: `
    .shell {
      display: grid;
      align-items: center;
      gap: 2.5rem;
      max-width: 72rem;
      min-height: calc(100dvh - 4rem);
      margin-inline: auto;
      padding: 2.5rem 1rem;
      @media (width >= 1024px) {
        grid-template-columns: 1fr 1fr;
      }
    }
    .promo {
      display: none;
      flex-direction: column;
      justify-content: space-between;
      height: 100%;
      min-height: 32rem;
      padding: 2.5rem;
      border: 1px solid var(--color-line);
      border-radius: 1.5rem;
      background:
        radial-gradient(
          60% 80% at 15% 10%,
          rgb(from var(--color-primary) r g b / 0.45),
          transparent 60%
        ),
        radial-gradient(
          50% 70% at 85% 20%,
          rgb(from var(--color-accent) r g b / 0.32),
          transparent 60%
        ),
        var(--color-bg);
      @media (width >= 1024px) {
        display: flex;
      }
      & h2 {
        font-size: 1.875rem;
        font-weight: 800;
        line-height: 1.2;
      }
      & ul {
        display: grid;
        gap: 0.75rem;
        margin: 1.5rem 0 0;
        padding: 0;
        list-style: none;
        color: var(--color-muted);
      }
      & li {
        display: flex;
        align-items: center;
        gap: 0.75rem;
      }
      & svg {
        width: 1.25rem;
        height: 1.25rem;
        color: var(--color-primary-soft);
      }
    }
    .logo {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-family: var(--font-display);
      font-size: 1.25rem;
      font-weight: 800;
    }
    .small {
      font-size: 0.75rem;
      color: var(--color-subtle);
    }
    .content {
      width: 100%;
      max-width: 28rem;
      margin-inline: auto;
      animation: rise 450ms var(--ease-out);
      & h1 {
        font-size: 1.875rem;
        font-weight: 800;
      }
    }
    .sub {
      margin-top: 0.5rem;
      color: var(--color-muted);
    }
    .body {
      margin-top: 2rem;
    }
    @keyframes rise {
      from {
        opacity: 0;
        translate: 0 12px;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AuthShell {
  readonly heading = input.required<string>();
}

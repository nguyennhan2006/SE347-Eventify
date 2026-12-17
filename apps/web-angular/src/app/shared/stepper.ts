import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LucideCheck } from '@lucide/angular';

/**
 * Booking progress: Chọn ghế -> Thanh toán -> Nhận vé. Each page mounts its own
 * stepper, so the line into the current step fills on arrival (CSS keyframes).
 */
@Component({
  selector: 'app-stepper',
  imports: [LucideCheck],
  template: `
    <ol aria-label="Các bước đặt vé">
      @for (label of steps; track label; let i = $index) {
        <li [attr.aria-current]="i === current() ? 'step' : null">
          <span class="dot" [class.done]="i < current()" [class.active]="i === current()">
            @if (i < current()) {
              <svg lucideCheck aria-hidden="true"></svg>
            } @else {
              {{ i + 1 }}
            }
          </span>
          <span class="label" [class.active]="i === current()">{{ label }}</span>
          @if (i < steps.length - 1) {
            <span
              class="line"
              [class.full]="i < current() - 1"
              [class.fill]="i === current() - 1"
            ></span>
          }
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      margin: 0;
      padding: 0;
      list-style: none;
      font-size: 0.875rem;
    }
    li {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    .dot {
      display: grid;
      place-items: center;
      width: 1.75rem;
      height: 1.75rem;
      border-radius: 50%;
      background: var(--color-surface-3);
      color: var(--color-subtle);
      font-size: 0.75rem;
      font-weight: 700;
      & svg {
        width: 1rem;
        height: 1rem;
      }
      &.done {
        background: var(--color-primary);
        color: white;
      }
      &.active {
        background: white;
        color: var(--color-bg);
        box-shadow: 0 0 0 4px rgb(from var(--color-primary) r g b / 0.4);
        animation: pop-in 400ms 250ms var(--ease-spring) backwards;
      }
    }
    .label {
      display: none;
      color: var(--color-muted);
      &.active {
        color: var(--color-fg);
        font-weight: 600;
      }
      @media (width >= 640px) {
        display: inline;
      }
    }
    .line {
      position: relative;
      width: 1.5rem;
      height: 1px;
      margin-inline: 0.25rem;
      overflow: hidden;
      background: var(--color-line-strong);
      @media (width >= 640px) {
        width: 2.5rem;
      }
      &::after {
        content: '';
        position: absolute;
        inset: 0;
        background: var(--color-primary);
        transform-origin: left;
        scale: 0 1;
      }
      &.full::after {
        scale: 1 1;
      }
      &.fill::after {
        animation: fill 500ms 50ms var(--ease-out) forwards;
      }
    }
    @keyframes fill {
      to {
        scale: 1 1;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Stepper {
  readonly current = input.required<number>();
  protected readonly steps = ['Chọn ghế', 'Thanh toán', 'Nhận vé'];
}

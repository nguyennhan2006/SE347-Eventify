import { ChangeDetectionStrategy, Component, computed, model, signal } from '@angular/core';
import { LucideChevronLeft, LucideChevronRight } from '@lucide/angular';
import { vnDateKey } from '../core/format';

const DAY = 86_400_000;
const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const fullDate = new Intl.DateTimeFormat('vi-VN', {
  weekday: 'short',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
});
let seq = 0;

export interface CalendarDay {
  key: string; // YYYY-MM-DD
  num: number;
  inMonth: boolean;
}

/** Six Monday-first weeks covering the month (month is 0-based), as YYYY-MM-DD keys. */
export function monthGrid(year: number, month: number): CalendarDay[] {
  const first = Date.UTC(year, month, 1);
  const start = first - ((new Date(first).getUTCDay() + 6) % 7) * DAY;
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start + i * DAY);
    return {
      key: d.toISOString().slice(0, 10),
      num: d.getUTCDate(),
      inMonth: d.getUTCMonth() === month,
    };
  });
}

/** "Th 4, 24/12/2026" for a YYYY-MM-DD key. */
export const dayLabel = (key: string): string => fullDate.format(new Date(`${key}T00:00:00Z`));

/**
 * Date picker in the app's own look, replacing <input type="date">: the browser's
 * calendar popup is grey, cannot be styled and shows mm/dd/yyyy on English systems.
 * The calendar is a popover (top layer, closes on outside click and Esc) placed under
 * the button with CSS anchor positioning; without it the popover shows centred.
 * Past days are disabled: the site only lists upcoming events.
 */
@Component({
  selector: 'app-date-field',
  imports: [LucideChevronLeft, LucideChevronRight],
  template: `
    <button
      type="button"
      class="field trigger"
      [class.unset]="!value()"
      [attr.popovertarget]="id"
      [attr.aria-label]="'Ngày: ' + (value() ? label() : 'chưa chọn')"
      [style.anchor-name]="'--' + id"
    >
      {{ value() ? label() : placeholder }}
    </button>
    <div
      #pop
      popover
      class="cal"
      role="dialog"
      aria-label="Chọn ngày"
      [id]="id"
      [style.position-anchor]="'--' + id"
      (toggle)="opened($event)"
    >
      <div class="head">
        <button
          type="button"
          class="nav"
          aria-label="Tháng trước"
          [disabled]="!canPrev()"
          (click)="shift(-1)"
        >
          <svg lucideChevronLeft aria-hidden="true"></svg>
        </button>
        <strong aria-live="polite">Tháng {{ view().month + 1 }} · {{ view().year }}</strong>
        <button type="button" class="nav" aria-label="Tháng sau" (click)="shift(1)">
          <svg lucideChevronRight aria-hidden="true"></svg>
        </button>
      </div>
      <div class="grid">
        @for (w of weekdays; track w) {
          <span class="wd" aria-hidden="true">{{ w }}</span>
        }
        @for (d of days(); track d.key) {
          <button
            type="button"
            class="day"
            [class.out]="!d.inMonth"
            [class.today]="d.key === today"
            [class.on]="d.key === value()"
            [disabled]="d.key < today"
            [attr.aria-pressed]="d.key === value()"
            [attr.aria-label]="dayLabel(d.key)"
            (click)="pick(d.key, pop)"
          >
            {{ d.num }}
          </button>
        }
      </div>
      <div class="foot">
        <button type="button" (click)="pick('', pop)">Xoá</button>
        <button type="button" (click)="pick(today, pop)">Hôm nay</button>
      </div>
    </div>
  `,
  styles: `
    .trigger {
      /* A parent with a leading icon sets --field-pad (home hero search). */
      padding-left: var(--field-pad, 0.875rem);
      text-align: left;
      cursor: pointer;
      &.unset {
        color: var(--color-subtle);
      }
    }
    /* Same surface, border, radius, shadow and entrance as the city picker (styles.css). */
    .cal {
      width: 18.5rem;
      padding: 0.75rem;
      border: 1px solid var(--color-line-strong);
      border-radius: var(--radius-xl);
      background: var(--color-surface-2);
      color: var(--color-fg);
      box-shadow: 0 16px 40px -12px rgb(0 0 0 / 0.7);
      &:popover-open {
        animation: cal-in 220ms var(--ease-out);
      }
    }
    @supports (position-area: bottom) {
      .cal {
        inset: auto;
        margin: 0.375rem 0 0;
        position-area: bottom span-right;
        position-try-fallbacks: flip-block;
      }
    }
    @keyframes cal-in {
      from {
        opacity: 0;
        translate: 0 -6px;
      }
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 0.5rem;
      & strong {
        font-family: var(--font-display);
        font-size: 0.9375rem;
      }
    }
    .nav {
      display: grid;
      place-items: center;
      width: 2rem;
      height: 2rem;
      border: 0;
      border-radius: 0.6rem;
      background: none;
      color: var(--color-muted);
      cursor: pointer;
      &:hover:not(:disabled) {
        background: var(--color-surface-3);
        color: var(--color-fg);
      }
      &:disabled {
        opacity: 0.35;
        cursor: default;
      }
      & svg {
        width: 1rem;
        height: 1rem;
      }
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(7, 1fr);
      gap: 2px;
    }
    .wd {
      padding-block: 0.25rem 0.375rem;
      color: var(--color-subtle);
      font-size: 0.6875rem;
      font-weight: 600;
      text-align: center;
    }
    .day {
      aspect-ratio: 1;
      border: 0;
      border-radius: 0.6rem;
      background: none;
      color: var(--color-fg);
      font-size: 0.8125rem;
      font-variant-numeric: tabular-nums;
      cursor: pointer;
      transition:
        background-color 150ms,
        scale 300ms var(--ease-spring);
      &:hover:not(:disabled) {
        background: var(--color-surface-3);
      }
      &:active:not(:disabled) {
        scale: 0.9;
      }
      &.out {
        color: var(--color-subtle);
      }
      &:disabled {
        color: var(--color-line-strong);
        cursor: default;
      }
      &.today {
        box-shadow: inset 0 0 0 1px var(--color-primary-soft);
        color: var(--color-primary-soft);
        font-weight: 700;
      }
      &.on {
        background: var(--color-primary);
        box-shadow: var(--shadow-glow);
        color: white;
        font-weight: 700;
      }
    }
    .foot {
      display: flex;
      justify-content: space-between;
      margin-top: 0.5rem;
      padding-top: 0.5rem;
      border-top: 1px solid var(--color-line);
      & button {
        padding: 0.25rem 0.5rem;
        border: 0;
        border-radius: 0.5rem;
        background: none;
        color: var(--color-primary-soft);
        font-size: 0.8125rem;
        font-weight: 600;
        cursor: pointer;
        &:hover {
          background: var(--color-surface-3);
        }
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateField {
  /** YYYY-MM-DD, or '' for no date. */
  readonly value = model('');
  protected readonly placeholder = 'Chọn ngày';
  protected readonly id = `date-field-${++seq}`;
  protected readonly weekdays = WEEKDAYS;
  protected readonly today = vnDateKey(new Date());
  protected readonly dayLabel = dayLabel;

  protected readonly view = signal(monthOf(this.today));
  protected readonly days = computed(() => monthGrid(this.view().year, this.view().month));
  protected readonly label = computed(() => dayLabel(this.value()));
  protected readonly canPrev = computed(() => {
    const now = monthOf(this.today);
    const v = this.view();
    return v.year * 12 + v.month > now.year * 12 + now.month;
  });

  protected opened(e: Event): void {
    if ((e as ToggleEvent).newState === 'open') this.view.set(monthOf(this.value() || this.today));
  }

  protected shift(step: number): void {
    this.view.update(({ year, month }) => {
      const m = year * 12 + month + step;
      return { year: Math.floor(m / 12), month: m % 12 };
    });
  }

  protected pick(key: string, pop: HTMLElement): void {
    this.value.set(key);
    pop.hidePopover();
  }
}

function monthOf(key: string): { year: number; month: number } {
  return { year: Number(key.slice(0, 4)), month: Number(key.slice(5, 7)) - 1 };
}

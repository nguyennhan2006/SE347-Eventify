import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import type { LineupEntryDto, LineupRole } from '@eventify/contracts';
import { ArtistCard } from './artist-card';

export const ROLE: Record<LineupRole, string> = {
  HEADLINER: 'Headliner',
  SPECIAL_GUEST: 'Khách mời đặc biệt',
  FEATURED: 'Nghệ sĩ nổi bật',
  GUEST: 'Khách mời',
  OPENING: 'Mở màn',
};

const DAY = 86_400_000;

/**
 * An event's lineup. A secret artist arrives as `artist: null` (the server withholds the name)
 * and shows as a mystery card counting down to its reveal; at zero we ask the parent to reload.
 */
@Component({
  selector: 'app-lineup',
  imports: [ArtistCard],
  template: `
    <div class="artist-grid lineup">
      @for (l of lineup(); track l.artist?.id ?? 'secret' + $index) {
        @if (l.artist; as a) {
          <app-artist-card
            [artist]="a"
            [badge]="fresh(l) ? 'Vừa công bố · ' + ROLE[l.role] : ROLE[l.role]"
            [class.head]="l.role === 'HEADLINER'"
            [class.fresh]="fresh(l)"
          />
        } @else {
          <div class="mystery" [class.head]="l.role === 'HEADLINER'">
            <span class="q" aria-hidden="true">?</span>
            <span class="badge">{{ ROLE[l.role] }}</span>
            <h3>Nghệ sĩ bí ẩn</h3>
            @if (l.revealAt) {
              <p>Công bố sau</p>
              <div
                class="clock"
                role="timer"
                [attr.aria-label]="'Công bố sau ' + label(l.revealAt)"
              >
                @for (p of parts(l.revealAt); track p.unit) {
                  <span
                    ><b>{{ p.value }}</b
                    >{{ p.unit }}</span
                  >
                }
              </div>
            }
          </div>
        }
      }
    </div>
  `,
  styles: `
    .lineup {
      grid-auto-flow: dense;
    }
    .head {
      grid-column: span 2;
      grid-row: span 2;
    }
    app-artist-card.head ::ng-deep h3 {
      font-size: 1.75rem;
    }
    .fresh {
      animation: flip-in 900ms var(--ease-spring) both;
    }
    @keyframes flip-in {
      from {
        rotate: y 90deg;
        opacity: 0;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .fresh {
        animation: none;
      }
    }
    .mystery {
      position: relative;
      display: grid;
      align-content: end;
      gap: 0.3rem;
      aspect-ratio: 4 / 5;
      overflow: hidden;
      padding: 0.875rem;
      border: 1px dashed var(--color-line-strong);
      border-radius: var(--radius-2xl);
      background:
        radial-gradient(
          circle at 50% 35%,
          rgb(from var(--color-primary) r g b / 0.35),
          transparent 60%
        ),
        var(--color-surface);
    }
    .q {
      position: absolute;
      inset: 0 0 auto;
      padding-top: 5%;
      text-align: center;
      font-family: var(--font-display);
      font-size: clamp(3.25rem, 10vw, 6rem);
      font-weight: 800;
      line-height: 1;
      color: rgb(from var(--color-primary-soft) r g b / 0.5);
      animation: pulse 2.4s ease-in-out infinite;
    }
    @keyframes pulse {
      50% {
        opacity: 0.45;
        scale: 0.94;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .q {
        animation: none;
      }
    }
    .badge {
      justify-self: start;
      padding: 0.15rem 0.55rem;
      border-radius: 999px;
      background: rgb(from var(--color-primary) r g b / 0.25);
      color: var(--color-primary-soft);
      font-size: 0.7rem;
      font-weight: 700;
    }
    h3 {
      font-size: 1.125rem;
      font-weight: 800;
    }
    p {
      font-size: 0.8rem;
      color: var(--color-muted);
    }
    .clock {
      display: flex;
      gap: 0.3rem;
      & span {
        display: grid;
        min-width: 2.1rem;
        padding: 0.25rem 0.2rem;
        border-radius: 0.5rem;
        background: var(--color-surface-3);
        text-align: center;
        font-size: 0.6rem;
        color: var(--color-subtle);
      }
      & b {
        font-size: 0.95rem;
        font-variant-numeric: tabular-nums;
        color: var(--color-fg);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Lineup {
  readonly lineup = input.required<LineupEntryDto[]>();
  /** A reveal time has passed: the parent should fetch the event again. */
  readonly revealDue = output<void>();

  private readonly now = signal(Date.now());
  private lastAsk = 0;

  constructor() {
    const id = setInterval(() => {
      const now = Date.now();
      this.now.set(now);
      const due = this.lineup().some(
        (l) => !l.artist && l.revealAt && Date.parse(l.revealAt) <= now,
      );
      // Retry every few seconds in case the server's clock is a little behind ours.
      if (due && now - this.lastAsk > 5000) {
        this.lastAsk = now;
        this.revealDue.emit();
      }
    }, 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected fresh(l: LineupEntryDto): boolean {
    const t = l.revealAt ? Date.parse(l.revealAt) : 0;
    return t > 0 && t <= this.now() && this.now() - t < DAY;
  }

  protected parts(revealAt: string) {
    const s = Math.max(0, Math.ceil((Date.parse(revealAt) - this.now()) / 1000));
    const pad = (n: number) => String(n).padStart(2, '0');
    return [
      { value: Math.floor(s / 86_400), unit: 'ngày' },
      { value: pad(Math.floor(s / 3600) % 24), unit: 'giờ' },
      { value: pad(Math.floor(s / 60) % 60), unit: 'phút' },
      { value: pad(s % 60), unit: 'giây' },
    ];
  }

  protected label(revealAt: string): string {
    return this.parts(revealAt)
      .map((p) => `${p.value} ${p.unit}`)
      .join(' ');
  }

  protected readonly ROLE = ROLE;
}

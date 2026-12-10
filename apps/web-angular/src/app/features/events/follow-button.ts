import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { LucideHeart } from '@lucide/angular';
import { Timeline } from '../../core/timeline';

/** Heart toggle: following an event (or an artist) puts its sessions on the user's timeline. */
@Component({
  selector: 'app-follow-button',
  imports: [LucideHeart],
  template: `
    <button
      #btn
      type="button"
      class="follow"
      [class.on]="on()"
      [class.compact]="compact()"
      [attr.aria-pressed]="on()"
      [attr.aria-label]="compact() ? (on() ? 'Bỏ theo dõi' : 'Theo dõi') : null"
      [title]="
        on()
          ? 'Bỏ theo dõi'
          : artistId()
            ? 'Theo dõi để thấy mọi show sắp tới của nghệ sĩ trong Lịch'
            : 'Theo dõi để thấy mọi mốc giờ trong Lịch'
      "
      (click)="toggle()"
    >
      <svg lucideHeart aria-hidden="true"></svg>
      @if (!compact()) {
        <span>{{ on() ? 'Đang theo dõi' : 'Theo dõi' }}</span>
      }
    </button>
  `,
  styles: `
    .follow {
      position: relative;
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      height: 2.5rem;
      padding: 0 1rem;
      border: 1px solid rgb(255 255 255 / 0.18);
      border-radius: 999px;
      background: rgb(11 10 20 / 0.45);
      backdrop-filter: blur(10px);
      color: var(--color-fg);
      font-size: 0.875rem;
      font-weight: 600;
      transition:
        background-color 200ms,
        border-color 200ms,
        scale 300ms var(--ease-spring);
      &:hover {
        border-color: rgb(251 113 133 / 0.6);
      }
      &:active {
        scale: 0.94;
      }
      & svg {
        width: 1.125rem;
        height: 1.125rem;
        transition:
          fill 200ms,
          color 200ms;
      }
      &.on {
        border-color: rgb(244 63 94 / 0.5);
        background: rgb(244 63 94 / 0.16);
        & svg {
          color: #fb7185;
          fill: currentColor;
        }
      }
      &.compact {
        width: 2.25rem;
        height: 2.25rem;
        justify-content: center;
        padding: 0;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FollowButton {
  readonly eventId = input<string>();
  readonly artistId = input<string>();
  readonly compact = input(false);

  private readonly timeline = inject(Timeline);
  private readonly btn = viewChild.required<ElementRef<HTMLButtonElement>>('btn');
  protected readonly on = computed(() =>
    this.artistId()
      ? this.timeline.followingArtists().has(this.artistId()!)
      : this.timeline.following().has(this.eventId()!),
  );

  protected toggle(): void {
    if (!this.on() && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const btn = this.btn().nativeElement;
      btn.querySelector('svg')?.animate([{ scale: 1 }, { scale: 1.45 }, { scale: 1 }], {
        duration: 450,
        easing: 'cubic-bezier(0.3, 1.6, 0.5, 1)',
      });
      btn.animate(
        [
          { boxShadow: '0 0 0 0 rgb(244 63 94 / 0.55)' },
          { boxShadow: '0 0 0 14px rgb(244 63 94 / 0)' },
        ],
        { duration: 600, easing: 'ease-out' },
      );
    }
    const artistId = this.artistId();
    void (artistId
      ? this.timeline.toggleArtist(artistId)
      : this.timeline.toggleFollow(this.eventId()!));
  }
}

import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { EventSummaryDto } from '@eventify/contracts';
import { LucideFlame, LucideMapPin } from '@lucide/angular';
import { accentGradient, dateBadge, formatTime, formatVnd } from '../../core/format';
import { Tilt } from '../../shared/tilt';
import { isSellingFast } from './event-utils';

@Component({
  selector: 'app-event-card',
  imports: [RouterLink, LucideFlame, LucideMapPin],
  templateUrl: './event-card.html',
  styleUrl: './event-card.css',
  hostDirectives: [Tilt],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventCard {
  readonly event = input.required<EventSummaryDto>();
  /** First cards on screen load their image right away (better LCP). */
  readonly eager = input(false);

  protected readonly badge = computed(() => {
    const at = this.event().nextSessionAt;
    return at ? dateBadge(at) : null;
  });
  protected readonly soldOut = computed(() => {
    const e = this.event();
    return e.capacity > 0 && e.seatsLeft === 0;
  });
  protected readonly sellingFast = computed(() => isSellingFast(this.event()));
  protected readonly place = computed(() =>
    [this.event().venueName, this.event().city].filter(Boolean).join(' · '),
  );
  protected readonly cover = computed(() => accentGradient(this.event().accentHue));

  /**
   * Names only the clicked card's cover, right before the router starts its view
   * transition, so that cover morphs into the detail page hero (same name there).
   */
  protected morph(e: MouseEvent, cover: HTMLElement): void {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    // A name must be unique on the page: take it off the detail hero (related events).
    for (const el of document.querySelectorAll<HTMLElement>('.vt-cover')) {
      el.style.viewTransitionName = 'none';
    }
    cover.style.viewTransitionName = 'event-cover';
  }

  protected readonly formatVnd = formatVnd;
  protected readonly formatTime = formatTime;
}

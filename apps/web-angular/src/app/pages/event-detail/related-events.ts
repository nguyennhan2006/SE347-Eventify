import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { EventSummaryDto, Paginated } from '@eventify/contracts';
import { API } from '../../core/api';
import { EventCard } from '../../features/events/event-card';

/** Same-category events. Loaded through @defer, so neither code nor data load before it is in view. */
@Component({
  selector: 'app-related-events',
  imports: [EventCard],
  template: `
    @if (events().length) {
      <h2 class="title">Cùng thể loại</h2>
      <div class="event-grid">
        @for (e of events(); track e.id) {
          <app-event-card [event]="e" />
        }
      </div>
    }
  `,
  styles: `
    .title {
      margin-bottom: 1.25rem;
      font-size: 1.5rem;
      font-weight: 800;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RelatedEvents {
  readonly category = input.required<string>();
  readonly exclude = input.required<string>();

  private readonly res = httpResource<Paginated<EventSummaryDto>>(() => ({
    url: `${API}/events`,
    params: { category: this.category(), pageSize: 5, sort: 'popular' },
  }));
  protected readonly events = computed(() =>
    this.res.hasValue()
      ? this.res
          .value()
          .data.filter((e) => e.id !== this.exclude())
          .slice(0, 4)
      : [],
  );
}

import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { EventSummaryDto } from '@eventify/contracts';
import { accentGradient } from '../../core/format';

/** Cover image over the event's accent gradient (the gradient shows while it loads). */
@Component({
  selector: 'app-event-cover',
  template: `
    @if (event().coverImageUrl; as src) {
      <img [src]="src" alt="" [attr.loading]="eager() ? 'eager' : 'lazy'" decoding="async" />
    }
  `,
  styles: `
    :host {
      display: block;
      position: relative;
      overflow: hidden;
    }
    img {
      position: absolute;
      inset: 0;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
  `,
  host: { '[style.background]': 'gradient()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventCover {
  readonly event = input.required<Pick<EventSummaryDto, 'coverImageUrl' | 'accentHue'>>();
  readonly eager = input(false);
  protected gradient = () => accentGradient(this.event().accentHue);
}

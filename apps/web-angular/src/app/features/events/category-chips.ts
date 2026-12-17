import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import type { CategoryDto } from '@eventify/contracts';
import { LucideDynamicIcon, LucideSparkles } from '@lucide/angular';
import { categoryIcon } from './event-utils';

/**
 * Single-choice chips; value '' means "all".
 * The highlight pill carries `view-transition-name: category-pill`. Picking a chip
 * changes the URL, the router wraps that in a View Transition, and the browser
 * slides the pill from the old chip to the new one (see styles.css). No JS animation.
 */
@Component({
  selector: 'app-category-chips',
  imports: [LucideDynamicIcon, LucideSparkles],
  template: `
    <div class="chips" role="radiogroup" aria-label="Danh mục">
      <button
        type="button"
        role="radio"
        class="chip"
        [attr.aria-checked]="value() === ''"
        (click)="pick.emit('')"
      >
        @if (value() === '') {
          <span class="pill"></span>
        }
        <svg lucideSparkles aria-hidden="true"></svg> Tất cả
      </button>
      @for (c of categories(); track c.id) {
        <button
          type="button"
          role="radio"
          class="chip"
          [attr.aria-checked]="value() === c.slug"
          (click)="pick.emit(c.slug)"
        >
          @if (value() === c.slug) {
            <span class="pill"></span>
          }
          <svg [lucideIcon]="icon(c.slug)" aria-hidden="true"></svg> {{ c.name }}
          @if (showCounts()) {
            <span class="count">{{ c.eventCount }}</span>
          }
        </button>
      }
    </div>
  `,
  styles: `
    .chips {
      display: flex;
      gap: 0.5rem;
      overflow-x: auto;
      padding-bottom: 0.25rem;
      scrollbar-width: thin;
    }
    .chip {
      position: relative;
      isolation: isolate;
      display: inline-flex;
      flex-shrink: 0;
      align-items: center;
      gap: 0.5rem;
      padding: 0.5rem 1rem;
      border: 1px solid var(--color-line);
      border-radius: 999px;
      background: var(--color-surface);
      color: var(--color-muted);
      font-size: 0.875rem;
      font-weight: 500;
      cursor: pointer;
      transition:
        color 150ms,
        border-color 150ms,
        scale 150ms var(--ease-out);

      &:hover {
        border-color: var(--color-line-strong);
        color: var(--color-fg);
      }
      &:active {
        scale: 0.96;
      }
      &[aria-checked='true'] {
        border-color: transparent;
        background: transparent;
        color: var(--color-fg);
      }
      & svg {
        width: 1rem;
        height: 1rem;
      }
    }
    .pill {
      position: absolute;
      inset: -1px;
      z-index: -1;
      border: 1px solid var(--color-primary);
      border-radius: inherit;
      background: rgb(from var(--color-primary) r g b / 0.2);
      view-transition-name: category-pill;
    }
    .count {
      font-size: 0.75rem;
      color: var(--color-subtle);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CategoryChips {
  readonly categories = input.required<CategoryDto[]>();
  readonly value = input('');
  readonly showCounts = input(false);
  readonly pick = output<string>();

  protected readonly icon = categoryIcon;
}

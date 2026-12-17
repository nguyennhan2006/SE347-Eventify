import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import type { EventSummaryDto, Paginated } from '@eventify/contracts';
import { LucideHistory, LucideSearch } from '@lucide/angular';
import { API } from '../../core/api';
import { accentGradient, formatDateShort } from '../../core/format';

const RECENT_KEY = 'eventify.recent-searches';
const RECENT_MAX = 5;

type Option =
  | { kind: 'recent' | 'search'; text: string }
  | { kind: 'event'; text: string; event: EventSummaryDto };

/**
 * Search field with its own suggestion panel, styled like the city picker. Replaces the
 * browser's autofill list (autocomplete="off"), which is a white box nobody can style.
 * Empty field: recent searches. Typing: "search for …" plus up to 5 matching events.
 * ARIA combobox: focus stays in the input, arrows move aria-activedescendant.
 */
@Component({
  selector: 'app-search-box',
  imports: [LucideSearch, LucideHistory],
  template: `
    <form role="search" class="search" (submit)="submit($event)">
      <label for="explore-q" class="sr-only">Tìm theo tên sự kiện, nghệ sĩ, địa điểm</label>
      <svg lucideSearch class="lead" aria-hidden="true"></svg>
      <input
        #box
        id="explore-q"
        name="q"
        type="search"
        class="field"
        autocomplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-controls="explore-q-list"
        [attr.aria-expanded]="open()"
        [attr.aria-activedescendant]="active() >= 0 ? 'explore-q-' + active() : null"
        placeholder="Tìm sự kiện, nghệ sĩ... (Enter)"
        [value]="term()"
        (input)="type(box.value)"
        (focus)="focused.set(true); closed.set(false)"
        (blur)="focused.set(false)"
        (keydown)="key($event)"
      />
      @if (open()) {
        <!-- mousedown is cancelled so a click never blurs the input before it lands. -->
        <div class="panel" (mousedown)="$event.preventDefault()">
          @if (!term().trim()) {
            <div class="head">
              <span>Tìm gần đây</span>
              <button type="button" (click)="clearRecent()">Xoá</button>
            </div>
          }
          <ul id="explore-q-list" role="listbox" aria-label="Gợi ý tìm kiếm">
            @for (o of options(); track o.kind + o.text; let i = $index) {
              <li
                [id]="'explore-q-' + i"
                role="option"
                class="opt"
                [class.active]="i === active()"
                [attr.aria-selected]="i === active()"
                (click)="choose(o)"
                (mousemove)="active.set(i)"
              >
                @if (o.kind === 'event') {
                    <span
                      class="thumb"
                      [style.background-image]="
                        o.event.coverImageUrl
                          ? 'url(' + o.event.coverImageUrl + ')'
                          : accentGradient(o.event.accentHue)
                      "
                    ></span>
                    <span class="text">
                      <strong>{{ o.text }}</strong>
                      <small>
                        {{ o.event.category.name }}
                        @if (o.event.nextSessionAt) {
                          · {{ formatDateShort(o.event.nextSessionAt) }}
                        }
                        @if (o.event.city) {
                          · {{ o.event.city }}
                        }
                      </small>
                    </span>
                } @else if (o.kind === 'recent') {
                    <svg lucideHistory class="icon" aria-hidden="true"></svg>
                    <span class="text">{{ o.text }}</span>
                } @else {
                    <svg lucideSearch class="icon" aria-hidden="true"></svg>
                    <span class="text">Tìm “{{ o.text }}”</span>
                }
              </li>
            }
          </ul>
        </div>
      }
    </form>
  `,
  styles: `
    .search {
      position: relative;
    }
    .lead {
      position: absolute;
      top: 1.375rem;
      left: 0.875rem;
      width: 1rem;
      height: 1rem;
      translate: 0 -50%;
      color: var(--color-subtle);
      pointer-events: none;
    }
    .field {
      padding-left: 2.5rem;
    }
    /* Same surface, border, radius, shadow and entrance as the city picker (styles.css). */
    .panel {
      position: absolute;
      z-index: 20;
      top: 100%;
      inset-inline: 0;
      margin-top: 0.375rem;
      padding: 0.375rem;
      border: 1px solid var(--color-line-strong);
      border-radius: var(--radius-xl);
      background: var(--color-surface-2);
      box-shadow: 0 16px 40px -12px rgb(0 0 0 / 0.7);
      animation: panel-in 220ms var(--ease-out);
    }
    @keyframes panel-in {
      from {
        opacity: 0;
        translate: 0 -6px;
      }
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0.25rem 0.75rem 0.375rem;
      color: var(--color-subtle);
      font-size: 0.75rem;
      font-weight: 600;
      & button {
        border: 0;
        background: none;
        color: var(--color-primary-soft);
        font-size: 0.75rem;
        cursor: pointer;
        &:hover {
          text-decoration: underline;
        }
      }
    }
    ul {
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .opt {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      padding: 0.5rem 0.75rem;
      border-radius: 0.6rem;
      color: var(--color-muted);
      font-size: 0.875rem;
      cursor: pointer;
      &.active {
        background: var(--color-surface-3);
        color: var(--color-fg);
      }
    }
    .icon {
      width: 1rem;
      height: 1rem;
      flex-shrink: 0;
      color: var(--color-subtle);
    }
    .thumb {
      width: 2.25rem;
      height: 2.25rem;
      flex-shrink: 0;
      border-radius: 0.5rem;
      background-position: center;
      background-size: cover;
    }
    .text {
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      & strong {
        display: block;
        overflow: hidden;
        text-overflow: ellipsis;
        color: var(--color-fg);
        font-weight: 600;
      }
      & small {
        color: var(--color-subtle);
        font-size: 0.75rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchBox {
  /** The search currently applied (the page's ?q=). */
  readonly value = input('');
  // Not `search`: the native `search` event of <input type="search"> bubbles to the host and
  // would reach a `(search)` binding too, as an Event instead of the string.
  readonly query = output<string>();

  private readonly router = inject(Router);
  protected readonly term = linkedSignal(() => this.value());
  protected readonly focused = signal(false);
  protected readonly closed = signal(false);
  protected readonly active = signal(-1);
  private readonly recent = signal<string[]>(readRecent());

  // ponytail: one request per keystroke (httpResource cancels the stale one); debounce if the API ever feels it.
  private readonly matches = httpResource<Paginated<EventSummaryDto>>(() => {
    const q = this.term().trim();
    return q.length >= 2 ? { url: `${API}/events`, params: { q, pageSize: 5 } } : undefined;
  });

  protected readonly options = computed<Option[]>(() => {
    const q = this.term().trim();
    if (!q) return this.recent().map((text) => ({ kind: 'recent' as const, text }));
    const events = this.matches.hasValue() ? this.matches.value().data : [];
    return [
      { kind: 'search', text: q },
      ...events.map((event) => ({ kind: 'event' as const, text: event.title, event })),
    ];
  });
  protected readonly open = computed(
    () => this.focused() && !this.closed() && this.options().length > 0,
  );

  protected readonly accentGradient = accentGradient;
  protected readonly formatDateShort = formatDateShort;

  protected type(text: string): void {
    this.term.set(text);
    this.active.set(-1);
    this.closed.set(false);
  }

  protected key(e: KeyboardEvent): void {
    const n = this.options().length;
    if (e.key === 'Escape' && this.open()) {
      e.preventDefault();
      this.closed.set(true);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && n) {
      e.preventDefault();
      this.closed.set(false);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      // -1 is the input itself; wrap around through it.
      this.active.update((i) => ((i + 1 + step + n + 1) % (n + 1)) - 1);
    } else if (e.key === 'Enter' && this.open() && this.active() >= 0) {
      e.preventDefault();
      this.choose(this.options()[this.active()]!);
    }
  }

  protected submit(e: SubmitEvent): void {
    e.preventDefault();
    this.run(this.term().trim());
  }

  protected choose(o: Option): void {
    if (o.kind === 'event') {
      this.closed.set(true);
      void this.router.navigate(['/events', o.event.slug]);
    } else {
      this.run(o.text);
    }
  }

  protected clearRecent(): void {
    this.recent.set([]);
    localStorage.removeItem(RECENT_KEY);
  }

  private run(q: string): void {
    this.term.set(q);
    this.active.set(-1);
    this.closed.set(true);
    if (q) {
      const next = [q, ...this.recent().filter((r) => r !== q)].slice(0, RECENT_MAX);
      this.recent.set(next);
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    }
    this.query.emit(q);
  }
}

function readRecent(): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((r): r is string => typeof r === 'string') : [];
  } catch {
    return [];
  }
}

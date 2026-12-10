import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import { Router } from '@angular/router';
import type { CategoryDto, DataEnvelope, EventSummaryDto, Paginated } from '@eventify/contracts';
import {
  LucideChevronLeft,
  LucideChevronRight,
  LucideSearch,
  LucideSearchX,
  LucideX,
} from '@lucide/angular';
import { API, cleanParams, errorMessage } from '../../core/api';
import { DATE_PRESETS, matchPreset, presetRange, type DatePreset } from '../../core/date-presets';
import { CategoryChips } from '../../features/events/category-chips';
import { EventCard } from '../../features/events/event-card';
import { isSort, PAGE_SIZE, pageItems, SORTS } from './explore-utils';

type Patch = Record<string, string | null>;

@Component({
  selector: 'app-explore-page',
  imports: [
    CategoryChips,
    EventCard,
    LucideChevronLeft,
    LucideChevronRight,
    LucideSearch,
    LucideSearchX,
    LucideX,
  ],
  templateUrl: './explore-page.html',
  styleUrl: './explore-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExplorePage {
  private readonly router = inject(Router);

  // Query params, bound by withComponentInputBinding(). A missing param is undefined.
  readonly q = input<string>();
  readonly category = input<string>();
  readonly city = input<string>();
  readonly from = input<string>();
  readonly to = input<string>();
  readonly sort = input<string>();
  readonly page = input<string>();

  protected readonly now = new Date();
  protected readonly sorts = SORTS;
  protected readonly datePresets = DATE_PRESETS;
  protected readonly skeletons = Array.from({ length: 8 }, (_, i) => i);

  protected readonly sortValue = computed(() => {
    const s = this.sort();
    return isSort(s) ? s : 'date';
  });
  protected readonly pageNum = computed(() => Math.max(1, Number(this.page()) || 1));
  protected readonly preset = computed(() =>
    matchPreset(this.from() ?? null, this.to() ?? null, this.now),
  );

  // httpResource re-fetches by itself whenever a signal it reads changes
  // (and cancels the request in flight): no useEffect, no query keys.
  protected readonly categories = httpResource<DataEnvelope<CategoryDto[]>>(
    () => `${API}/categories`,
  );
  protected readonly cities = httpResource<DataEnvelope<string[]>>(() => `${API}/cities`);
  protected readonly events = httpResource<Paginated<EventSummaryDto>>(() => ({
    url: `${API}/events`,
    params: cleanParams({
      q: this.q(),
      category: this.category(),
      city: this.city(),
      from: this.from(),
      to: this.to(),
      sort: this.sortValue(),
      page: this.pageNum(),
      pageSize: PAGE_SIZE,
    }),
  }));

  /** Last loaded page, kept on screen (dimmed) while the next one loads. */
  protected readonly shown = linkedSignal<
    Paginated<EventSummaryDto> | undefined,
    Paginated<EventSummaryDto> | undefined
  >({
    source: () => (this.events.hasValue() ? this.events.value() : undefined),
    computation: (next, previous) => next ?? previous?.value,
  });

  protected readonly pages = computed(() => {
    const meta = this.shown()?.meta;
    return meta && meta.totalPages > 1 ? pageItems(this.pageNum(), meta.totalPages) : [];
  });

  protected readonly activeFilters = computed(() => {
    const out: { key: string; label: string }[] = [];
    const q = this.q();
    const category = this.category();
    const city = this.city();
    if (q) out.push({ key: 'q', label: `"${q}"` });
    if (category) {
      const name = this.categories.hasValue()
        ? this.categories.value().data.find((c) => c.slug === category)?.name
        : undefined;
      out.push({ key: 'category', label: name ?? category });
    }
    if (city) out.push({ key: 'city', label: city });
    if (this.from() || this.to()) {
      const label = DATE_PRESETS.find((d) => d.value === this.preset())?.label;
      out.push({ key: 'date', label: label ?? `${this.from() ?? ''} - ${this.to() ?? ''}` });
    }
    return out;
  });

  protected readonly errorMessage = errorMessage;

  /** Patch URL params; any filter change goes back to page 1. */
  protected update(patch: Patch, keepPage = false): void {
    void this.router.navigate([], {
      queryParams: keepPage ? patch : { ...patch, page: null },
      queryParamsHandling: 'merge',
      replaceUrl: !keepPage,
    });
  }

  protected onSearch(event: SubmitEvent): void {
    event.preventDefault();
    const form = event.target as HTMLFormElement;
    const value = String(new FormData(form).get('q') ?? '').trim();
    this.update({ q: value || null });
  }

  protected onDate(value: string): void {
    this.update(value ? presetRange(value as DatePreset, this.now) : { from: null, to: null });
  }

  protected removeFilter(key: string): void {
    this.update(key === 'date' ? { from: null, to: null } : { [key]: null });
  }

  protected clearAll(): void {
    const sort = this.sortValue();
    void this.router.navigate([], {
      queryParams: sort === 'date' ? {} : { sort },
      replaceUrl: true,
    });
  }

  protected goToPage(p: number): void {
    this.update({ page: p > 1 ? String(p) : null }, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected selectValue(event: Event): string {
    return (event.target as HTMLSelectElement).value;
  }
}

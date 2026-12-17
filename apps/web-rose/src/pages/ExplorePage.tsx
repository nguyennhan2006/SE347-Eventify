import type { EventSort, ListEventsQuery } from '@eventify/contracts';
import { ChevronLeft, ChevronRight, Search, SearchX, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router';
import { useCategories, useCities, useEvents } from '@/api/catalog';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/form';
import { inputClass } from '@/components/ui/form-utils';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { CategoryChips } from '@/features/events/CategoryChips';
import { EventGrid } from '@/features/events/EventCard';
import { cn } from '@/lib/cn';
import { DATE_PRESETS, matchPreset, presetRange, type DatePreset } from '@/lib/date-presets';
import { errorMessage } from '@/lib/errors';

const PAGE_SIZE = 12;
const SORTS: { value: EventSort; label: string }[] = [
  { value: 'date', label: 'Sắp diễn ra' },
  { value: 'popular', label: 'Bán chạy' },
  { value: 'price-asc', label: 'Giá thấp đến cao' },
  { value: 'price-desc', label: 'Giá cao đến thấp' },
];
const isSort = (v: string | null): v is EventSort => SORTS.some((s) => s.value === v);

/** Page numbers with ellipses: 1 … 4 5 6 … 12. */
function pageItems(page: number, total: number): (number | '…')[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const items: (number | '…')[] = [1];
  const start = Math.max(2, page - 1);
  const end = Math.min(total - 1, page + 1);
  if (start > 2) items.push('…');
  for (let p = start; p <= end; p++) items.push(p);
  if (end < total - 1) items.push('…');
  items.push(total);
  return items;
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams();
  const [now] = useState(() => new Date());
  const categories = useCategories();
  const cities = useCities();

  const q = params.get('q') ?? '';
  const category = params.get('category') ?? '';
  const city = params.get('city') ?? '';
  const from = params.get('from');
  const to = params.get('to');
  const sortParam = params.get('sort');
  const sort: EventSort = isSort(sortParam) ? sortParam : 'date';
  const page = Math.max(1, Number(params.get('page')) || 1);

  const query: ListEventsQuery = {
    q: q || undefined,
    category: category || undefined,
    city: city || undefined,
    from: from ?? undefined,
    to: to ?? undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  };
  const events = useEvents(query);
  const meta = events.data?.meta;
  const preset = matchPreset(from, to, now);

  /** Patch URL params; any filter change goes back to page 1. */
  function update(patch: Record<string, string | null>, keepPage = false) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [key, value] of Object.entries(patch)) {
          if (value) next.set(key, value);
          else next.delete(key);
        }
        if (!keepPage) next.delete('page');
        return next;
      },
      { replace: !keepPage },
    );
  }

  function onSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = String(new FormData(e.currentTarget).get('q') ?? '').trim();
    update({ q: value || null });
  }

  function goToPage(p: number) {
    update({ page: p > 1 ? String(p) : null }, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const activeFilters = [
    q && { key: 'q', label: `"${q}"` },
    category && {
      key: 'category',
      label: categories.data?.find((c) => c.slug === category)?.name ?? category,
    },
    city && { key: 'city', label: city },
    (from || to) && {
      key: 'date',
      label: DATE_PRESETS.find((d) => d.value === preset)?.label ?? `${from ?? ''} - ${to ?? ''}`,
    },
  ].filter((f): f is { key: string; label: string } => Boolean(f));

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 pb-16 sm:px-6">
      <title>Khám phá sự kiện · Eventify</title>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold sm:text-4xl">Khám phá sự kiện</h1>
          <p className="mt-2 text-muted" aria-live="polite">
            {meta ? `${meta.total} sự kiện phù hợp` : 'Đang tìm sự kiện...'}
          </p>
        </div>
      </div>

      <div className="surface-card mt-6 grid gap-3 p-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
        <form role="search" onSubmit={onSearch} className="relative">
          <label htmlFor="explore-q" className="sr-only">
            Tìm theo tên sự kiện, nghệ sĩ, địa điểm
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle"
            aria-hidden
          />
          <input
            key={q}
            id="explore-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Tìm sự kiện, nghệ sĩ... (Enter)"
            className={cn(inputClass, 'pl-10')}
          />
        </form>
        <Select
          aria-label="Thành phố"
          value={city}
          onChange={(e) => update({ city: e.target.value || null })}
        >
          <option value="">Mọi thành phố</option>
          {cities.data?.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>
        <Select
          aria-label="Thời gian"
          value={preset}
          onChange={(e) => {
            const v = e.target.value as DatePreset | '';
            update(v ? presetRange(v, now) : { from: null, to: null });
          }}
        >
          <option value="">Mọi thời gian</option>
          {DATE_PRESETS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
          {preset === 'custom' && (
            <option value="custom" disabled>
              {from === to ? `Ngày ${from}` : `${from ?? '...'} đến ${to ?? '...'}`}
            </option>
          )}
        </Select>
        <Select
          aria-label="Sắp xếp"
          value={sort}
          onChange={(e) => update({ sort: e.target.value === 'date' ? null : e.target.value })}
        >
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </div>

      <div className="mt-4">
        {categories.data ? (
          <CategoryChips
            categories={categories.data}
            value={category}
            onChange={(slug) => update({ category: slug || null })}
            showCounts
          />
        ) : (
          <Skeleton className="h-10 w-full max-w-2xl rounded-full" />
        )}
      </div>

      {activeFilters.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
          <span className="text-subtle">Đang lọc:</span>
          {activeFilters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() =>
                update(f.key === 'date' ? { from: null, to: null } : { [f.key]: null })
              }
              className="flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-primary-soft hover:bg-primary/25"
              aria-label={`Bỏ lọc ${f.label}`}
            >
              {f.label} <X className="size-3.5" aria-hidden />
            </button>
          ))}
          <button
            type="button"
            className="ml-1 text-muted underline-offset-4 hover:text-fg hover:underline"
            onClick={() => setParams(sort === 'date' ? {} : { sort }, { replace: true })}
          >
            Xóa tất cả
          </button>
        </div>
      )}

      <div
        className={cn('mt-8 transition-opacity', events.isPlaceholderData && 'opacity-60')}
        aria-busy={events.isFetching}
      >
        {events.isError ? (
          <EmptyState
            icon={SearchX}
            title="Không tải được sự kiện"
            description={errorMessage(events.error)}
          />
        ) : !events.isPending && events.data.data.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title="Không có sự kiện phù hợp"
            description="Thử bỏ bớt bộ lọc hoặc tìm với từ khóa khác. Tìm kiếm không cần gõ dấu."
            action={
              <Button variant="outline" onClick={() => setParams({}, { replace: true })}>
                Xóa bộ lọc
              </Button>
            }
          />
        ) : (
          <EventGrid events={events.data?.data} loading={events.isPending} skeletons={8} />
        )}
      </div>

      {meta && meta.totalPages > 1 && (
        <nav aria-label="Phân trang" className="mt-10 flex items-center justify-center gap-1.5">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Trang trước"
            disabled={page <= 1}
            onClick={() => goToPage(page - 1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          {pageItems(page, meta.totalPages).map((p, i) =>
            p === '…' ? (
              <span key={`gap-${i}`} className="px-2 text-subtle">
                …
              </span>
            ) : (
              <Button
                key={p}
                variant={p === page ? 'primary' : 'ghost'}
                size="icon"
                aria-current={p === page ? 'page' : undefined}
                onClick={() => goToPage(p)}
              >
                {p}
              </Button>
            ),
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Trang sau"
            disabled={page >= meta.totalPages}
            onClick={() => goToPage(page + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </nav>
      )}
    </div>
  );
}

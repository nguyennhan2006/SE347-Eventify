import type { CategoryDto } from '@eventify/contracts';
import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/cn';
import { categoryIcon } from './event-utils';

/** Single-choice chips; `value` '' means "all". */
export function CategoryChips({
  categories,
  value,
  onChange,
  showCounts = false,
}: {
  categories: CategoryDto[];
  value: string;
  onChange: (slug: string) => void;
  showCounts?: boolean;
}) {
  const chip = (active: boolean) =>
    cn(
      'inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors [&_svg]:size-4',
      active
        ? 'border-primary bg-primary/20 text-fg'
        : 'border-line bg-surface text-muted hover:border-line-strong hover:text-fg',
    );

  return (
    <div role="radiogroup" aria-label="Danh mục" className="flex gap-2 overflow-x-auto pb-1">
      <button
        type="button"
        role="radio"
        aria-checked={value === ''}
        className={chip(value === '')}
        onClick={() => onChange('')}
      >
        <Sparkles aria-hidden /> Tất cả
      </button>
      {categories.map((c) => {
        const Icon = categoryIcon(c.slug);
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.slug}
            className={chip(value === c.slug)}
            onClick={() => onChange(c.slug)}
          >
            <Icon aria-hidden /> {c.name}
            {showCounts && <span className="text-xs text-subtle">{c.eventCount}</span>}
          </button>
        );
      })}
    </div>
  );
}

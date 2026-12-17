import type { CategoryDto } from '@eventify/contracts';
import { Sparkles } from 'lucide-react';
import { m } from 'motion/react';
import { useId, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { TRANSITION } from '@/lib/motion';
import { categoryIcon } from './event-utils';

function Chip({
  active,
  pillId,
  onClick,
  children,
}: {
  active: boolean;
  pillId: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={cn(
        'relative isolate inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-[color,border-color,scale] duration-150 active:scale-[0.96] [&_svg]:size-4',
        active
          ? 'border-transparent text-fg'
          : 'border-line bg-surface text-muted hover:border-line-strong hover:text-fg',
      )}
    >
      {/* One highlight shared by all chips: it slides to the chip just picked. */}
      {active && (
        <m.span
          layoutId={pillId}
          transition={TRANSITION.layout}
          className="absolute -inset-px -z-10 rounded-full border border-primary bg-primary/20"
          aria-hidden
        />
      )}
      {children}
    </button>
  );
}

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
  const pillId = useId();

  return (
    <m.div
      layoutScroll
      role="radiogroup"
      aria-label="Danh mục"
      className="flex gap-2 overflow-x-auto pb-1"
    >
      <Chip active={value === ''} pillId={pillId} onClick={() => onChange('')}>
        <Sparkles aria-hidden /> Tất cả
      </Chip>
      {categories.map((c) => {
        const Icon = categoryIcon(c.slug);
        return (
          <Chip
            key={c.id}
            active={value === c.slug}
            pillId={pillId}
            onClick={() => onChange(c.slug)}
          >
            <Icon aria-hidden /> {c.name}
            {showCounts && <span className="text-xs text-subtle">{c.eventCount}</span>}
          </Chip>
        );
      })}
    </m.div>
  );
}

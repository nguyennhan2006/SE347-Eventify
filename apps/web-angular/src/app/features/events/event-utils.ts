import type { EventSummaryDto } from '@eventify/contracts';
import {
  LucideDrama,
  LucideGraduationCap,
  LucideLaugh,
  LucideMusic,
  LucidePalette,
  LucidePartyPopper,
  LucideSparkles,
  LucideTrophy,
  type LucideIcon,
} from '@lucide/angular';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'am-nhac': LucideMusic,
  'le-hoi': LucidePartyPopper,
  'san-khau': LucideDrama,
  'hai-doc-thoai': LucideLaugh,
  'hoi-thao': LucideGraduationCap,
  'the-thao': LucideTrophy,
  workshop: LucidePalette,
};

export const categoryIcon = (slug: string): LucideIcon => CATEGORY_ICONS[slug] ?? LucideSparkles;

/** Few seats left relative to capacity: worth a nudge on the card. */
export const isSellingFast = (e: Pick<EventSummaryDto, 'seatsLeft' | 'capacity'>): boolean =>
  e.capacity > 0 && e.seatsLeft > 0 && e.seatsLeft / e.capacity <= 0.2;

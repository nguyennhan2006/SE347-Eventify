import type { EventSummaryDto } from '@eventify/contracts';
import {
  Drama,
  GraduationCap,
  Laugh,
  Music,
  Palette,
  PartyPopper,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'am-nhac': Music,
  'le-hoi': PartyPopper,
  'san-khau': Drama,
  'hai-doc-thoai': Laugh,
  'hoi-thao': GraduationCap,
  'the-thao': Trophy,
  workshop: Palette,
};

export const categoryIcon = (slug: string): LucideIcon => CATEGORY_ICONS[slug] ?? Sparkles;

/** Few seats left relative to capacity: worth a nudge on the card. */
export const isSellingFast = (e: Pick<EventSummaryDto, 'seatsLeft' | 'capacity'>): boolean =>
  e.capacity > 0 && e.seatsLeft > 0 && e.seatsLeft / e.capacity <= 0.2;

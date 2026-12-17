import type { Transition, Variants } from 'motion/react';

/**
 * Motion tokens. Everyday interactions stay within 150–300 ms (plan §5.3) so the
 * UI feels responsive, never slowed down by its own animations.
 */
export const EASE_OUT = [0.22, 1, 0.36, 1] as const;

export const TRANSITION = {
  fast: { duration: 0.15, ease: EASE_OUT },
  base: { duration: 0.2, ease: EASE_OUT },
  slow: { duration: 0.3, ease: EASE_OUT },
  /** Shared-layout moves (active chip, chosen payment card): quick, no overshoot. */
  layout: { type: 'spring', stiffness: 520, damping: 42, mass: 0.8 },
  /** Small pop on badges and confirmation icons. */
  pop: { type: 'spring', stiffness: 420, damping: 18 },
} satisfies Record<string, Transition>;

export const fadeUp = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0 },
} satisfies Variants;

/** Stagger for list items, capped so long lists never make the last item wait. */
export const staggerDelay = (index: number, step = 0.03, cap = 6) => Math.min(index, cap) * step;

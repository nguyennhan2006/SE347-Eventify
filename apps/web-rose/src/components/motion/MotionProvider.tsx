import { LazyMotion, MotionConfig } from 'motion/react';
import type { ReactNode } from 'react';
import { TRANSITION } from '@/lib/motion';

// The animation engine is fetched after first paint, so it never delays the first
// render; `m` components show their final state until it arrives.
const loadFeatures = () => import('./features').then((mod) => mod.default);

/**
 * App-wide motion setup. `strict` forbids the heavy `motion.*` components (use `m.*`),
 * and `reducedMotion="user"` turns movement off for people who ask their OS for that.
 */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={TRANSITION.base}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

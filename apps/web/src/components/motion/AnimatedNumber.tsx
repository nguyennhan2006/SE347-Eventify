import { m, useReducedMotion, useSpring, useTransform } from 'motion/react';
import { useEffect } from 'react';

/**
 * Counts to `value` instead of jumping, so a total that changes is noticed.
 * The text is written straight to the DOM by Motion, not through React renders.
 * `format` must be stable (a module-level function such as formatVnd).
 */
export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const spring = useSpring(value, { stiffness: 260, damping: 34, restDelta: 0.5 });
  const text = useTransform(spring, (v) => format(Math.round(v)));

  useEffect(() => {
    if (reduce) spring.jump(value);
    else spring.set(value);
  }, [value, reduce, spring]);

  return <m.span className={className}>{text}</m.span>;
}

import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';

const still = matchMedia('(prefers-reduced-motion: reduce)');

/**
 * 3D tilt toward the mouse: the side under the pointer sinks, a glare spot follows it and
 * the card's image slides the other way for depth. This only marks the host `.tilting` and
 * writes the pointer position as --px / --py in [-1, 1] (0 = centre); the `.tilt` rules in
 * styles.css draw the rest. Mouse only (a finger scrolls), and off under reduced motion.
 */
@Directive({ selector: '[appTilt]', host: { class: 'tilt' } })
export class Tilt {
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const off = new AbortController();
    inject(DestroyRef).onDestroy(() => off.abort());

    // Plain listeners: a template (pointermove) would run change detection on every move.
    el.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType !== 'mouse' || still.matches) return;
        const r = el.getBoundingClientRect();
        el.classList.add('tilting');
        el.style.setProperty('--px', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
        el.style.setProperty('--py', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
      },
      { signal: off.signal },
    );
    el.addEventListener(
      'pointerleave',
      () => {
        el.classList.remove('tilting');
        el.style.removeProperty('--px');
        el.style.removeProperty('--py');
      },
      { signal: off.signal },
    );
  }
}

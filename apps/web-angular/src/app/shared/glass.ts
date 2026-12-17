import {
  afterNextRender,
  DestroyRef,
  Directive,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { lensFilter } from './lens';

/**
 * Only Chromium renders SVG filters inside `backdrop-filter`, and only Chromium ships
 * `navigator.userAgentData`, so that is the switch. Elsewhere `.glass` stays a plain blur.
 */
export const REFRACTS =
  'userAgentData' in navigator && !matchMedia('(prefers-reduced-transparency: reduce)').matches;

const SVG_NS = 'http://www.w3.org/2000/svg';
let seq = 0;
let defs: SVGDefsElement | undefined;

/**
 * Liquid Glass behaviour for every element with class `glass`. The directive is selected
 * by that class, so templates only add the class (and import the directive).
 * - Mouse: a specular highlight follows the pointer (--lx/--ly, drawn in styles.css).
 * - Chromium: an SVG displacement filter sized to the element bends the backdrop at the
 *   rim, with R/G/B bent slightly differently like a prism. lens="magnify" makes a loupe.
 */
@Directive({
  selector: '.glass',
  host: { '[class.refract]': 'lensUrl()', '[style.--lens]': 'lensUrl()' },
})
export class Glass {
  readonly lens = input<'edge' | 'magnify'>('edge');
  protected readonly lensUrl = signal<string | null>(null);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const off = new AbortController();
    let resize: ResizeObserver | undefined;
    let filter: SVGFilterElement | undefined;
    inject(DestroyRef).onDestroy(() => {
      off.abort();
      resize?.disconnect();
      filter?.remove();
    });

    afterNextRender(() => {
      if (off.signal.aborted) return;
      // Plain listeners: a template (pointermove) would run change detection on every move.
      el.addEventListener(
        'pointermove',
        (e) => {
          if (e.pointerType !== 'mouse') return;
          const r = el.getBoundingClientRect();
          el.style.setProperty('--lx', `${e.clientX - r.left}px`);
          el.style.setProperty('--ly', `${e.clientY - r.top}px`);
        },
        { signal: off.signal },
      );
      el.addEventListener(
        'pointerleave',
        () => {
          el.style.removeProperty('--lx');
          el.style.removeProperty('--ly');
        },
        { signal: off.signal },
      );
      if (!REFRACTS) return;

      const id = `glass-lens-${++seq}`;
      filter = svgDefs().appendChild(document.createElementNS(SVG_NS, 'filter'));
      filter.id = id;
      filter.setAttribute('color-interpolation-filters', 'sRGB'); // read the map as stored
      let key = '';
      // The map depends on size and corner radius; the header animates both while scrolling.
      resize = new ResizeObserver(() => {
        const w = Math.round(el.offsetWidth / 4) * 4;
        const h = Math.round(el.offsetHeight / 4) * 4;
        const r = Math.round(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0);
        if (!w || !h || key === `${w} ${h} ${r}`) return;
        key = `${w} ${h} ${r}`;
        filter!.innerHTML = lensFilter(w, h, r, this.lens() === 'magnify');
      });
      resize.observe(el);
      this.lensUrl.set(`url(#${id})`);
    });
  }
}

function svgDefs(): SVGDefsElement {
  if (!defs) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none';
    defs = svg.appendChild(document.createElementNS(SVG_NS, 'defs'));
    document.body.append(svg);
  }
  return defs;
}

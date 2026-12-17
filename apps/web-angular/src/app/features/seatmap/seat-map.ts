import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { SeatDto, SeatMapLayoutDto, TicketTypeDto } from '@eventify/contracts';
import { LucideMaximize2, LucideMinus, LucidePlus, LucideZoomIn } from '@lucide/angular';
import { formatVnd } from '../../core/format';
import { Glass, REFRACTS } from '../../shared/glass';
import { isSelectable, sectionNameOf } from './selection';
import { clampView, IDENTITY, MAX_ZOOM, MIN_ZOOM, type View, zoomAt } from './viewport';

const TAKEN_FILL = 'var(--color-seat-taken)';
const DRAG_THRESHOLD_PX = 4;

interface Hover {
  seat: SeatDto;
  left: number;
  top: number;
  bottom: number;
}

/** SVG seat map: click/Enter to pick, Ctrl + wheel to zoom at the cursor, drag to pan. */
@Component({
  selector: 'app-seat-map',
  imports: [Glass, LucidePlus, LucideMinus, LucideMaximize2, LucideZoomIn],
  templateUrl: './seat-map.html',
  styleUrl: './seat-map.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SeatMap {
  readonly layout = input.required<SeatMapLayoutDto>();
  readonly seats = input.required<SeatDto[]>();
  readonly ticketTypes = input.required<TicketTypeDto[]>();
  readonly selected = input.required<readonly string[]>();
  /** Ticket type to spotlight (others are dimmed); null shows all. */
  readonly focusTier = input<string | null>(null);
  readonly toggle = output<SeatDto>();

  private readonly box = viewChild.required<ElementRef<HTMLElement>>('box');
  private readonly svg = viewChild.required<ElementRef<SVGSVGElement>>('svg');

  protected readonly view = signal<View>(IDENTITY);
  /** Magnifying loupe: needs the Chromium lens (shared/glass.ts) and a mouse to follow. */
  protected readonly canLoupe = REFRACTS && matchMedia('(pointer: fine)').matches;
  protected readonly loupe = signal(false);
  private readonly loupeEl = viewChild<ElementRef<HTMLElement>>('loupeEl');
  protected readonly hover = signal<Hover | null>(null);
  protected readonly transform = computed(() => {
    const v = this.view();
    return `translate(${v.tx} ${v.ty}) scale(${v.k})`;
  });

  private readonly types = computed(() => new Map(this.ticketTypes().map((t) => [t.id, t])));

  /** Everything a seat needs to draw itself, recomputed only when an input changes. */
  protected readonly items = computed(() => {
    const types = this.types();
    const selected = new Set(this.selected());
    const focus = this.focusTier();
    const layout = this.layout();
    return this.seats().map((seat) => {
      const type = types.get(seat.ticketTypeId);
      const color = type?.color ?? 'var(--color-primary-soft)';
      const selectable = isSelectable(seat);
      const isSelected = selected.has(seat.id);
      const state = !selectable ? 'đã có người đặt' : isSelected ? 'đang chọn' : 'còn trống';
      return {
        seat,
        color,
        selectable,
        selected: isSelected,
        dimmed: focus !== null && seat.ticketTypeId !== focus,
        fill: !selectable ? TAKEN_FILL : isSelected ? '#ffffff' : color,
        transform: `translate(${seat.x} ${seat.y}) rotate(${seat.rotation})`,
        label: `${sectionNameOf(layout, seat.section)} ${seat.label}, ${type?.name ?? ''} ${
          type ? formatVnd(type.price) : ''
        }, ${state}`,
      };
    });
  });

  protected readonly hoverType = computed(() => {
    const h = this.hover();
    return h ? this.types().get(h.seat.ticketTypeId) : undefined;
  });

  private drag: { x: number; y: number; tx: number; ty: number; moved: boolean } | null = null;
  private suppressClick = false;

  /** The click that ends a drag is not a pick. The svg's own (click) runs after this one. */
  protected pick(seat: SeatDto, selectable: boolean): void {
    if (selectable && !this.suppressClick) this.toggle.emit(seat);
  }

  protected afterClick(): void {
    this.suppressClick = false;
  }

  protected onHover(seat: SeatDto | null, el?: Element): void {
    if (!seat || !el || this.drag?.moved) return this.hover.set(null);
    const box = this.box().nativeElement.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    this.hover.set({
      seat,
      left: r.left + r.width / 2 - box.left,
      top: r.top - box.top,
      bottom: r.bottom - box.top,
    });
  }

  private toViewBox(clientX: number, clientY: number) {
    const { width: W, height: H } = this.layout();
    const r = this.svg().nativeElement.getBoundingClientRect();
    const s = Math.min(r.width / W, r.height / H) || 1;
    return {
      x: (clientX - r.left - (r.width - W * s) / 2) / s,
      y: (clientY - r.top - (r.height - H * s) / 2) / s,
    };
  }

  /** Ctrl/⌘ + wheel (and trackpad pinch) zooms; a plain wheel keeps scrolling the page. */
  protected onWheel(e: WheelEvent): void {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const { width: W, height: H } = this.layout();
    const p = this.toViewBox(e.clientX, e.clientY);
    this.hover.set(null);
    this.view.update((v) => zoomAt(v, Math.exp(-e.deltaY * 0.0025), p.x, p.y, W, H));
  }

  protected zoomBy(factor: number): void {
    const { width: W, height: H } = this.layout();
    this.hover.set(null);
    this.view.update((v) => zoomAt(v, factor, W / 2, H / 2, W, H));
  }

  protected reset(): void {
    this.hover.set(null);
    this.view.set(IDENTITY);
  }

  // Drag to pan once zoomed in. Pointer capture starts only after a real drag,
  // otherwise it would swallow the click on the seat under the pointer.
  protected onPointerDown(e: PointerEvent): void {
    const v = this.view();
    if (v.k <= MIN_ZOOM || e.button !== 0) return;
    this.drag = { x: e.clientX, y: e.clientY, tx: v.tx, ty: v.ty, moved: false };
  }

  protected onPointerMove(e: PointerEvent): void {
    const loupe = this.loupeEl()?.nativeElement;
    if (loupe) {
      const b = this.box().nativeElement.getBoundingClientRect();
      loupe.style.translate = `${e.clientX - b.left}px ${e.clientY - b.top}px`;
    }
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      d.moved = true;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      this.hover.set(null);
    }
    const { width: W, height: H } = this.layout();
    const s = this.svg().nativeElement.getBoundingClientRect().width / W;
    this.view.update((v) => clampView({ k: v.k, tx: d.tx + dx / s, ty: d.ty + dy / s }, W, H));
  }

  protected endDrag(): void {
    if (this.drag?.moved) this.suppressClick = true;
    this.drag = null;
  }

  protected readonly MIN_ZOOM = MIN_ZOOM;
  protected readonly MAX_ZOOM = MAX_ZOOM;
  protected readonly isSelectable = isSelectable;
  protected readonly sectionNameOf = sectionNameOf;
  protected readonly formatVnd = formatVnd;
}

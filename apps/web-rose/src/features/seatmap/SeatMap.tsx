import type { SeatDto, SeatMapLayoutDto, TicketTypeDto } from '@eventify/contracts';
import { Maximize2, Minus, Plus } from 'lucide-react';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { cn } from '@/lib/cn';
import { formatVnd } from '@/lib/format';
import { isSelectable, sectionNameOf } from './selection';
import { IDENTITY, MAX_ZOOM, MIN_ZOOM, clampView, zoomAt, type View } from './viewport';

const TAKEN_FILL = 'var(--color-seat-taken)';
const DRAG_THRESHOLD_PX = 4;

interface SeatProps {
  seat: SeatDto;
  sectionName: string;
  ticketType: TicketTypeDto | undefined;
  selected: boolean;
  selectable: boolean;
  dimmed: boolean;
  onToggle: (seat: SeatDto) => void;
  onHover: (seat: SeatDto | null, el?: SVGGElement) => void;
}

/** One seat: cushion + backrest, rotated to face the stage. Memoised: maps have 100s. */
const Seat = memo(function Seat({
  seat,
  sectionName,
  ticketType,
  selected,
  selectable,
  dimmed,
  onToggle,
  onHover,
}: SeatProps) {
  const color = ticketType?.color ?? 'var(--color-primary-soft)';
  const fill = !selectable ? TAKEN_FILL : selected ? '#ffffff' : color;
  const state = !selectable ? 'đã có người đặt' : selected ? 'đang chọn' : 'còn trống';
  const label = `${sectionName} ${seat.label}, ${ticketType?.name ?? ''} ${
    ticketType ? formatVnd(ticketType.price) : ''
  }, ${state}`;

  return (
    <g
      transform={`translate(${seat.x} ${seat.y}) rotate(${seat.rotation})`}
      role="checkbox"
      aria-checked={selected}
      aria-disabled={!selectable}
      aria-label={label}
      tabIndex={selectable ? 0 : -1}
      data-seat-id={seat.id}
      className={cn(
        'group/seat outline-none transition-opacity duration-200',
        selectable ? 'cursor-pointer' : 'cursor-not-allowed',
        dimmed && 'opacity-20',
      )}
      onClick={() => selectable && onToggle(seat)}
      onKeyDown={(e) => {
        if (selectable && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onToggle(seat);
        }
      }}
      onPointerEnter={(e) => onHover(seat, e.currentTarget)}
      onPointerLeave={() => onHover(null)}
      onFocus={(e) => onHover(seat, e.currentTarget)}
      onBlur={() => onHover(null)}
    >
      <g
        className={cn(
          'origin-center transition-transform duration-150 [transform-box:fill-box]',
          selectable && 'group-hover/seat:scale-[1.18]',
          selected && 'animate-seat-pop scale-110',
        )}
      >
        <rect
          x={-12}
          y={-11}
          width={24}
          height={18}
          rx={5}
          fill={fill}
          stroke={selected ? color : 'none'}
          strokeWidth={selected ? 2.5 : 0}
        />
        <rect
          x={-10}
          y={9}
          width={20}
          height={4}
          rx={2}
          fill={selected ? color : fill}
          opacity={selectable ? 0.8 : 0.6}
        />
        {selected && (
          <path
            d="M-5.5 -2.5 l3.6 3.6 l7 -7.2"
            fill="none"
            stroke={color}
            strokeWidth={2.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
        <rect
          x={-15.5}
          y={-14.5}
          width={31}
          height={31}
          rx={8}
          fill="none"
          stroke="#ffffff"
          strokeWidth={2}
          className="opacity-0 in-focus-visible:opacity-100"
        />
      </g>
    </g>
  );
});

interface HoverState {
  seat: SeatDto;
  left: number;
  top: number;
  bottom: number;
}

export interface SeatMapProps {
  layout: SeatMapLayoutDto;
  seats: SeatDto[];
  ticketTypes: TicketTypeDto[];
  selected: readonly string[];
  onToggle: (seat: SeatDto) => void;
  /** Ticket type to spotlight (others are dimmed); null shows all. */
  focusTier?: string | null;
  className?: string;
}

export function SeatMap({
  layout,
  seats,
  ticketTypes,
  selected,
  onToggle,
  focusTier = null,
  className,
}: SeatMapProps) {
  const { width: W, height: H, stage } = layout;
  const uid = useId().replace(/:/g, '');
  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<View>(IDENTITY);
  const [hover, setHover] = useState<HoverState | null>(null);
  const drag = useRef<{ x: number; y: number; tx: number; ty: number; moved: boolean } | null>(
    null,
  );
  const suppressClick = useRef(false);
  /** The seat under the pointer, so the tooltip can follow it while zooming. */
  const hovered = useRef<{ seat: SeatDto; el: SVGGElement } | null>(null);

  const types = useMemo(() => new Map(ticketTypes.map((t) => [t.id, t])), [ticketTypes]);
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  /** Screen pixels per viewBox unit (the container keeps the layout's aspect ratio). */
  const pxPerUnit = () => (svgRef.current?.getBoundingClientRect().width ?? W) / W;

  const toViewBox = useCallback(
    (clientX: number, clientY: number) => {
      const r = svgRef.current!.getBoundingClientRect();
      const s = Math.min(r.width / W, r.height / H) || 1;
      return {
        x: (clientX - r.left - (r.width - W * s) / 2) / s,
        y: (clientY - r.top - (r.height - H * s) / 2) / s,
      };
    },
    [W, H],
  );

  const onHover = useCallback((seat: SeatDto | null, el?: SVGGElement) => {
    const box = containerRef.current?.getBoundingClientRect();
    if (!seat || !el || !box || drag.current?.moved) {
      hovered.current = null;
      return setHover(null);
    }
    hovered.current = { seat, el };
    const r = el.getBoundingClientRect();
    setHover({
      seat,
      left: r.left + r.width / 2 - box.left,
      top: r.top - box.top,
      bottom: r.bottom - box.top,
    });
  }, []);

  // Ctrl/⌘ + wheel (and trackpad pinch, which arrives as ctrl+wheel) zooms at the cursor.
  // Plain wheel keeps scrolling the page. Needs a non-passive native listener.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      const p = toViewBox(e.clientX, e.clientY);
      setView((v) => zoomAt(v, Math.exp(-e.deltaY * 0.0025), p.x, p.y, W, H));
      // Zooming keeps the seat under the cursor, but it moves and grows: re-measure
      // it after the new view is painted. Clearing the tooltip instead would leave it
      // hidden until the pointer leaves the seat and comes back.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          const t = hovered.current;
          if (t) onHover(t.seat, t.el);
        }),
      );
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [toViewBox, onHover, W, H]);

  const zoomBy = (factor: number) => {
    setHover(null);
    setView((v) => zoomAt(v, factor, W / 2, H / 2, W, H));
  };

  // Drag to pan once zoomed in. Pointer capture starts only after a real drag,
  // otherwise it would swallow the click on the seat under the pointer.
  const onPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (view.k <= MIN_ZOOM || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty, moved: false };
  };
  const onPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD_PX) return;
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      setHover(null);
    }
    const s = pxPerUnit();
    setView((v) => clampView({ k: v.k, tx: d.tx + dx / s, ty: d.ty + dy / s }, W, H));
  };
  const endDrag = () => {
    if (drag.current?.moved) suppressClick.current = true;
    drag.current = null;
  };

  const hoverType = hover ? types.get(hover.seat.ticketTypeId) : undefined;
  const tooltipBelow = hover ? hover.top < 84 : false;

  return (
    <div
      ref={containerRef}
      className={cn(
        'relative overflow-hidden rounded-2xl border border-line bg-[radial-gradient(120%_90%_at_50%_0%,color-mix(in_oklab,var(--color-primary)_16%,transparent),transparent_60%)] bg-surface',
        className,
      )}
    >
      <div className="overflow-x-auto overscroll-x-contain">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          role="group"
          aria-label="Sơ đồ ghế. Dùng Tab để di chuyển giữa các ghế trống, Enter để chọn."
          className={cn(
            'block h-auto w-full min-w-[680px] select-none',
            view.k > MIN_ZOOM ? 'cursor-grab touch-none active:cursor-grabbing' : 'touch-pan-y',
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onClickCapture={(e) => {
            if (suppressClick.current) {
              e.stopPropagation();
              suppressClick.current = false;
            }
          }}
        >
          <defs>
            <linearGradient id={`stage-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--palette-7)" />
              <stop offset="1" stopColor="var(--palette-2)" />
            </linearGradient>
            <radialGradient id={`glow-${uid}`}>
              <stop offset="0" stopColor="var(--palette-5)" stopOpacity="0.45" />
              <stop offset="1" stopColor="var(--palette-5)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <g transform={`translate(${view.tx} ${view.ty}) scale(${view.k})`}>
            <ellipse
              cx={stage.x + stage.width / 2}
              cy={stage.y + stage.height}
              rx={stage.width * 0.8}
              ry={stage.height * 1.3}
              fill={`url(#glow-${uid})`}
            />
            <rect
              x={stage.x}
              y={stage.y}
              width={stage.width}
              height={stage.height}
              rx={18}
              fill={`url(#stage-${uid})`}
            />
            <text
              x={stage.x + stage.width / 2}
              y={stage.y + stage.height / 2}
              textAnchor="middle"
              dominantBaseline="central"
              className="fill-white font-display text-[20px] font-extrabold tracking-[0.3em]"
            >
              {stage.label}
            </text>
            {layout.sections.map((s) => (
              <text
                key={s.code}
                x={s.labelX}
                y={s.labelY}
                textAnchor="middle"
                className="fill-subtle text-[13px] font-semibold tracking-[0.15em] uppercase"
              >
                {s.name}
              </text>
            ))}
            {seats.map((seat) => (
              <Seat
                key={seat.id}
                seat={seat}
                sectionName={sectionNameOf(layout, seat.section)}
                ticketType={types.get(seat.ticketTypeId)}
                selected={selectedSet.has(seat.id)}
                selectable={isSelectable(seat)}
                dimmed={focusTier !== null && seat.ticketTypeId !== focusTier}
                onToggle={onToggle}
                onHover={onHover}
              />
            ))}
          </g>
        </svg>
      </div>

      <div className="absolute top-3 right-3 z-10 flex overflow-hidden rounded-xl border border-line bg-surface-2/90 backdrop-blur">
        <button
          type="button"
          aria-label="Phóng to"
          disabled={view.k >= MAX_ZOOM}
          onClick={() => zoomBy(1.35)}
          className="grid size-9 place-items-center text-muted hover:bg-surface-3 hover:text-fg disabled:opacity-40"
        >
          <Plus className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Thu nhỏ"
          disabled={view.k <= MIN_ZOOM}
          onClick={() => zoomBy(1 / 1.35)}
          className="grid size-9 place-items-center border-x border-line text-muted hover:bg-surface-3 hover:text-fg disabled:opacity-40"
        >
          <Minus className="size-4" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Xem toàn bộ sơ đồ"
          disabled={view.k === MIN_ZOOM}
          onClick={() => {
            setHover(null);
            setView(IDENTITY);
          }}
          className="grid size-9 place-items-center text-muted hover:bg-surface-3 hover:text-fg disabled:opacity-40"
        >
          <Maximize2 className="size-4" aria-hidden />
        </button>
      </div>
      <p className="pointer-events-none absolute bottom-3 left-3 hidden rounded-lg bg-surface-2/80 px-2.5 py-1 text-xs text-subtle backdrop-blur sm:block">
        Ctrl + cuộn để phóng to · kéo để di chuyển
      </p>

      {hover && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 w-max max-w-60 rounded-xl border border-line-strong bg-surface-2/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
          style={{
            left: hover.left,
            top: tooltipBelow ? hover.bottom + 10 : hover.top - 10,
            transform: `translate(-50%, ${tooltipBelow ? '0' : '-100%'})`,
          }}
        >
          <p className="flex items-center gap-1.5 font-semibold text-fg">
            <span
              className="size-2.5 rounded-full"
              style={{ background: hoverType?.color }}
              aria-hidden
            />
            {hoverType?.name}
            {hoverType && <span className="ml-auto pl-3">{formatVnd(hoverType.price)}</span>}
          </p>
          <p className="mt-0.5 text-muted">
            {sectionNameOf(layout, hover.seat.section)} · Hàng {hover.seat.row} · Ghế{' '}
            {hover.seat.number}
          </p>
          {!isSelectable(hover.seat) && (
            <p className="mt-0.5 font-medium text-highlight">Đã có người đặt</p>
          )}
        </div>
      )}
    </div>
  );
}

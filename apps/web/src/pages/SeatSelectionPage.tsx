import type { SeatDto } from '@eventify/contracts';
import { ArrowLeft, CalendarDays, CircleAlert, MapPin, SearchX } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { useMe } from '@/api/auth';
import { useHoldSeats, useSeatMap } from '@/api/booking';
import { AnimatedNumber } from '@/components/motion/AnimatedNumber';
import { Button, ButtonLink } from '@/components/ui/button';
import { EmptyState, PageSpinner } from '@/components/ui/misc';
import { Stepper } from '@/components/ui/stepper';
import { SeatLegend } from '@/features/seatmap/SeatLegend';
import { SeatMap } from '@/features/seatmap/SeatMap';
import { SelectionPanel } from '@/features/seatmap/SelectionPanel';
import {
  isSelectable,
  pruneSelection,
  sameSeats,
  seatTitle,
  summarize,
  toggleSeat,
} from '@/features/seatmap/selection';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { formatDateLong, formatTime, formatVnd } from '@/lib/format';
import { useDraftFor, useSeatDraft } from '@/stores/seat-draft';

export function SeatSelectionPage() {
  const { sessionId = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: me } = useMe();
  const seatMap = useSeatMap(sessionId);
  const hold = useHoldSeats();
  const selected = useDraftFor(sessionId);
  const setDraft = useSeatDraft((s) => s.setDraft);
  const clearDraft = useSeatDraft((s) => s.clearDraft);
  const [focusTier, setFocusTier] = useState<string | null>(null);
  const data = seatMap.data;
  const max = data?.maxSeatsPerBooking ?? 6;

  // Coming back to an unfinished hold: start from the seats it already holds.
  const resumed = useRef(false);
  useEffect(() => {
    if (!data || resumed.current) return;
    resumed.current = true;
    const mine = data.seats.filter((s) => s.heldByMe).map((s) => s.id);
    const draft = useSeatDraft.getState().drafts[sessionId] ?? [];
    if (mine.length > 0 && draft.length === 0) setDraft(sessionId, mine);
  }, [data, sessionId, setDraft]);

  // After every refresh (10 s poll), drop seats that someone else took meanwhile.
  useEffect(() => {
    if (!data) return;
    const selectable = new Set(data.seats.filter(isSelectable).map((s) => s.id));
    const { next, lost } = pruneSelection(selected, selectable);
    if (lost.length === 0) return;
    setDraft(sessionId, next);
    const labels = data.seats
      .filter((s) => lost.includes(s.id))
      .map((s) => seatTitle(s, data.layout));
    toast.warning(`${labels.join(', ')} vừa có người đặt và đã được bỏ khỏi lựa chọn của bạn.`);
  }, [data, selected, sessionId, setDraft]);

  // Reads the store directly so the callback stays stable for the memoised seats.
  const onToggle = useCallback(
    (seat: SeatDto) => {
      const current = useSeatDraft.getState().drafts[sessionId] ?? [];
      const { next, result } = toggleSeat(current, seat.id, max);
      if (result === 'limit') {
        toast.info(`Mỗi lần đặt tối đa ${max} ghế.`);
        return;
      }
      setDraft(sessionId, next);
    },
    [sessionId, max, setDraft],
  );

  const summary = useMemo(
    () =>
      data
        ? summarize(selected, data.seats, data.ticketTypes, data.serviceFeePerTicket)
        : summarize([], [], [], 0),
    [data, selected],
  );

  if (seatMap.isPending) return <PageSpinner label="Đang tải sơ đồ ghế..." />;
  if (seatMap.isError || !data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={SearchX}
          title="Không mở được sơ đồ ghế"
          description={errorMessage(seatMap.error)}
          action={<ButtonLink to="/explore">Khám phá sự kiện khác</ButtonLink>}
        />
      </div>
    );
  }

  const { session } = data;
  const mineHeld = data.seats.filter((s) => s.heldByMe).map((s) => s.id);
  const resumesHold = data.activeBookingId !== null && sameSeats(mineHeld, selected);
  const count = summary.lines.length;

  function proceed() {
    if (!me) {
      toast.info('Đăng nhập để giữ ghế. Lựa chọn của bạn vẫn được lưu lại.');
      void navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
      return;
    }
    if (resumesHold && data?.activeBookingId) {
      void navigate(`/checkout/${data.activeBookingId}`);
      return;
    }
    hold.mutate(
      { sessionId, seatIds: [...selected] },
      {
        onSuccess: (booking) => {
          clearDraft(sessionId);
          void navigate(`/checkout/${booking.id}`);
        },
        onError: (error) => {
          if (isApiError(error) && error.code === 'SEAT_UNAVAILABLE') {
            const lost = new Set(error.seatIds);
            setDraft(
              sessionId,
              selected.filter((id) => !lost.has(id)),
            );
            const labels =
              data?.seats.filter((s) => lost.has(s.id)).map((s) => seatTitle(s, data.layout)) ?? [];
            toast.error(
              labels.length
                ? `${labels.join(', ')} vừa được người khác giữ. Vui lòng chọn ghế khác.`
                : errorMessage(error),
            );
          } else if (isApiError(error) && error.code === 'UNAUTHORIZED') {
            void navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
          } else {
            toast.error(errorMessage(error));
          }
        },
      },
    );
  }

  const cta = (
    <Button
      variant="gradient"
      size="lg"
      className="w-full"
      disabled={count === 0 || !session.onSale}
      loading={hold.isPending}
      onClick={proceed}
    >
      {resumesHold ? 'Tiếp tục thanh toán' : 'Giữ ghế & thanh toán'}
    </Button>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 pt-6 pb-28 sm:px-6 lg:pb-10">
      <title>{`Chọn ghế · ${session.event.title} · Eventify`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to={`/events/${session.event.slug}`}
          className="flex items-center gap-2 text-sm text-muted hover:text-fg"
        >
          <ArrowLeft className="size-4" aria-hidden /> Quay lại sự kiện
        </Link>
        <Stepper current={0} />
      </div>

      <header className="mt-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold sm:text-3xl">{session.event.title}</h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="size-4 text-primary-soft" aria-hidden />
              {formatTime(session.startsAt)} · {formatDateLong(session.startsAt)}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4 text-primary-soft" aria-hidden />
              {session.venue.name}, {session.venue.city}
            </span>
          </p>
        </div>
        <p className="flex items-center gap-2 text-xs text-subtle" aria-live="off">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-success/60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-success" />
          </span>
          Tình trạng ghế cập nhật trực tiếp
        </p>
      </header>

      {!session.onSale && (
        <div
          role="alert"
          className="mt-5 flex items-center gap-3 rounded-2xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm"
        >
          <CircleAlert className="size-5 shrink-0 text-warning" aria-hidden />
          Suất diễn này hiện không mở bán. Bạn vẫn có thể xem sơ đồ ghế.
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* min-w-0: let the map scroll inside its box instead of widening the page. */}
        <div className="min-w-0 space-y-4">
          <SeatLegend
            ticketTypes={data.ticketTypes}
            focusTier={focusTier}
            onFocusTier={setFocusTier}
          />
          <SeatMap
            layout={data.layout}
            seats={data.seats}
            ticketTypes={data.ticketTypes}
            selected={selected}
            onToggle={onToggle}
            focusTier={focusTier}
          />
        </div>
        <aside className="lg:sticky lg:top-24 lg:self-start">
          <SelectionPanel
            summary={summary}
            max={max}
            holdMinutes={data.holdMinutes}
            onRemove={(id) =>
              setDraft(
                sessionId,
                selected.filter((s) => s !== id),
              )
            }
            titleOf={(seat) => seatTitle(seat, data.layout)}
            action={cta}
          />
        </aside>
      </div>

      {/* Mobile: the total and the action stay reachable while scrolling the map. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/90 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-4">
          <div className="min-w-0">
            <p className="text-xs text-muted">{count} ghế</p>
            <p className="font-display text-lg font-extrabold tabular-nums">
              <AnimatedNumber value={summary.total} format={formatVnd} />
            </p>
          </div>
          <div className="ml-auto w-48">{cta}</div>
        </div>
      </div>
    </div>
  );
}

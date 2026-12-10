import type { TicketDto } from '@eventify/contracts';
import { Ticket } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useMyTickets } from '@/api/booking';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, Skeleton } from '@/components/ui/misc';
import { TicketRow } from '@/features/tickets/TicketStub';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/errors';

type Tab = 'upcoming' | 'past';

/** Splits tickets by whether the session has started; upcoming soonest first. */
function splitTickets(tickets: TicketDto[], now: number) {
  const upcoming: TicketDto[] = [];
  const past: TicketDto[] = [];
  for (const t of tickets) (Date.parse(t.session.startsAt) >= now ? upcoming : past).push(t);
  const at = (t: TicketDto) => Date.parse(t.session.startsAt);
  upcoming.sort((a, b) => at(a) - at(b));
  past.sort((a, b) => at(b) - at(a));
  return { upcoming, past };
}

export function MyTicketsPage() {
  const { data, isPending, isError, error } = useMyTickets();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [now] = useState(() => Date.now());
  const groups = useMemo(() => splitTickets(data ?? [], now), [data, now]);
  const list = groups[tab];

  return (
    <div className="mx-auto max-w-4xl px-4 pt-8 pb-16 sm:px-6">
      <title>Vé của tôi · Eventify</title>
      <h1 className="text-3xl font-extrabold">Vé của tôi</h1>
      <p className="mt-2 text-muted">Mở một vé để xem mã QR khi tới cửa soát vé.</p>

      <div
        role="tablist"
        aria-label="Lọc vé"
        className="mt-6 inline-flex rounded-xl bg-surface-2 p-1"
      >
        {(
          [
            ['upcoming', 'Sắp diễn ra'],
            ['past', 'Đã diễn ra'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={cn(
              'rounded-lg px-4 py-2 text-sm font-medium transition-colors',
              tab === key ? 'bg-surface-3 text-fg shadow' : 'text-muted hover:text-fg',
            )}
          >
            {label}
            <span className="ml-2 text-xs text-subtle">{groups[key].length}</span>
          </button>
        ))}
      </div>

      <div role="tabpanel" className="mt-6 space-y-3">
        {isPending &&
          Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-26 rounded-2xl" />)}
        {isError && (
          <EmptyState icon={Ticket} title="Không tải được vé" description={errorMessage(error)} />
        )}
        {!isPending && !isError && list.length === 0 && (
          <EmptyState
            icon={Ticket}
            title={tab === 'upcoming' ? 'Bạn chưa có vé sắp tới' : 'Chưa có vé nào đã diễn ra'}
            description="Tìm một đêm nhạc hay vở kịch, chọn ghế ưng ý và vé sẽ xuất hiện ở đây."
            action={<ButtonLink to="/explore">Khám phá sự kiện</ButtonLink>}
          />
        )}
        {list.map((t) => (
          <TicketRow key={t.id} ticket={t} />
        ))}
      </div>
    </div>
  );
}

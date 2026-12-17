import { ArrowLeft, Sun, Ticket } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { useMyTicket } from '@/api/booking';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, PageSpinner } from '@/components/ui/misc';
import { TicketStub } from '@/features/tickets/TicketStub';
import { errorMessage } from '@/lib/errors';

export function TicketDetailPage() {
  const { code = '' } = useParams();
  const { data: ticket, isPending, isError, error } = useMyTicket(code);

  if (isPending) return <PageSpinner />;
  if (isError || !ticket) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={Ticket}
          title="Không tìm thấy vé"
          description={errorMessage(error)}
          action={<ButtonLink to="/me/tickets">Về danh sách vé</ButtonLink>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-4 pt-6 pb-16">
      <title>{`Vé ${ticket.seatLabel} · ${ticket.event.title} · Eventify`}</title>
      <Link to="/me/tickets" className="flex items-center gap-2 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Vé của tôi
      </Link>
      <div className="mt-5">
        <TicketStub ticket={ticket} large />
      </div>
      {ticket.status === 'VALID' && (
        <p className="mt-5 flex items-center justify-center gap-2 text-center text-sm text-muted">
          <Sun className="size-4 text-warning" aria-hidden />
          Tăng độ sáng màn hình khi đưa mã QR cho nhân viên soát vé.
        </p>
      )}
    </div>
  );
}

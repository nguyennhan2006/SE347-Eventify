import { Check, Clock, SearchX, Ticket } from 'lucide-react';
import { motion } from 'motion/react';
import { useParams } from 'react-router';
import { useOrder } from '@/api/booking';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState, PageSpinner } from '@/components/ui/misc';
import { Stepper } from '@/components/ui/stepper';
import { TicketStub } from '@/features/tickets/TicketStub';
import { errorMessage } from '@/lib/errors';
import { formatDateLong, formatTime, formatVnd } from '@/lib/format';

export function OrderPage() {
  const { orderId = '' } = useParams();
  const { data: order, isPending, isError, error } = useOrder(orderId);

  if (isPending) return <PageSpinner />;
  if (isError || !order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={SearchX}
          title="Không tìm thấy đơn hàng"
          description={errorMessage(error)}
          action={<ButtonLink to="/me/tickets">Xem vé của tôi</ButtonLink>}
        />
      </div>
    );
  }

  if (order.status !== 'PAID') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={Clock}
          title={`Đơn ${order.code} chưa được thanh toán`}
          description="Nếu ghế vẫn đang được giữ, bạn có thể quay lại để hoàn tất thanh toán."
          action={<ButtonLink to={`/checkout/${order.bookingId}`}>Tiếp tục thanh toán</ButtonLink>}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 pt-6 pb-16 sm:px-6">
      <title>{`Đặt vé thành công · ${order.code} · Eventify`}</title>
      <div className="flex justify-end">
        <Stepper current={2} />
      </div>

      <section className="mt-8 flex flex-col items-center text-center">
        <motion.span
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="grid size-20 place-items-center rounded-full bg-success/15 ring-8 ring-success/10"
        >
          <Check className="size-10 text-success" strokeWidth={3} aria-hidden />
        </motion.span>
        <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">Đặt vé thành công!</h1>
        <p className="mt-3 max-w-xl text-muted">
          Vé điện tử đã sẵn sàng. Đưa mã QR cho nhân viên soát vé tại cửa{' '}
          <strong className="text-fg">{order.session.venue.name}</strong> lúc{' '}
          {formatTime(order.session.startsAt)}, {formatDateLong(order.session.startsAt)}.
        </p>
        <dl className="mt-6 grid w-full max-w-2xl grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line text-sm sm:grid-cols-4">
          {[
            ['Mã đơn', order.code],
            ['Số vé', String(order.tickets.length)],
            ['Phí dịch vụ', formatVnd(order.serviceFee)],
            ['Đã thanh toán', formatVnd(order.totalAmount)],
          ].map(([k, v]) => (
            <div key={k} className="bg-surface px-4 py-3">
              <dt className="text-xs text-subtle">{k}</dt>
              <dd className="mt-0.5 font-semibold">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="tickets-title" className="mt-12">
        <h2 id="tickets-title" className="text-xl font-bold">
          Vé của bạn
        </h2>
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {order.tickets.map((t, i) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.08 }}
            >
              <TicketStub ticket={t} />
            </motion.div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <ButtonLink to="/me/tickets">
            <Ticket aria-hidden /> Xem tất cả vé của tôi
          </ButtonLink>
          <ButtonLink to="/explore" variant="outline">
            Khám phá thêm sự kiện
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}

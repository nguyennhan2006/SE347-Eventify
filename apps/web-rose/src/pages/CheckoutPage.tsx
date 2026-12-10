import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CircleAlert, Hourglass, LockKeyhole, SearchX } from 'lucide-react';
import { useCallback, useRef, useState } from 'react';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { Link, Navigate, useNavigate, useParams } from 'react-router';
import { toast } from 'sonner';
import { useMe } from '@/api/auth';
import {
  bookingKeys,
  useBooking,
  useCreateOrder,
  usePayOrder,
  useReleaseBooking,
} from '@/api/booking';
import { Button, ButtonLink } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { fieldAria } from '@/components/ui/form-utils';
import { EmptyState, PageSpinner } from '@/components/ui/misc';
import { Stepper } from '@/components/ui/stepper';
import { BookingSummaryCard } from '@/features/checkout/BookingSummaryCard';
import {
  cardLast4,
  checkoutSchema,
  formatCardNumber,
  type CheckoutValues,
} from '@/features/checkout/checkout-schema';
import { HoldTimer } from '@/features/checkout/HoldTimer';
import { PaymentMethods } from '@/features/checkout/PaymentMethods';
import { useCountdown } from '@/hooks/use-countdown';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';

const BUYER_FIELDS = ['fullName', 'email', 'phone'] as const;

export function CheckoutPage() {
  const { bookingId = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useMe();
  const booking = useBooking(bookingId);
  const createOrder = useCreateOrder();
  const pay = usePayOrder();
  const release = useReleaseBooking();
  const [declined, setDeclined] = useState(false);
  /**
   * One key per payment attempt. It is reused only when the previous attempt got no
   * answer (network error), so a retry can never charge twice; any server answer
   * (paid or declined) ends the attempt.
   */
  const payKey = useRef<string | null>(null);

  const held = booking.data?.status === 'HELD' ? booking.data : undefined;
  const onExpire = useCallback(
    () => void qc.invalidateQueries({ queryKey: bookingKeys.booking(bookingId) }),
    [qc, bookingId],
  );
  const msLeft = useCountdown(held?.expiresAt, onExpire);

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: {
      fullName: me?.fullName ?? '',
      email: me?.email ?? '',
      phone: me?.phone ?? '',
      method: 'CARD',
      cardNumber: '',
    },
  });
  const { register, handleSubmit, control, setError, formState } = form;
  const method = useWatch({ control, name: 'method' });
  const busy = createOrder.isPending || pay.isPending;

  if (booking.isPending) return <PageSpinner />;
  if (booking.isError || !booking.data) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <EmptyState
          icon={SearchX}
          title="Không tìm thấy lượt giữ ghế"
          description={errorMessage(booking.error)}
          action={<ButtonLink to="/me/tickets">Xem vé của tôi</ButtonLink>}
        />
      </div>
    );
  }

  const b = booking.data;
  const seatsUrl = `/sessions/${b.session.id}/seats`;
  if (b.status === 'CONFIRMED' && b.orderId)
    return <Navigate to={`/orders/${b.orderId}`} replace />;

  if (!held || msLeft === 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <title>Hết thời gian giữ ghế · Eventify</title>
        <EmptyState
          icon={Hourglass}
          title="Hết thời gian giữ ghế"
          description="Ghế đã được trả lại cho người khác chọn. Bạn có thể chọn lại, nhiều ghế có thể vẫn còn trống."
          action={<ButtonLink to={seatsUrl}>Chọn lại ghế</ButtonLink>}
        />
      </div>
    );
  }

  // handleSubmit is called inside the event handler, so the ref is only read on submit.
  const submit = async (values: CheckoutValues) => {
    setDeclined(false);
    try {
      const order = await createOrder.mutateAsync({
        bookingId: b.id,
        buyer: { fullName: values.fullName, email: values.email, phone: values.phone },
      });
      payKey.current ??= crypto.randomUUID();
      const paid = await pay.mutateAsync({
        orderId: order.id,
        idempotencyKey: payKey.current,
        method: values.method,
        ...(values.method === 'CARD' ? { cardLast4: cardLast4(values.cardNumber) } : {}),
      });
      payKey.current = null;
      toast.success('Thanh toán thành công. Vé của bạn đã sẵn sàng!');
      void navigate(`/orders/${paid.id}`, { replace: true });
    } catch (error) {
      if (isApiError(error) && error.status > 0) payKey.current = null;
      if (!isApiError(error)) return void toast.error(errorMessage(error));

      if (error.code === 'PAYMENT_DECLINED') {
        setDeclined(true);
      } else if (error.code === 'VALIDATION_ERROR') {
        for (const [path, message] of Object.entries(error.fields)) {
          const field = BUYER_FIELDS.find((f) => path === `buyer.${f}`);
          if (field) setError(field, { message });
        }
        toast.error(errorMessage(error));
      } else if (error.code === 'BOOKING_EXPIRED' || error.code === 'BOOKING_NOT_ACTIVE') {
        onExpire();
      } else if (error.code === 'ORDER_NOT_PENDING') {
        void qc.invalidateQueries({ queryKey: bookingKeys.booking(b.id) });
      } else {
        toast.error(errorMessage(error));
      }
    }
  };

  const cancelHold = () =>
    release.mutate(b, {
      onSuccess: () => {
        toast('Đã hủy giữ ghế.');
        void navigate(seatsUrl, { replace: true });
      },
      onError: (e) => toast.error(errorMessage(e)),
    });

  const err = formState.errors;

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6">
      <title>{`Thanh toán · ${b.event.title} · Eventify`}</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link to={seatsUrl} className="flex items-center gap-2 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden /> Đổi ghế
        </Link>
        <Stepper current={1} />
      </div>

      <h1 className="mt-6 text-2xl font-extrabold sm:text-3xl">Thanh toán</h1>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <form onSubmit={(e) => void handleSubmit(submit)(e)} noValidate className="space-y-6">
          <section aria-labelledby="buyer-title" className="surface-card space-y-4 p-5 sm:p-6">
            <h2 id="buyer-title" className="text-lg font-bold">
              Thông tin người nhận vé
            </h2>
            <Field id="fullName" label="Họ và tên" error={err.fullName?.message}>
              <Input
                {...fieldAria('fullName', err.fullName?.message)}
                autoComplete="name"
                {...register('fullName')}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                id="email"
                label="Email"
                error={err.email?.message}
                hint="Dùng để tra cứu đơn hàng."
              >
                <Input
                  {...fieldAria('email', err.email?.message)}
                  type="email"
                  autoComplete="email"
                  {...register('email')}
                />
              </Field>
              <Field id="phone" label="Số điện thoại" error={err.phone?.message}>
                <Input
                  {...fieldAria('phone', err.phone?.message)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0901234567"
                  {...register('phone')}
                />
              </Field>
            </div>
          </section>

          <section aria-labelledby="pay-title" className="surface-card space-y-4 p-5 sm:p-6">
            <h2 id="pay-title" className="text-lg font-bold">
              Phương thức thanh toán
            </h2>
            <Controller
              control={control}
              name="method"
              render={({ field }) => (
                <PaymentMethods name={field.name} value={field.value} onChange={field.onChange} />
              )}
            />
            {method === 'CARD' && (
              <Controller
                control={control}
                name="cardNumber"
                render={({ field }) => (
                  <Field
                    id="cardNumber"
                    label="Số thẻ"
                    error={err.cardNumber?.message}
                    hint="Cổng thử nghiệm: thẻ đuôi 0002 luôn bị từ chối, số khác đều thành công."
                  >
                    <Input
                      {...fieldAria('cardNumber', err.cardNumber?.message)}
                      inputMode="numeric"
                      autoComplete="cc-number"
                      placeholder="4242 4242 4242 4242"
                      value={field.value}
                      onBlur={field.onBlur}
                      ref={field.ref}
                      onChange={(e) => field.onChange(formatCardNumber(e.target.value))}
                      className="font-mono tracking-wider"
                    />
                  </Field>
                )}
              />
            )}
            {method !== 'CARD' && (
              <p className="rounded-xl bg-surface-2 px-4 py-3 text-sm text-muted">
                Đây là cổng thanh toán giả lập: bấm thanh toán để mô phỏng xác nhận trên ứng dụng.
              </p>
            )}
            {declined && (
              <div
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-highlight/50 bg-highlight/10 px-4 py-3 text-sm"
              >
                <CircleAlert className="mt-0.5 size-5 shrink-0 text-highlight" aria-hidden />
                <div>
                  <p className="font-semibold">Thanh toán bị từ chối</p>
                  <p className="text-muted">
                    Ghế vẫn được giữ cho bạn. Hãy thử thẻ khác hoặc chọn ví điện tử.
                  </p>
                </div>
              </div>
            )}
          </section>

          <Button type="submit" variant="gradient" size="lg" className="w-full" loading={busy}>
            <LockKeyhole aria-hidden /> Thanh toán an toàn
          </Button>
        </form>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <HoldTimer msLeft={msLeft} />
          <BookingSummaryCard
            booking={b}
            footer={
              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                loading={release.isPending}
                disabled={busy}
                onClick={cancelHold}
              >
                Hủy giữ ghế
              </Button>
            }
          />
        </aside>
      </div>
    </div>
  );
}

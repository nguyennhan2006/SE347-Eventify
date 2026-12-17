import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import {
  email,
  form,
  FormField,
  hidden,
  maxLength,
  minLength,
  pattern,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import type {
  BookingDto,
  DataEnvelope,
  OrderDto,
  PaymentMethod,
  VoucherDto,
  VoucherProblem,
} from '@eventify/contracts';
import {
  LucideArrowLeft,
  LucideCalendarDays,
  LucideCheck,
  LucideCircleAlert,
  LucideCreditCard,
  LucideDynamicIcon,
  LucideHourglass,
  LucideLockKeyhole,
  LucideMapPin,
  LucideQrCode,
  LucideSearchX,
  LucideTicketPercent,
  LucideTimer,
  LucideWallet,
  LucideX,
} from '@lucide/angular';
import { firstValueFrom } from 'rxjs';
import { API, errorCode, errorMessage, fieldErrorsOf, voucherProblemOf } from '../../core/api';
import { Auth } from '../../core/auth';
import { countdownTone, formatCountdown, remainingMs } from '../../core/countdown';
import { formatDateLong, formatTime, formatVnd } from '../../core/format';
import { fieldError, PHONE_PATTERN } from '../../core/forms';
import { Toasts } from '../../core/toast';
import { EventCover } from '../../features/events/event-cover';
import { Stepper } from '../../shared/stepper';
import { cardLast4, formatCardNumber } from './card';

const METHODS = [
  {
    value: 'CARD',
    label: 'Thẻ ngân hàng',
    note: 'Visa, Mastercard, JCB',
    icon: LucideCreditCard,
    tint: 'var(--color-primary-soft)',
  },
  {
    value: 'MOMO',
    label: 'Ví MoMo',
    note: 'Xác nhận trên ứng dụng',
    icon: LucideWallet,
    tint: 'var(--color-accent)',
  },
  {
    value: 'VNPAY',
    label: 'VNPAY QR',
    note: 'Quét mã bằng app ngân hàng',
    icon: LucideQrCode,
    tint: '#38bdf8',
  },
] as const;

const BUYER_FIELDS = ['fullName', 'email', 'phone'] as const;

const PROBLEMS: Record<VoucherProblem, string> = {
  NOT_FOUND: 'Mã không tồn tại.',
  EXPIRED: 'Mã đã hết hạn.',
  OTHER_EVENT: 'Mã không áp dụng cho sự kiện này.',
  SOLD_OUT: 'Mã đã hết lượt sử dụng.',
  ALREADY_USED: 'Bạn đã dùng mã này rồi.',
  MIN_SUBTOTAL: 'Đơn chưa đạt giá trị tối thiểu của mã.',
};
const SHAKE: Keyframe[] = [0, -6, 6, -4, 4, 0].map((x) => ({ translate: `${x}px 0` }));
const k = (vnd: number) => `${vnd / 1000}K`;

@Component({
  selector: 'app-checkout-page',
  imports: [
    RouterLink,
    FormField,
    Stepper,
    EventCover,
    LucideDynamicIcon,
    LucideArrowLeft,
    LucideCalendarDays,
    LucideCheck,
    LucideCircleAlert,
    LucideHourglass,
    LucideLockKeyhole,
    LucideMapPin,
    LucideSearchX,
    LucideTicketPercent,
    LucideTimer,
    LucideX,
  ],
  templateUrl: './checkout-page.html',
  styleUrl: './checkout-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckoutPage {
  readonly bookingId = input.required<string>();

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly appRef = inject(ApplicationRef);
  private readonly toasts = inject(Toasts);
  private readonly auth = inject(Auth);

  protected readonly booking = httpResource<DataEnvelope<BookingDto>>(
    () => `${API}/bookings/${this.bookingId()}`,
  );
  protected readonly b = computed(() =>
    this.booking.hasValue() ? this.booking.value().data : null,
  );

  /** The deadline comes from the server (expiresAt); this clock only redraws it. */
  private readonly now = signal(Date.now());
  protected readonly msLeft = computed(() => {
    const b = this.b();
    return b?.status === 'HELD' ? remainingMs(b.expiresAt, this.now()) : 0;
  });
  protected readonly tone = computed(() => countdownTone(this.msLeft()));
  protected readonly minutesLeft = computed(() => Math.ceil(this.msLeft() / 60_000));

  /** Vouchers come priced by the server; the order re-checks the code, so nothing here is trusted. */
  protected readonly vouchers = httpResource<DataEnvelope<VoucherDto[]>>(
    () => `${API}/bookings/${this.bookingId()}/vouchers`,
  );
  protected readonly wallet = computed(() =>
    this.vouchers.hasValue() ? this.vouchers.value().data : [],
  );
  protected readonly usable = computed(() => this.wallet().filter((v) => !v.problem).length);
  protected readonly applied = signal<VoucherDto | null>(null);
  protected readonly voucherError = signal<string | null>(null);
  protected readonly checking = signal(false);
  protected readonly total = computed(
    () => (this.b()?.totalAmount ?? 0) - (this.applied()?.discount ?? 0),
  );
  /** What the total shows while it rolls to its new value. */
  protected readonly shownTotal = signal(0);

  protected readonly declined = signal(false);
  protected readonly releasing = signal(false);
  /**
   * One key per payment attempt, reused only when the last attempt got no answer
   * (network error), so a retry can never charge twice.
   */
  private payKey: string | null = null;

  /** Buyer fields start from the account; re-derived only if the signed-in user changes. */
  protected readonly model = linkedSignal(() => {
    const u = this.auth.user();
    return {
      fullName: u?.fullName ?? '',
      email: u?.email ?? '',
      phone: u?.phone ?? '',
      method: 'CARD' as PaymentMethod,
      cardNumber: '',
    };
  });
  protected readonly f = form(this.model, (p) => {
    required(p.fullName, { message: 'Vui lòng nhập họ tên.' });
    minLength(p.fullName, 2, { message: 'Họ tên cần ít nhất 2 ký tự.' });
    maxLength(p.fullName, 100, { message: 'Họ tên tối đa 100 ký tự.' });
    required(p.email, { message: 'Vui lòng nhập email.' });
    email(p.email, { message: 'Email không hợp lệ.' });
    required(p.phone, { message: 'Vui lòng nhập số điện thoại.' });
    pattern(p.phone, PHONE_PATTERN, {
      message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84.',
    });
    // A hidden field does not count towards validity: card rules apply only to CARD.
    hidden(p.cardNumber, ({ valueOf }) => valueOf(p.method) !== 'CARD');
    validate(p.cardNumber, ({ value }) =>
      /^\d{16}$/.test(value().replace(/\s/g, ''))
        ? null
        : { kind: 'card', message: 'Số thẻ gồm 16 chữ số.' },
    );
  });

  constructor() {
    const id = setInterval(() => this.now.set(Date.now()), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(id));

    effect((onCleanup) => {
      const to = this.total();
      const from = untracked(this.shownTotal);
      if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) {
        this.shownTotal.set(to);
        return;
      }
      const start = performance.now();
      const step = (t: number) => {
        const p = Math.min(1, (t - start) / 600);
        this.shownTotal.set(Math.round(from + (to - from) * (1 - (1 - p) ** 3)));
        if (p < 1) frame = requestAnimationFrame(step);
      };
      let frame = requestAnimationFrame(step);
      onCleanup(() => cancelAnimationFrame(frame));
    });

    // Already paid (back button, second tab): show the order instead.
    effect(() => {
      const b = this.b();
      if (b?.status === 'CONFIRMED' && b.orderId) {
        void this.router.navigate(['/orders', b.orderId], { replaceUrl: true });
      }
    });
  }

  /**
   * The highlight slides between the cards with a View Transition. appRef.tick() renders
   * the change inside the callback, so the browser can snapshot before and after.
   */
  protected pickMethod(method: PaymentMethod): void {
    const update = () => {
      this.f.method().value.set(method);
      this.appRef.tick();
    };
    if (!document.startViewTransition) return update();
    document.startViewTransition({ update, types: ['same-page'] });
  }

  protected onCardInput(e: Event): void {
    const el = e.target as HTMLInputElement;
    el.value = formatCardNumber(el.value);
    this.f.cardNumber().value.set(el.value);
  }

  protected async onSubmit(e: Event): Promise<void> {
    e.preventDefault();
    const b = this.b();
    if (!b) return;
    await submit(this.f, async () => {
      this.declined.set(false);
      const v = this.model();
      try {
        const order = await firstValueFrom(
          this.http.post<DataEnvelope<OrderDto>>(`${API}/orders`, {
            bookingId: b.id,
            buyer: { fullName: v.fullName.trim(), email: v.email.trim(), phone: v.phone.trim() },
            voucherCode: this.applied()?.code,
          }),
        );
        this.payKey ??= crypto.randomUUID();
        const paid = await firstValueFrom(
          this.http.post<DataEnvelope<OrderDto>>(
            `${API}/orders/${order.data.id}/payment`,
            {
              method: v.method,
              ...(v.method === 'CARD' ? { cardLast4: cardLast4(v.cardNumber) } : {}),
            },
            { headers: { 'Idempotency-Key': this.payKey } },
          ),
        );
        this.payKey = null;
        this.toasts.show('Thanh toán thành công. Vé của bạn đã sẵn sàng!', 'success');
        void this.router.navigate(['/orders', paid.data.id], { replaceUrl: true });
        return undefined;
      } catch (error) {
        if (error instanceof HttpErrorResponse && error.status > 0) this.payKey = null;
        const code = errorCode(error);
        if (code === 'PAYMENT_DECLINED') {
          this.declined.set(true);
        } else if (code === 'VOUCHER_INVALID') {
          // Someone took the last use (or it expired) since it was picked: drop it, keep the seats.
          this.applied.set(null);
          this.voucherError.set(PROBLEMS[voucherProblemOf(error) ?? 'NOT_FOUND']);
          this.vouchers.reload();
          this.toasts.show(
            'Mã giảm giá vừa không còn dùng được. Đã bỏ mã, bạn chưa bị trừ tiền.',
            'error',
          );
        } else if (code === 'VALIDATION_ERROR') {
          const fields = fieldErrorsOf(error);
          this.toasts.show(errorMessage(error), 'error');
          return BUYER_FIELDS.filter((k) => fields[`buyer.${k}`]).map((k) => ({
            kind: 'server',
            message: fields[`buyer.${k}`],
            fieldTree: this.f[k],
          }));
        } else if (
          code === 'BOOKING_EXPIRED' ||
          code === 'BOOKING_NOT_ACTIVE' ||
          code === 'ORDER_NOT_PENDING'
        ) {
          this.booking.reload();
        } else {
          this.toasts.show(errorMessage(error), 'error');
        }
        return undefined;
      }
    });
  }

  protected pickVoucher(v: VoucherDto): void {
    this.voucherError.set(null);
    this.applied.set(this.applied()?.code === v.code ? null : v);
  }

  protected async applyCode(input: HTMLInputElement): Promise<void> {
    const code = input.value.trim();
    if (!code || this.checking()) return;
    this.checking.set(true);
    this.voucherError.set(null);
    try {
      const res = await firstValueFrom(
        this.http.get<DataEnvelope<VoucherDto>>(
          `${API}/bookings/${this.bookingId()}/vouchers/${encodeURIComponent(code)}`,
        ),
      );
      this.applied.set(res.data);
      input.value = '';
    } catch (error) {
      const problem = voucherProblemOf(error);
      this.voucherError.set(problem ? PROBLEMS[problem] : errorMessage(error));
      input.animate(SHAKE, { duration: 360, easing: 'ease-out' });
    } finally {
      this.checking.set(false);
    }
  }

  protected valueLabel(v: VoucherDto): string {
    return v.kind === 'PERCENT' ? `${v.value}%` : k(v.value);
  }

  /** Conditions for a usable voucher, or what stops it. */
  protected voucherNote(v: VoucherDto): string {
    if (v.problem === 'MIN_SUBTOTAL') return `Cần đơn từ ${formatVnd(v.minSubtotal)}`;
    if (v.problem) return PROBLEMS[v.problem];
    const end = new Date(v.endsAt).toLocaleDateString('vi-VN', {
      day: '2-digit',
      month: '2-digit',
    });
    return [
      v.maxDiscount && `Tối đa ${k(v.maxDiscount)}`,
      v.minSubtotal && `Đơn từ ${k(v.minSubtotal)}`,
      `HSD ${end}`,
    ]
      .filter(Boolean)
      .join(' · ');
  }

  protected async cancelHold(): Promise<void> {
    const b = this.b();
    if (!b) return;
    this.releasing.set(true);
    try {
      await firstValueFrom(this.http.delete(`${API}/bookings/${b.id}`));
      this.toasts.show('Đã hủy giữ ghế.');
      void this.router.navigate(['/sessions', b.session.id, 'seats'], { replaceUrl: true });
    } catch (error) {
      this.toasts.show(errorMessage(error), 'error');
    } finally {
      this.releasing.set(false);
    }
  }

  protected readonly methods = METHODS;
  protected readonly err = fieldError;
  protected readonly errorMessage = errorMessage;
  protected readonly formatCountdown = formatCountdown;
  protected readonly formatDateLong = formatDateLong;
  protected readonly formatTime = formatTime;
  protected readonly formatVnd = formatVnd;
}

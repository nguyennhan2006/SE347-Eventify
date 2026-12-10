import type { PaymentMethod } from '@eventify/contracts';
import { CreditCard, QrCode, Wallet, type LucideIcon } from 'lucide-react';
import { m as motionM } from 'motion/react';
import { useId } from 'react';
import { cn } from '@/lib/cn';
import { TRANSITION } from '@/lib/motion';

const METHODS: {
  value: PaymentMethod;
  label: string;
  note: string;
  icon: LucideIcon;
  tint: string;
}[] = [
  {
    value: 'CARD',
    label: 'Thẻ ngân hàng',
    note: 'Visa, Mastercard, JCB',
    icon: CreditCard,
    tint: 'var(--palette-7)',
  },
  {
    value: 'MOMO',
    label: 'Ví MoMo',
    note: 'Xác nhận trên ứng dụng',
    icon: Wallet,
    tint: '#ec4899',
  },
  {
    value: 'VNPAY',
    label: 'VNPAY QR',
    note: 'Quét mã bằng app ngân hàng',
    icon: QrCode,
    tint: '#38bdf8',
  },
];

/** Radio cards for the (mock) payment methods. */
export function PaymentMethods({
  value,
  onChange,
  name,
}: {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  name: string;
}) {
  const highlightId = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Phương thức thanh toán"
      className="grid gap-3 sm:grid-cols-3"
    >
      {METHODS.map((m) => {
        const checked = value === m.value;
        return (
          <label
            key={m.value}
            className={cn(
              'relative isolate flex cursor-pointer flex-col gap-2 rounded-2xl border bg-surface-2 p-4 transition-[border-color,scale] duration-150 active:scale-[0.98] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-primary-soft',
              checked ? 'border-transparent' : 'border-line hover:border-line-strong',
            )}
          >
            {/* The highlight slides between cards instead of blinking off and on. */}
            {checked && (
              <motionM.span
                layoutId={highlightId}
                transition={TRANSITION.layout}
                className="absolute -inset-px -z-10 rounded-2xl border border-primary bg-primary/10"
                aria-hidden
              />
            )}
            <input
              type="radio"
              name={name}
              value={m.value}
              checked={checked}
              onChange={() => onChange(m.value)}
              className="sr-only"
            />
            <span className="flex items-center justify-between">
              <span
                className="grid size-9 place-items-center rounded-xl"
                style={{
                  background: `color-mix(in oklab, ${m.tint} 15%, transparent)`,
                  color: m.tint,
                }}
              >
                <m.icon className="size-5" aria-hidden />
              </span>
              <span
                className={cn(
                  'size-4 rounded-full border-2 transition-all duration-200',
                  checked
                    ? 'border-primary bg-primary ring-2 ring-primary/30 ring-offset-2 ring-offset-surface'
                    : 'border-line-strong',
                )}
                aria-hidden
              />
            </span>
            <span className="text-sm font-semibold">{m.label}</span>
            <span className="text-xs text-muted">{m.note}</span>
          </label>
        );
      })}
    </div>
  );
}

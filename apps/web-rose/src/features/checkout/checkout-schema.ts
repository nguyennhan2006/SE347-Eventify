import { z } from 'zod';

export const PHONE_PATTERN = /^(0|\+84)\d{9}$/;

/** Mirrors the API's buyer validation, so most mistakes are caught before a request. */
export const checkoutSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Họ tên cần ít nhất 2 ký tự.')
      .max(100, 'Họ tên tối đa 100 ký tự.'),
    email: z.email('Email không hợp lệ.'),
    phone: z
      .string()
      .trim()
      .regex(PHONE_PATTERN, 'Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84.'),
    method: z.enum(['CARD', 'MOMO', 'VNPAY']),
    cardNumber: z.string(),
  })
  .refine((v) => v.method !== 'CARD' || /^\d{16}$/.test(v.cardNumber.replace(/\s/g, '')), {
    path: ['cardNumber'],
    message: 'Số thẻ gồm 16 chữ số.',
  });

export type CheckoutValues = z.infer<typeof checkoutSchema>;

/** "4242424242424242" -> "4242 4242 4242 4242" while typing. */
export function formatCardNumber(raw: string): string {
  return raw
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** Only the last 4 digits ever leave the browser (mock gateway). */
export const cardLast4 = (cardNumber: string): string => cardNumber.replace(/\D/g, '').slice(-4);

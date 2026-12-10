import { HttpErrorResponse } from '@angular/common/http';
import type { ApiErrorBody, ErrorCode, VoucherProblem } from '@eventify/contracts';

/** Same-origin in dev (proxy.conf.json), so the HttpOnly auth cookie is sent as is. */
export const API = '/api/v1';

/** Query params without empty values, so the URL the API sees stays clean. */
export function cleanParams(query: object): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== '') out[key] = value as string | number;
  }
  return out;
}

const MESSAGES: Record<ErrorCode | 'NETWORK_ERROR', string> = {
  VALIDATION_ERROR: 'Thông tin chưa hợp lệ, vui lòng kiểm tra lại.',
  UNAUTHORIZED: 'Vui lòng đăng nhập để tiếp tục.',
  FORBIDDEN: 'Bạn không có quyền thực hiện thao tác này.',
  NOT_FOUND: 'Không tìm thấy nội dung bạn cần.',
  EMAIL_TAKEN: 'Email này đã được đăng ký.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  SESSION_NOT_ON_SALE: 'Suất diễn này hiện không mở bán.',
  SEAT_LIMIT_EXCEEDED: 'Bạn đã chọn quá số ghế cho phép trong một lần đặt.',
  SEAT_UNAVAILABLE: 'Một số ghế vừa được người khác giữ. Vui lòng chọn ghế khác.',
  BOOKING_EXPIRED: 'Thời gian giữ ghế đã hết. Vui lòng chọn lại ghế.',
  BOOKING_NOT_ACTIVE: 'Lượt giữ ghế này không còn hiệu lực.',
  ORDER_NOT_PENDING: 'Đơn hàng này đã được xử lý.',
  PAYMENT_DECLINED: 'Thanh toán bị từ chối. Hãy thử thẻ hoặc phương thức khác.',
  TICKET_NOT_VALID: 'Vé không hợp lệ hoặc đã được sử dụng.',
  VOUCHER_INVALID: 'Mã giảm giá không dùng được cho đơn này.',
  INTERNAL_ERROR: 'Hệ thống đang gặp sự cố, vui lòng thử lại sau.',
  NETWORK_ERROR: 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.',
};

/** Vietnamese message for any error; raw server text is never shown. */
export function errorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return MESSAGES.NETWORK_ERROR;
    const code = (error.error as Partial<ApiErrorBody> | null)?.error?.code;
    if (code && code in MESSAGES) return MESSAGES[code];
  }
  return MESSAGES.INTERNAL_ERROR;
}

/** The API's error code, or undefined for network errors and non-API failures. */
export function errorCode(error: unknown): ErrorCode | undefined {
  return error instanceof HttpErrorResponse
    ? (error.error as Partial<ApiErrorBody> | null)?.error?.code
    : undefined;
}

/** Seat ids from a SEAT_UNAVAILABLE error. */
export function seatIdsOf(error: unknown): string[] {
  const ids = (error as HttpErrorResponse).error?.error?.details?.seatIds;
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : [];
}

/** Why a voucher was refused, from a VOUCHER_INVALID error. */
export function voucherProblemOf(error: unknown): VoucherProblem | undefined {
  return errorCode(error) === 'VOUCHER_INVALID'
    ? (error as HttpErrorResponse).error.error.details?.problem
    : undefined;
}

/** Field errors from a VALIDATION_ERROR, keyed by dotted path ("buyer.email"). */
export function fieldErrorsOf(error: unknown): Record<string, string> {
  const fields = (error as HttpErrorResponse).error?.error?.details?.fields;
  const out: Record<string, string> = {};
  if (fields && typeof fields === 'object') {
    for (const [key, value] of Object.entries(fields)) {
      const first: unknown = Array.isArray(value) ? value[0] : value;
      if (typeof first === 'string') out[key] = first;
    }
  }
  return out;
}

/** Only same-site paths are allowed as redirect targets (no open redirect). */
export function safeNext(raw: string | null | undefined, fallback = '/'): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\'))
    return fallback;
  return raw;
}

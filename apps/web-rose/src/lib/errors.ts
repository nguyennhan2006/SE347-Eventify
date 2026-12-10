import { isApiError, type ClientErrorCode } from './api';

const MESSAGES: Record<ClientErrorCode, string> = {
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
  VOUCHER_INVALID: 'Mã giảm giá không dùng được cho đơn này.',
  PAYMENT_DECLINED: 'Thanh toán bị từ chối. Hãy thử thẻ hoặc phương thức khác.',
  TICKET_NOT_VALID: 'Vé không hợp lệ hoặc đã được sử dụng.',
  INTERNAL_ERROR: 'Hệ thống đang gặp sự cố, vui lòng thử lại sau.',
  NETWORK_ERROR: 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.',
};

/** Vietnamese message for any thrown value; raw server text is never shown. */
export function errorMessage(error: unknown): string {
  if (isApiError(error)) return MESSAGES[error.code] ?? MESSAGES.INTERNAL_ERROR;
  return MESSAGES.INTERNAL_ERROR;
}

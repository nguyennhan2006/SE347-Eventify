import { HttpException, HttpStatus } from '@nestjs/common';
import type { ApiErrorBody, ErrorCode } from '@eventify/contracts';

/** Every business error leaves the API as `{ error: { code, message, details? } }`. */
export class AppException extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: ErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    const body: ApiErrorBody = { error: { code, message, ...(details ? { details } : {}) } };
    super(body, status);
  }
}

export const notFound = (what: string) =>
  new AppException(HttpStatus.NOT_FOUND, 'NOT_FOUND', `${what} not found`);

export const unauthorized = (message = 'Authentication required') =>
  new AppException(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', message);

export const forbidden = (message = 'You do not have access to this resource') =>
  new AppException(HttpStatus.FORBIDDEN, 'FORBIDDEN', message);

import { HttpStatus, type ValidationError } from '@nestjs/common';
import { AppException } from './app.exception';

/** Flattens class-validator errors into `{ "buyer.email": ["email must be an email"] }`. */
export function flattenValidationErrors(
  errors: ValidationError[],
  parent = '',
): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const err of errors) {
    const path = parent ? `${parent}.${err.property}` : err.property;
    if (err.constraints) out[path] = Object.values(err.constraints);
    if (err.children?.length) Object.assign(out, flattenValidationErrors(err.children, path));
  }
  return out;
}

export const validationExceptionFactory = (errors: ValidationError[]) =>
  new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', 'Request validation failed', {
    fields: flattenValidationErrors(errors),
  });

import type { FieldTree } from '@angular/forms/signals';

/** Phone numbers the API accepts. */
export const PHONE_PATTERN = /^(0|\+84)\d{9}$/;

/** First error message of a Signal Forms field, once the user has left it (or submitted). */
export function fieldError(field: FieldTree<unknown>): string | undefined {
  const state = field();
  return state.touched() ? state.errors()[0]?.message : undefined;
}

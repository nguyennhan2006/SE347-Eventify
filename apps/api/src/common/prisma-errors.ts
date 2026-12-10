import { Prisma } from '@prisma/client';

export const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002';

/** Deadlock or serialization failure: the transaction can simply be retried. */
export function isWriteConflict(err: unknown): boolean {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') return true;
  return err instanceof Error && /deadlock detected|could not serialize/i.test(err.message);
}

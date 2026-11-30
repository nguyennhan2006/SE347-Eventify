import { randomBytes, randomInt } from 'node:crypto';

/** No 0/O/1/I so codes survive being read aloud at the door. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Human-friendly order code, e.g. "EVF-7KQ2M9XA". */
export function newOrderCode(): string {
  let code = '';
  for (let i = 0; i < 8; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `EVF-${code}`;
}

/** Unguessable ticket code (96 bits) encoded in the QR. */
export function newTicketCode(): string {
  return randomBytes(12).toString('base64url');
}

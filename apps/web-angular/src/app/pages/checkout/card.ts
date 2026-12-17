/** "4242424242424242" -> "4242 4242 4242 4242" while typing. */
export function formatCardNumber(raw: string): string {
  return raw
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');
}

/** Only the last 4 digits ever leave the browser (mock gateway). */
export const cardLast4 = (cardNumber: string): string => cardNumber.replace(/\D/g, '').slice(-4);

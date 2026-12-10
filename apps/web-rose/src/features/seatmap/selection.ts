import type { SeatDto, SeatMapLayoutDto, TicketTypeDto } from '@eventify/contracts';

/** A seat the current user may pick: free, or already held by their own booking. */
export const isSelectable = (seat: Pick<SeatDto, 'status' | 'heldByMe'>): boolean =>
  seat.status === 'AVAILABLE' || seat.heldByMe;

/** "Khu trung tâm" for section code "C" (falls back to the code). */
export const sectionNameOf = (layout: Pick<SeatMapLayoutDto, 'sections'>, code: string): string =>
  layout.sections.find((s) => s.code === code)?.name ?? code;

/** "Khu trung tâm · A12": seat labels from the API are only the row+number code. */
export const seatTitle = (
  seat: Pick<SeatDto, 'section' | 'label'>,
  layout: Pick<SeatMapLayoutDto, 'sections'>,
): string => `${sectionNameOf(layout, seat.section)} · ${seat.label}`;

export type ToggleResult = 'added' | 'removed' | 'limit';

/** Add or remove one seat, refusing to go past `max` seats. Never mutates `selected`. */
export function toggleSeat(
  selected: readonly string[],
  seatId: string,
  max: number,
): { next: string[]; result: ToggleResult } {
  if (selected.includes(seatId)) {
    return { next: selected.filter((id) => id !== seatId), result: 'removed' };
  }
  if (selected.length >= max) return { next: [...selected], result: 'limit' };
  return { next: [...selected, seatId], result: 'added' };
}

/**
 * Drop seats that stopped being selectable (someone else held or bought them while
 * this user was choosing). Returns the seats that were lost so the UI can say so.
 */
export function pruneSelection(
  selected: readonly string[],
  selectable: ReadonlySet<string>,
): { next: string[]; lost: string[] } {
  const next: string[] = [];
  const lost: string[] = [];
  for (const id of selected) (selectable.has(id) ? next : lost).push(id);
  return { next, lost };
}

/** True when both lists hold the same seats, in any order. */
export function sameSeats(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((id) => set.has(id));
}

export interface SelectionLine {
  seat: SeatDto;
  ticketType: TicketTypeDto;
}

export interface SelectionSummary {
  lines: SelectionLine[];
  subtotal: number;
  serviceFee: number;
  total: number;
}

/** Price breakdown for the sidebar, sorted the way seats read on a ticket. */
export function summarize(
  selected: readonly string[],
  seats: readonly SeatDto[],
  ticketTypes: readonly TicketTypeDto[],
  serviceFeePerTicket: number,
): SelectionSummary {
  const byId = new Map(seats.map((s) => [s.id, s]));
  const types = new Map(ticketTypes.map((t) => [t.id, t]));
  const lines: SelectionLine[] = [];
  for (const id of selected) {
    const seat = byId.get(id);
    const ticketType = seat && types.get(seat.ticketTypeId);
    if (seat && ticketType) lines.push({ seat, ticketType });
  }
  lines.sort(
    (a, b) =>
      a.seat.section.localeCompare(b.seat.section) ||
      a.seat.row.localeCompare(b.seat.row) ||
      a.seat.number - b.seat.number,
  );
  const subtotal = lines.reduce((sum, l) => sum + l.ticketType.price, 0);
  const serviceFee = lines.length * serviceFeePerTicket;
  return { lines, subtotal, serviceFee, total: subtotal + serviceFee };
}

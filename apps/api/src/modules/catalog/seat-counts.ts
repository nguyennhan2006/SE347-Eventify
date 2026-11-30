import { availableSeatWhere } from '../../common/booking-rules';
import type { PrismaService } from '../../database/prisma.service';

export interface SeatCounts {
  /** Key: sessionId */
  available: Map<string, number>;
  capacity: Map<string, number>;
  /** Key: `${sessionId}|${ticketTypeId}` */
  availableByType: Map<string, number>;
  capacityByType: Map<string, number>;
}

/** Two GROUP BY queries give availability for any number of sessions. */
export async function countSeats(
  prisma: PrismaService,
  sessionIds: string[],
  now: Date,
): Promise<SeatCounts> {
  const counts: SeatCounts = {
    available: new Map(),
    capacity: new Map(),
    availableByType: new Map(),
    capacityByType: new Map(),
  };
  if (sessionIds.length === 0) return counts;

  const [available, all] = await Promise.all([
    prisma.sessionSeat.groupBy({
      by: ['sessionId', 'ticketTypeId'],
      where: { sessionId: { in: sessionIds }, ...availableSeatWhere(now) },
      _count: { _all: true },
    }),
    prisma.sessionSeat.groupBy({
      by: ['sessionId', 'ticketTypeId'],
      where: { sessionId: { in: sessionIds } },
      _count: { _all: true },
    }),
  ]);

  const add = (map: Map<string, number>, key: string, n: number) =>
    map.set(key, (map.get(key) ?? 0) + n);
  for (const row of available) {
    add(counts.available, row.sessionId, row._count._all);
    add(counts.availableByType, `${row.sessionId}|${row.ticketTypeId}`, row._count._all);
  }
  for (const row of all) {
    add(counts.capacity, row.sessionId, row._count._all);
    add(counts.capacityByType, `${row.sessionId}|${row.ticketTypeId}`, row._count._all);
  }
  return counts;
}

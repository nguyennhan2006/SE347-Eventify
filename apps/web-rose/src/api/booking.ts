import type {
  BookingDto,
  CreateBookingRequest,
  CreateOrderRequest,
  DataEnvelope,
  OrderDto,
  PayOrderRequest,
  SeatMapDto,
  TicketDto,
} from '@eventify/contracts';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export const bookingKeys = {
  seatMap: (sessionId: string) => ['seat-map', sessionId] as const,
  booking: (id: string) => ['booking', id] as const,
  order: (id: string) => ['order', id] as const,
  tickets: ['my-tickets'] as const,
  ticket: (code: string) => ['my-ticket', code] as const,
};

/** Seat availability changes while the user looks at it, so poll every 10 s. */
export const SEAT_MAP_POLL_MS = 10_000;

export const useSeatMap = (sessionId: string) =>
  useQuery({
    queryKey: bookingKeys.seatMap(sessionId),
    queryFn: ({ signal }) =>
      api<DataEnvelope<SeatMapDto>>(`/sessions/${sessionId}/seats`, { signal }).then((r) => r.data),
    refetchInterval: SEAT_MAP_POLL_MS,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

export function useHoldSeats() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateBookingRequest) =>
      api<DataEnvelope<BookingDto>>('/bookings', { method: 'POST', body }).then((r) => r.data),
    onSuccess: (booking) => qc.setQueryData(bookingKeys.booking(booking.id), booking),
    onSettled: (_data, _error, body) =>
      qc.invalidateQueries({ queryKey: bookingKeys.seatMap(body.sessionId) }),
  });
}

export const useBooking = (id: string) =>
  useQuery({
    queryKey: bookingKeys.booking(id),
    queryFn: ({ signal }) =>
      api<DataEnvelope<BookingDto>>(`/bookings/${id}`, { signal }).then((r) => r.data),
    staleTime: 0,
  });

export function useReleaseBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (booking: BookingDto) => api<void>(`/bookings/${booking.id}`, { method: 'DELETE' }),
    onSuccess: (_data, booking) => {
      qc.removeQueries({ queryKey: bookingKeys.booking(booking.id) });
      return qc.invalidateQueries({ queryKey: bookingKeys.seatMap(booking.session.id) });
    },
  });
}

export const useCreateOrder = () =>
  useMutation({
    mutationFn: (body: CreateOrderRequest) =>
      api<DataEnvelope<OrderDto>>('/orders', { method: 'POST', body }).then((r) => r.data),
  });

export function usePayOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      orderId,
      idempotencyKey,
      ...body
    }: PayOrderRequest & { orderId: string; idempotencyKey: string }) =>
      api<DataEnvelope<OrderDto>>(`/orders/${orderId}/payment`, {
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }).then((r) => r.data),
    onSuccess: (order) => {
      qc.setQueryData(bookingKeys.order(order.id), order);
      void qc.invalidateQueries({ queryKey: bookingKeys.tickets });
      void qc.invalidateQueries({ queryKey: bookingKeys.booking(order.bookingId) });
    },
  });
}

export const useOrder = (id: string) =>
  useQuery({
    queryKey: bookingKeys.order(id),
    queryFn: ({ signal }) =>
      api<DataEnvelope<OrderDto>>(`/orders/${id}`, { signal }).then((r) => r.data),
  });

export const useMyTickets = () =>
  useQuery({
    queryKey: bookingKeys.tickets,
    queryFn: ({ signal }) =>
      api<DataEnvelope<TicketDto[]>>('/me/tickets', { signal }).then((r) => r.data),
  });

export const useMyTicket = (code: string) =>
  useQuery({
    queryKey: bookingKeys.ticket(code),
    queryFn: ({ signal }) =>
      api<DataEnvelope<TicketDto>>(`/me/tickets/${encodeURIComponent(code)}`, { signal }).then(
        (r) => r.data,
      ),
  });

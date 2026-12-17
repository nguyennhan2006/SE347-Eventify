/**
 * Eventify API contract (v1).
 *
 * Type-only module shared by apps/web and apps/api through tsconfig `paths`.
 * Always import it with `import type` so nothing is emitted at runtime.
 * Money is an integer amount in VND. Dates are ISO-8601 strings in UTC.
 */

// ---------- Envelopes & errors ----------

export interface DataEnvelope<T> {
  data: T;
}

export interface PageMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  data: T[];
  meta: PageMeta;
}

export type ErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'SESSION_NOT_ON_SALE'
  | 'SEAT_LIMIT_EXCEEDED'
  | 'SEAT_UNAVAILABLE'
  | 'BOOKING_EXPIRED'
  | 'BOOKING_NOT_ACTIVE'
  | 'ORDER_NOT_PENDING'
  | 'PAYMENT_DECLINED'
  | 'TICKET_NOT_VALID'
  | 'VOUCHER_INVALID'
  | 'INTERNAL_ERROR';

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: Record<string, unknown>;
  };
}

// ---------- Auth ----------

export type Role = 'ATTENDEE' | 'ORGANIZER' | 'ADMIN';

export interface UserDto {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: Role;
}

export interface RegisterRequest {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

// ---------- Catalog ----------

export interface CategoryDto {
  id: string;
  slug: string;
  name: string;
  eventCount: number;
}

export interface VenueDto {
  id: string;
  name: string;
  address: string;
  city: string;
}

export interface EventRefDto {
  id: string;
  slug: string;
  title: string;
  coverImageUrl: string | null;
  accentHue: number;
}

export interface EventSummaryDto extends EventRefDto {
  subtitle: string | null;
  category: { slug: string; name: string };
  venueName: string | null;
  city: string | null;
  nextSessionAt: string | null;
  sessionCount: number;
  priceFrom: number | null;
  currency: 'VND';
  seatsLeft: number;
  capacity: number;
  tags: string[];
}

export type EventSort = 'date' | 'price-asc' | 'price-desc' | 'popular';

export interface ListEventsQuery {
  q?: string;
  category?: string;
  city?: string;
  from?: string;
  to?: string;
  sort?: EventSort;
  page?: number;
  pageSize?: number;
}

export interface TicketTypeDto {
  id: string;
  name: string;
  price: number;
  color: string;
  description: string | null;
  remaining: number;
  total: number;
}

export interface SessionDto {
  id: string;
  startsAt: string;
  endsAt: string | null;
  doorsOpenAt: string | null;
  /** null: already on sale. */
  saleStartsAt: string | null;
  venue: VenueDto;
  ticketTypes: TicketTypeDto[];
  seatsLeft: number;
  capacity: number;
  onSale: boolean;
}

export interface EventDetailDto extends EventSummaryDto {
  description: string;
  organizerName: string;
  ageLimit: number | null;
  durationMinutes: number | null;
  sessions: SessionDto[];
  /** Headliners first. */
  lineup: LineupEntryDto[];
}

// ---------- Artists ----------

export interface ArtistRefDto {
  id: string;
  slug: string;
  name: string;
  genre: string;
  role: string;
  imageUrl: string;
  accentHue: number;
}

export interface ArtistSummaryDto extends ArtistRefDto {
  /** Published events with sessions still to come, where the artist is already announced. */
  upcomingCount: number;
  followerCount: number;
}

export interface ArtistDetailDto extends ArtistSummaryDto {
  bio: string;
  highlights: string[];
  songs: string[];
}

export type LineupRole = 'HEADLINER' | 'FEATURED' | 'GUEST' | 'OPENING' | 'SPECIAL_GUEST';

export interface LineupEntryDto {
  role: LineupRole;
  /** Set while the artist is still a secret, or once announced on a schedule. */
  revealAt: string | null;
  /** Null until revealAt: the server keeps the name back, so it cannot leak from the page. */
  artist: ArtistRefDto | null;
}

// ---------- Seat map ----------

export type SeatStatus = 'AVAILABLE' | 'HELD' | 'SOLD' | 'BLOCKED';

export interface SeatDto {
  /** SessionSeat id: the id used when holding seats. */
  id: string;
  section: string;
  row: string;
  number: number;
  label: string;
  x: number;
  y: number;
  rotation: number;
  ticketTypeId: string;
  status: SeatStatus;
  /** True when the seat is held by the current user's active booking. */
  heldByMe: boolean;
}

export interface SeatMapLayoutDto {
  width: number;
  height: number;
  stage: { x: number; y: number; width: number; height: number; label: string };
  sections: { code: string; name: string; labelX: number; labelY: number }[];
}

export interface SeatMapDto {
  session: {
    id: string;
    startsAt: string;
    doorsOpenAt: string | null;
    onSale: boolean;
    event: EventRefDto;
    venue: VenueDto;
  };
  layout: SeatMapLayoutDto;
  ticketTypes: TicketTypeDto[];
  seats: SeatDto[];
  maxSeatsPerBooking: number;
  holdMinutes: number;
  serviceFeePerTicket: number;
  activeBookingId: string | null;
}

// ---------- Booking (seat hold) ----------

export type BookingStatus = 'HELD' | 'CONFIRMED' | 'EXPIRED' | 'CANCELLED';

export interface CreateBookingRequest {
  sessionId: string;
  seatIds: string[];
}

export interface BookingItemDto {
  sessionSeatId: string;
  seatLabel: string;
  section: string;
  sectionName: string;
  row: string;
  number: number;
  ticketTypeName: string;
  ticketTypeColor: string;
  unitPrice: number;
}

export interface SessionRefDto {
  id: string;
  startsAt: string;
  doorsOpenAt: string | null;
  venue: VenueDto;
}

export interface BookingDto {
  id: string;
  status: BookingStatus;
  expiresAt: string;
  /** Sum of seat prices. */
  subtotal: number;
  /** Per-ticket service fee x number of seats (same rule the order uses). */
  serviceFee: number;
  totalAmount: number;
  currency: 'VND';
  items: BookingItemDto[];
  event: EventRefDto;
  session: SessionRefDto;
  orderId: string | null;
}

// ---------- Orders & payment ----------

export interface BuyerInfo {
  fullName: string;
  email: string;
  phone: string;
}

export interface CreateOrderRequest {
  bookingId: string;
  buyer: BuyerInfo;
  /** Case-insensitive. Omit to order without a voucher (or to remove one). */
  voucherCode?: string;
}

/** Why a voucher cannot be used. VOUCHER_INVALID errors carry it in details.problem. */
export type VoucherProblem =
  'NOT_FOUND' | 'EXPIRED' | 'OTHER_EVENT' | 'SOLD_OUT' | 'ALREADY_USED' | 'MIN_SUBTOTAL';

export interface VoucherDto {
  code: string;
  title: string;
  kind: 'PERCENT' | 'FIXED';
  /** Percent (1-100) or VND, depending on kind. */
  value: number;
  maxDiscount: number | null;
  minSubtotal: number;
  endsAt: string;
  /** Uses left for everyone. */
  remaining: number;
  /** VND this voucher takes off the booking it was checked against. */
  discount: number;
  problem: VoucherProblem | null;
}

export type PaymentMethod = 'CARD' | 'MOMO' | 'VNPAY';

export interface PayOrderRequest {
  method: PaymentMethod;
  /** Mock card: last 4 digits only. "0002" is always declined. */
  cardLast4?: string;
}

export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED';

export interface OrderItemDto {
  sessionSeatId: string;
  seatLabel: string;
  ticketTypeName: string;
  unitPrice: number;
}

export interface OrderDto {
  id: string;
  code: string;
  status: OrderStatus;
  subtotal: number;
  serviceFee: number;
  discount: number;
  voucherCode: string | null;
  totalAmount: number;
  currency: 'VND';
  buyer: BuyerInfo;
  createdAt: string;
  paidAt: string | null;
  bookingId: string;
  bookingExpiresAt: string;
  items: OrderItemDto[];
  tickets: TicketDto[];
  event: EventRefDto;
  session: SessionRefDto;
}

// ---------- Timeline ----------

/** Why a session is on the user's timeline; a session takes the first that applies. */
export type TimelineRelation = 'TICKET' | 'HOLD' | 'FAVORITE';
export type SessionStage = 'SALE_SOON' | 'ON_SALE' | 'DOORS_OPEN' | 'LIVE' | 'ENDED';
export type MilestoneKind =
  'LINEUP_REVEAL' | 'SALE_OPENS' | 'HOLD_EXPIRES' | 'DOORS_OPEN' | 'STARTS' | 'ENDS';

export interface TimelineItemDto {
  event: EventRefDto;
  session: SessionRefDto;
  relation: TimelineRelation;
  /** The user follows this event (the heart) or one of its announced artists. */
  favorite: boolean;
  ticketCount: number;
  /** Active seat hold, with the checkout to finish it. */
  hold: { bookingId: string; seats: number; expiresAt: string } | null;
  stage: SessionStage;
  /** When a ticket holder is busy: from doors (or start) to the end. */
  busyFrom: string;
  busyUntil: string;
  milestones: { kind: MilestoneKind; at: string }[];
  /** HARD: two sessions you are going to overlap. SOFT: one you follow overlaps one you are going to. */
  conflicts: { sessionId: string; severity: 'HARD' | 'SOFT' }[];
}

// ---------- Tickets ----------

export type TicketStatus = 'VALID' | 'USED' | 'CANCELLED';

export interface TicketDto {
  id: string;
  code: string;
  status: TicketStatus;
  seatLabel: string;
  sectionName: string;
  ticketTypeName: string;
  ticketTypeColor: string;
  price: number;
  orderCode: string;
  issuedAt: string;
  checkedInAt: string | null;
  event: EventRefDto;
  session: SessionRefDto;
}

export interface CheckInRequest {
  code: string;
}

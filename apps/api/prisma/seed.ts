/**
 * Demo data for local development: `npm run prisma:seed`.
 * Wipes every table, then creates users, venues, events and sessions.
 * Session dates are relative to "today" so the demo never goes stale.
 * Events, venues and organizers are fictional.
 */
import { PrismaClient, SeatStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { toSearchText } from '../src/common/search-text';
import { blackBoxStudio, concertHall, theatreFan, type GeneratedVenue } from './layouts';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Eventify@123';
const unsplash = (id: string) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1600&q=80`;

/** Deterministic PRNG so every seed run produces the same "pre-sold" seats. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A date `days` from today at hh:mm Vietnam time (UTC+7). */
function vnDate(days: number, hour: number, minute = 0): Date {
  const nowVn = new Date(Date.now() + 7 * 3600_000);
  return new Date(
    Date.UTC(
      nowVn.getUTCFullYear(),
      nowVn.getUTCMonth(),
      nowVn.getUTCDate() + days,
      hour - 7,
      minute,
    ),
  );
}

const TIERS = [
  { name: 'VIP', color: '#F43F5E', description: 'Hàng ghế đầu, tầm nhìn đẹp nhất, quà lưu niệm' },
  { name: 'Premium', color: '#F59E0B', description: 'Khu vực trung tâm, âm thanh cân bằng' },
  { name: 'Standard', color: '#22D3EE', description: 'Giá tốt, tầm nhìn bao quát sân khấu' },
] as const;

/** Share of seats already sold per tier, to make the map look alive. */
const SOLD_RATE = [0.45, 0.3, 0.18];

interface EventSeed {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  venue: 'theatre' | 'hall' | 'studio';
  hue: number;
  image: string;
  tags: string[];
  prices: [number, number, number];
  sessions: { days: number; hour: number; minute?: number }[];
  durationMinutes: number;
  ageLimit?: number;
  organizer: 'songnhac' | 'lightbox';
  description: string;
}

const EVENTS: EventSeed[] = [
  {
    slug: 'dem-nhac-anh-trang',
    title: 'Đêm Nhạc Ánh Trăng',
    subtitle: 'Live acoustic & pop ballad',
    category: 'am-nhac',
    venue: 'theatre',
    hue: 28,
    image: '1470229722913-7c0e2dbbafd3',
    tags: ['acoustic', 'ballad', 'live band'],
    prices: [1_500_000, 950_000, 550_000],
    sessions: [
      { days: 12, hour: 20 },
      { days: 13, hour: 20 },
    ],
    durationMinutes: 150,
    organizer: 'songnhac',
    description:
      'Một đêm nhạc mộc dưới ánh đèn vàng, nơi những bản ballad quen thuộc được phối lại cùng ban nhạc sống.\n\nChương trình gồm ba phần: mở màn acoustic, phần song ca với khán giả và phần kết với dàn dây. Khán giả hạng VIP được tặng poster có chữ ký.',
  },
  {
    slug: 'saigon-neon-festival-2027',
    title: 'Saigon Neon Festival 2027',
    subtitle: 'Pop · EDM · Visual show',
    category: 'le-hoi',
    venue: 'hall',
    hue: 300,
    image: '1514525253161-7a46d19cd819',
    tags: ['edm', 'pop', 'light show'],
    prices: [1_800_000, 1_100_000, 650_000],
    sessions: [{ days: 25, hour: 19, minute: 30 }],
    durationMinutes: 240,
    ageLimit: 16,
    organizer: 'lightbox',
    description:
      'Lễ hội âm nhạc và ánh sáng lớn nhất mùa xuân với sáu nghệ sĩ biểu diễn liên tục và màn trình diễn laser 360°.\n\nCửa mở sớm 90 phút để khán giả tham gia khu trải nghiệm ánh sáng và chụp ảnh.',
  },
  {
    slug: 'indie-night-nhung-ke-mong-mo',
    title: 'Indie Night: Những Kẻ Mộng Mơ',
    subtitle: 'Indie · Dream pop',
    category: 'am-nhac',
    venue: 'studio',
    hue: 220,
    image: '1516450360452-9312f5e86fc7',
    tags: ['indie', 'dream pop'],
    prices: [690_000, 450_000, 290_000],
    sessions: [
      { days: 6, hour: 20 },
      { days: 20, hour: 20 },
    ],
    durationMinutes: 120,
    organizer: 'lightbox',
    description:
      'Bốn ban nhạc indie trẻ cùng chia sẻ một sân khấu nhỏ, gần gũi đến mức bạn nghe được cả tiếng dây đàn.\n\nSau buổi diễn có phần giao lưu và ký tặng đĩa than phiên bản giới hạn.',
  },
  {
    slug: 'cuoi-xuyen-man-dem',
    title: 'Cười Xuyên Màn Đêm',
    subtitle: 'Stand-up comedy show',
    category: 'hai-doc-thoai',
    venue: 'studio',
    hue: 45,
    image: '1475721027785-f74eccf877e2',
    tags: ['stand-up', 'comedy'],
    prices: [550_000, 390_000, 250_000],
    sessions: [
      { days: 9, hour: 20, minute: 30 },
      { days: 16, hour: 20, minute: 30 },
    ],
    durationMinutes: 100,
    ageLimit: 18,
    organizer: 'songnhac',
    description:
      'Năm diễn viên hài độc thoại mang đến những câu chuyện đời thường được kể theo cách không ai ngờ tới.\n\nNội dung dành cho khán giả từ 18 tuổi. Vui lòng mang theo giấy tờ tùy thân khi vào cửa.',
  },
  {
    slug: 'giao-huong-mua-dong',
    title: 'Giao Hưởng Mùa Đông',
    subtitle: 'Dàn nhạc giao hưởng & hợp xướng',
    category: 'am-nhac',
    venue: 'hall',
    hue: 210,
    image: '1465847899084-d164df4dedc6',
    tags: ['classical', 'orchestra'],
    prices: [1_200_000, 800_000, 450_000],
    sessions: [
      { days: 18, hour: 19, minute: 30 },
      { days: 19, hour: 19, minute: 30 },
    ],
    durationMinutes: 130,
    organizer: 'songnhac',
    description:
      'Dàn nhạc 60 nhạc công và dàn hợp xướng 40 giọng trình diễn các tác phẩm kinh điển về mùa đông.\n\nĐề nghị khán giả có mặt trước giờ diễn 20 phút; cửa sẽ đóng khi chương trình bắt đầu.',
  },
  {
    slug: 'nguoi-la-tren-pho',
    title: 'Người Lạ Trên Phố',
    subtitle: 'Kịch nói hai màn',
    category: 'san-khau',
    venue: 'studio',
    hue: 350,
    image: '1503095396549-807759245b35',
    tags: ['kịch nói', 'drama'],
    prices: [450_000, 320_000, 220_000],
    sessions: [
      { days: 15, hour: 19, minute: 45 },
      { days: 22, hour: 19, minute: 45 },
      { days: 29, hour: 14 },
    ],
    durationMinutes: 140,
    ageLimit: 13,
    organizer: 'lightbox',
    description:
      'Một đêm mưa, năm người xa lạ trú chân dưới cùng một mái hiên và phát hiện họ có chung một bí mật.\n\nVở kịch hai màn, có nghỉ giải lao 15 phút.',
  },
  {
    slug: 'frontend-summit-vietnam-2027',
    title: 'Frontend Summit Vietnam 2027',
    subtitle: 'Hội thảo công nghệ web',
    category: 'hoi-thao',
    venue: 'hall',
    hue: 165,
    image: '1540575467063-178a50c2df87',
    tags: ['react', 'web', 'ux'],
    prices: [990_000, 690_000, 390_000],
    sessions: [{ days: 40, hour: 8, minute: 30 }],
    durationMinutes: 480,
    organizer: 'lightbox',
    description:
      'Một ngày với 12 bài nói về React, hiệu năng web, thiết kế hệ thống và trải nghiệm người dùng.\n\nVé VIP bao gồm bữa trưa và buổi workshop buổi chiều cùng diễn giả.',
  },
  {
    slug: 'lofi-rooftop-sessions',
    title: 'Lo-fi Rooftop Sessions',
    subtitle: 'Chill · Lo-fi · Jazz hop',
    category: 'am-nhac',
    venue: 'theatre',
    hue: 255,
    image: '1507676184212-d03ab07a01bf',
    tags: ['lo-fi', 'chill'],
    prices: [790_000, 520_000, 320_000],
    sessions: [{ days: 30, hour: 21 }],
    durationMinutes: 150,
    organizer: 'songnhac',
    description:
      'Những giai điệu lo-fi nhẹ nhàng cho một tối cuối tuần thong thả, kết hợp trình diễn hình ảnh trực tiếp.\n\nKhông gian được thiết kế để thư giãn: ánh sáng dịu, âm lượng vừa phải.',
  },
  {
    slug: 'dem-jazz-song-hong',
    title: 'Đêm Jazz Sông Hồng',
    subtitle: 'Saxophone & big band',
    category: 'am-nhac',
    venue: 'hall',
    hue: 38,
    image: '1415201364774-f6f0bb35f28f',
    tags: ['jazz', 'big band'],
    prices: [1_100_000, 750_000, 420_000],
    sessions: [{ days: 10, hour: 20 }],
    durationMinutes: 120,
    organizer: 'songnhac',
    description:
      'Big band 16 người cùng những nghệ sĩ saxophone hàng đầu mang tới các bản jazz kinh điển và sáng tác mới.',
  },
  {
    slug: 'electric-dreams-night',
    title: 'Electric Dreams Night',
    subtitle: 'Electronic · Techno',
    category: 'le-hoi',
    venue: 'theatre',
    hue: 275,
    image: '1506157786151-b8491531f063',
    tags: ['techno', 'electronic'],
    prices: [1_300_000, 850_000, 480_000],
    sessions: [{ days: 34, hour: 21, minute: 30 }],
    durationMinutes: 210,
    ageLimit: 18,
    organizer: 'lightbox',
    description:
      'Đêm nhạc điện tử với hệ thống âm thanh vòm và sân khấu LED cong, kéo dài tới tận khuya.',
  },
];

const CATEGORIES = [
  { slug: 'am-nhac', name: 'Âm nhạc' },
  { slug: 'le-hoi', name: 'Lễ hội' },
  { slug: 'san-khau', name: 'Sân khấu' },
  { slug: 'hai-doc-thoai', name: 'Hài độc thoại' },
  { slug: 'hoi-thao', name: 'Hội thảo' },
];

const VENUES: Record<
  EventSeed['venue'],
  { name: string; address: string; city: string; build: () => GeneratedVenue }
> = {
  theatre: {
    name: 'Nhà hát Ánh Trăng',
    address: '12 Nguyễn Thị Minh Khai, Quận 1',
    city: 'TP. Hồ Chí Minh',
    build: theatreFan,
  },
  hall: {
    name: 'Trung tâm Hội nghị Sông Hồng',
    address: '57 Phạm Hùng, Nam Từ Liêm',
    city: 'Hà Nội',
    build: concertHall,
  },
  studio: {
    name: 'Black Box Studio',
    address: '8 Lê Lợi, Hải Châu',
    city: 'Đà Nẵng',
    build: blackBoxStudio,
  },
};

async function wipe() {
  // Child tables first.
  await prisma.checkIn.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.bookingItem.deleteMany();
  await prisma.sessionSeat.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.ticketType.deleteMany();
  await prisma.eventSession.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.event.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

async function main() {
  await wipe();
  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });

  await prisma.user.createMany({
    data: [
      { email: 'demo@eventify.vn', fullName: 'Nguyễn Minh Anh', phone: '0901234567', passwordHash },
      { email: 'admin@eventify.vn', fullName: 'Quản trị Eventify', role: 'ADMIN', passwordHash },
    ],
  });
  const organizers = {
    songnhac: await prisma.user.create({
      data: {
        email: 'organizer@eventify.vn',
        fullName: 'Sóng Nhạc Entertainment',
        role: 'ORGANIZER',
        passwordHash,
      },
    }),
    lightbox: await prisma.user.create({
      data: {
        email: 'lightbox@eventify.vn',
        fullName: 'Lightbox Live',
        role: 'ORGANIZER',
        passwordHash,
      },
    }),
  };

  await prisma.category.createMany({ data: CATEGORIES });
  const categoryId = Object.fromEntries(
    (await prisma.category.findMany()).map((c) => [c.slug, c.id]),
  );

  // Venues and their physical seats.
  const venues: Record<string, { id: string; seats: { id: string; tier: number }[] }> = {};
  for (const [key, v] of Object.entries(VENUES)) {
    const generated = v.build();
    const venue = await prisma.venue.create({
      data: { name: v.name, address: v.address, city: v.city, layout: generated.layout as object },
    });
    await prisma.seat.createMany({
      data: generated.seats.map(({ tier: _tier, ...seat }) => ({ ...seat, venueId: venue.id })),
    });
    const tierByKey = new Map(
      generated.seats.map((s) => [`${s.section}|${s.row}|${s.number}`, s.tier]),
    );
    const seats = await prisma.seat.findMany({ where: { venueId: venue.id } });
    venues[key] = {
      id: venue.id,
      seats: seats.map((s) => ({
        id: s.id,
        tier: tierByKey.get(`${s.section}|${s.row}|${s.number}`) ?? 2,
      })),
    };
  }

  const random = mulberry32(347);
  let sessionCount = 0;
  for (const e of EVENTS) {
    const event = await prisma.event.create({
      data: {
        slug: e.slug,
        title: e.title,
        subtitle: e.subtitle,
        description: e.description,
        coverImageUrl: unsplash(e.image),
        accentHue: e.hue,
        tags: e.tags,
        searchText: toSearchText([e.title, e.subtitle, ...e.tags].join(' ')),
        ageLimit: e.ageLimit,
        durationMinutes: e.durationMinutes,
        status: 'PUBLISHED',
        categoryId: categoryId[e.category],
        organizerId: organizers[e.organizer].id,
      },
    });
    const venue = venues[e.venue];
    for (const s of e.sessions) {
      const startsAt = vnDate(s.days, s.hour, s.minute ?? 0);
      const session = await prisma.eventSession.create({
        data: {
          eventId: event.id,
          venueId: venue.id,
          startsAt,
          doorsOpenAt: new Date(startsAt.getTime() - 60 * 60_000),
          endsAt: new Date(startsAt.getTime() + e.durationMinutes * 60_000),
          ticketTypes: {
            create: TIERS.map((t, i) => ({ ...t, price: e.prices[i], sortOrder: i })),
          },
        },
        include: { ticketTypes: { orderBy: { sortOrder: 'asc' } } },
      });
      await prisma.sessionSeat.createMany({
        data: venue.seats.map((seat) => ({
          sessionId: session.id,
          seatId: seat.id,
          ticketTypeId: session.ticketTypes[seat.tier].id,
          status: random() < SOLD_RATE[seat.tier] ? SeatStatus.SOLD : SeatStatus.AVAILABLE,
        })),
      });
      sessionCount++;
    }
  }

  console.log(
    `Seeded ${EVENTS.length} events, ${sessionCount} sessions, ${Object.keys(venues).length} venues.`,
  );
  console.log(`Demo login: demo@eventify.vn / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

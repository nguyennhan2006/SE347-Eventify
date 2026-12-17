/**
 * Demo data for local development: `npm run prisma:seed`.
 * Wipes every table, then creates users, venues, events and sessions.
 * Session dates are relative to "today" so the demo never goes stale.
 * Events, venues and organizers are fictional.
 */
import { PrismaClient, SeatStatus } from '@prisma/client';
import * as argon2 from 'argon2';
import { newOrderCode, newTicketCode } from '../src/common/codes';
import { seatLabel, venueLayout } from '../src/common/mappers';
import { toSearchText } from '../src/common/search-text';
import { ARTISTS, LINEUPS } from './artists';
import { blackBoxStudio, concertHall, theatreFan, type GeneratedVenue } from './layouts';

const prisma = new PrismaClient();

const DEMO_PASSWORD = 'Eventify@123';
const unsplash = (id: string, w = 1600) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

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
  {
    name: 'VIP',
    color: '#F43F5E',
    description: 'Hàng ghế đầu, Quà lưu niệm có chữ ký, Check-in ưu tiên, Giao lưu cùng nghệ sĩ',
  },
  {
    name: 'Premium',
    color: '#F59E0B',
    description: 'Khu vực trung tâm, Âm thanh cân bằng nhất, Check-in ưu tiên',
  },
  {
    name: 'Standard',
    color: '#22D3EE',
    description: 'Tham dự sự kiện, Tầm nhìn bao quát sân khấu',
  },
] as const;

/** Share of seats already sold per tier, to make the map look alive. */
const SOLD_RATE = [0.45, 0.3, 0.18];

/**
 * `days` from the seed run, optionally with a later sale opening; a fixed calendar `date`
 * (holidays, Vietnam time); or `tonight`: 21:00 today, or 3 hours from now if that is later,
 * so a morning seed still has a show coming up for the rest of the demo day.
 */
type SessionSeed =
  | { days: number; hour: number; minute?: number; saleOpens?: [days: number, hour: number] }
  | { date: string; hour: number; minute?: number; saleOpens?: [days: number, hour: number] }
  | { tonight: true };

function startOf(s: SessionSeed): Date {
  if ('tonight' in s) {
    const half = 30 * 60_000;
    const soon = Math.ceil((Date.now() + 3 * 3600_000) / half) * half;
    return new Date(Math.max(vnDate(0, 21).getTime(), soon));
  }
  if ('date' in s) {
    const hhmm = `${String(s.hour).padStart(2, '0')}:${String(s.minute ?? 0).padStart(2, '0')}`;
    return new Date(`${s.date}T${hhmm}:00+07:00`);
  }
  return vnDate(s.days, s.hour, s.minute ?? 0);
}

interface EventSeed {
  slug: string;
  title: string;
  subtitle: string;
  category: string;
  venue: 'theatre' | 'hall' | 'studio' | 'arena' | 'rooftop';
  hue: number;
  image: string;
  tags: string[];
  prices: [number, number, number];
  /** Share of seats already sold per tier; SOLD_RATE when omitted. */
  soldRate?: [number, number, number];
  sessions: SessionSeed[];
  durationMinutes: number;
  ageLimit?: number;
  organizer: 'songnhac' | 'lightbox';
  description: string;
}

const EVENTS: EventSeed[] = [
  {
    slug: 'vu-khai-live-tour-2027',
    title: 'Vũ Khải Live Tour 2027: Hành Tinh Song Song',
    subtitle: 'V-Pop · R&B · Drone show',
    category: 'am-nhac',
    venue: 'arena',
    hue: 265,
    image: '1540039155733-5bb30b53aa14',
    tags: ['concert', 'v-pop', 'live tour', 'drone show'],
    prices: [2_500_000, 1_500_000, 800_000],
    soldRate: [0.92, 0.8, 0.62],
    sessions: [
      { days: 16, hour: 20 },
      { days: 17, hour: 20, saleOpens: [3, 12] },
    ],
    durationMinutes: 180,
    organizer: 'lightbox',
    description:
      'Đêm diễn lớn nhất trong sự nghiệp Vũ Khải: 22 ca khúc, ban nhạc 20 người, sân khấu LED 270° và 300 drone vẽ "hành tinh song song" trên bầu trời Ninh Kiều.\n\nĐêm 2 được mở thêm vì vé đêm 1 bán quá nhanh. Khán giả hạng VIP được xem soundcheck và nhận lightstick có chữ ký. Một khách mời bí mật sẽ được công bố trước đêm diễn.',
  },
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
    sessions: [{ days: 25, hour: 19, minute: 30, saleOpens: [1, 12] }],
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
      { days: 12, hour: 21, minute: 30 },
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
      { tonight: true },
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
      { days: -3, hour: 19, minute: 30 },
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
    sessions: [
      { days: 10, hour: 20 },
      { days: 12, hour: 19, minute: 30 },
    ],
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
    sessions: [{ days: 34, hour: 21, minute: 30, saleOpens: [3, 10] }],
    durationMinutes: 210,
    ageLimit: 18,
    organizer: 'lightbox',
    description:
      'Đêm nhạc điện tử với hệ thống âm thanh vòm và sân khấu LED cong, kéo dài tới tận khuya.',
  },
  // ---- Added for the 19/12 demo: a spread of dates, holidays on their real day. ----
  {
    slug: 'dem-bolero-tru-tinh',
    title: 'Đêm Bolero Trữ Tình',
    subtitle: 'Bolero · Nhạc xưa · Song ca',
    category: 'am-nhac',
    venue: 'theatre',
    hue: 20,
    image: '1511671782779-c97d3d27a1d4',
    tags: ['bolero', 'nhạc xưa', 'song ca'],
    prices: [1_200_000, 800_000, 450_000],
    sessions: [
      { days: 3, hour: 20 },
      { days: 17, hour: 20 },
    ],
    durationMinutes: 150,
    organizer: 'songnhac',
    description:
      'Những ca khúc bolero đi cùng năm tháng được thể hiện bởi các giọng ca trữ tình, với dàn nhạc sống guitar phím lõm và accordion.\n\nPhần giữa chương trình dành cho khán giả gửi lời nhắn và đề nghị bài hát.',
  },
  {
    slug: 'chat-underground-rap-show',
    title: 'CHẤT: Underground Rap Show',
    subtitle: 'Rap · Hip-hop · Beatbox',
    category: 'am-nhac',
    venue: 'arena',
    hue: 350,
    image: '1493225457124-a3eb161ffa5f',
    tags: ['rap', 'hip-hop', 'underground'],
    prices: [990_000, 650_000, 350_000],
    sessions: [
      { days: 11, hour: 20, minute: 30 },
      { days: 27, hour: 20, minute: 30 },
    ],
    durationMinutes: 180,
    ageLimit: 16,
    organizer: 'lightbox',
    description:
      'Tám rapper underground cùng DJ và beatboxer khuấy động sân khấu miền Tây trong một đêm không nghỉ.\n\nKhán giả có thể đăng ký tham gia vòng freestyle mở màn tại quầy check-in.',
  },
  {
    slug: 'piano-duoi-bau-troi-sao',
    title: 'Piano Dưới Bầu Trời Sao',
    subtitle: 'Piano solo · Cổ điển & nhạc phim',
    category: 'am-nhac',
    venue: 'rooftop',
    hue: 220,
    image: '1520523839897-bd0b52f945a0',
    tags: ['piano', 'cổ điển', 'nhạc phim'],
    prices: [890_000, 590_000, 350_000],
    sessions: [
      { days: 8, hour: 20 },
      { days: 22, hour: 20 },
    ],
    durationMinutes: 100,
    organizer: 'songnhac',
    description:
      'Một cây đại dương cầm trên sân thượng nhìn ra biển, chơi những bản Chopin, Debussy và nhạc phim Ghibli quen thuộc.\n\nChương trình diễn ra ngoài trời, ban tổ chức chuẩn bị mái che khi trời mưa.',
  },
  {
    slug: 'acoustic-chieu-mua',
    title: 'Acoustic Chiều Mưa',
    subtitle: 'Guitar mộc · Indie Việt',
    category: 'am-nhac',
    venue: 'studio',
    hue: 32,
    image: '1471478331149-c72f17e33c73',
    tags: ['acoustic', 'indie', 'guitar'],
    prices: [450_000, 320_000, 220_000],
    sessions: [
      { days: 4, hour: 16 },
      { days: 11, hour: 16 },
      { days: 18, hour: 16 },
      { days: 25, hour: 16 },
    ],
    durationMinutes: 90,
    organizer: 'songnhac',
    description:
      'Buổi chiều nhẹ nhàng với hai cây guitar mộc và những bài indie Việt được yêu thích.\n\nMỗi vé kèm một đồ uống tại quầy.',
  },
  {
    slug: 'dem-thanh-ca-giang-sinh',
    title: 'Đêm Thánh Ca Giáng Sinh',
    subtitle: 'Hợp xướng · Dàn dây · Carol',
    category: 'am-nhac',
    venue: 'hall',
    hue: 0,
    image: '1543589077-47d81606c1bf',
    tags: ['giáng sinh', 'hợp xướng', 'carol'],
    prices: [1_000_000, 700_000, 400_000],
    sessions: [
      { date: '2026-12-24', hour: 19, minute: 30 },
      { date: '2026-12-25', hour: 19, minute: 30 },
    ],
    durationMinutes: 120,
    organizer: 'songnhac',
    description:
      'Dàn hợp xướng 60 giọng cùng dàn dây thính phòng trình diễn những bài thánh ca và carol quen thuộc trong đêm Giáng Sinh.\n\nTrẻ em dưới 6 tuổi ngồi cùng ghế với người lớn được miễn vé.',
  },
  {
    slug: 'countdown-2027',
    title: 'Countdown 2027: Chào Năm Mới',
    subtitle: 'Pop · EDM · Pháo hoa',
    category: 'le-hoi',
    venue: 'arena',
    hue: 45,
    image: '1533174072545-7a4b6ad7a6c3',
    tags: ['countdown', 'năm mới', 'edm'],
    prices: [1_500_000, 900_000, 500_000],
    sessions: [{ date: '2026-12-31', hour: 21 }],
    durationMinutes: 240,
    organizer: 'lightbox',
    description:
      'Đếm ngược sang năm 2027 cùng năm nghệ sĩ pop và DJ, khép lại bằng màn pháo hoa đúng 0 giờ.\n\nCửa mở từ 20:00, có khu ẩm thực và photo booth trong sảnh.',
  },
  {
    slug: 'le-hoi-xuan-dinh-mui-2027',
    title: 'Lễ hội Xuân Đinh Mùi 2027',
    subtitle: 'Nhạc Tết · Áo dài · Ẩm thực',
    category: 'le-hoi',
    venue: 'hall',
    hue: 8,
    image: '1492684223066-81342ee5ff30',
    tags: ['tết', 'lễ hội', 'gia đình'],
    prices: [600_000, 400_000, 200_000],
    sessions: [
      { date: '2027-01-30', hour: 18, saleOpens: [5, 10] },
      { date: '2027-01-31', hour: 18, saleOpens: [5, 10] },
    ],
    durationMinutes: 240,
    organizer: 'lightbox',
    description:
      'Chương trình đón Tết với ca nhạc xuân, trình diễn áo dài và khu chợ Tết thu nhỏ ngay trong hội trường.\n\nVé mở bán sau, hãy bấm theo dõi để thấy giờ mở bán trong Lịch của bạn.',
  },
  {
    slug: 'tham-tu-pho-co',
    title: 'Thám Tử Phố Cổ',
    subtitle: 'Kịch trinh thám tương tác',
    category: 'san-khau',
    venue: 'theatre',
    hue: 5,
    image: '1507924538820-ede94a04019d',
    tags: ['kịch', 'trinh thám', 'tương tác'],
    prices: [700_000, 500_000, 300_000],
    sessions: [
      { days: 7, hour: 19, minute: 30 },
      { days: 14, hour: 19, minute: 30 },
      { days: 21, hour: 19, minute: 30 },
    ],
    durationMinutes: 135,
    organizer: 'songnhac',
    description:
      'Một vụ mất trộm bí ẩn trong căn nhà cổ, và khán giả được bỏ phiếu chọn hung thủ trước màn cuối.\n\nMỗi suất có một cái kết khác nhau tùy theo lựa chọn của khán phòng.',
  },
  {
    slug: 'nhac-kich-chuyen-tau-cuoi',
    title: 'Nhạc Kịch: Chuyến Tàu Cuối',
    subtitle: 'Musical · Hát live · Vũ đạo',
    category: 'san-khau',
    venue: 'hall',
    hue: 200,
    image: '1585699324551-f6c309eedeca',
    tags: ['nhạc kịch', 'musical'],
    prices: [1_400_000, 950_000, 550_000],
    sessions: [
      { days: 26, hour: 20 },
      { days: 27, hour: 15 },
      { days: 27, hour: 20 },
    ],
    durationMinutes: 150,
    organizer: 'lightbox',
    description:
      'Câu chuyện về những hành khách trên chuyến tàu đêm cuối cùng của năm, kể bằng 18 ca khúc hát live và vũ đạo.\n\nSuất chiều chủ nhật phù hợp cho gia đình có trẻ từ 10 tuổi.',
  },
  {
    slug: 'open-mic-ai-cung-hai',
    title: 'Open Mic: Ai Cũng Hài',
    subtitle: 'Hài độc thoại · Mic mở',
    category: 'hai-doc-thoai',
    venue: 'studio',
    hue: 48,
    image: '1517457373958-b7bdd4587205',
    tags: ['stand-up', 'open mic'],
    prices: [350_000, 250_000, 150_000],
    sessions: [
      { days: 5, hour: 20 },
      { days: 12, hour: 20 },
      { days: 19, hour: 20 },
      { days: 26, hour: 20 },
    ],
    durationMinutes: 100,
    ageLimit: 16,
    organizer: 'lightbox',
    description:
      'Mười gương mặt mới thử sức với năm phút trên sân khấu, khán giả bình chọn người diễn hay nhất đêm.\n\nNội dung có thể chứa ngôn từ người lớn.',
  },
  {
    slug: 'o-tro-tour-hai-doc-thoai',
    title: 'Ở Trọ: Tour Hài Độc Thoại',
    subtitle: 'Stand-up comedy · Một người diễn',
    category: 'hai-doc-thoai',
    venue: 'theatre',
    hue: 355,
    image: '1527224857830-43a7acc85260',
    tags: ['stand-up', 'tour'],
    prices: [890_000, 590_000, 390_000],
    sessions: [
      { days: 13, hour: 20 },
      { days: 14, hour: 20 },
    ],
    durationMinutes: 120,
    ageLimit: 16,
    organizer: 'lightbox',
    description:
      'Hai giờ kể chuyện đời sinh viên ở trọ: chủ nhà khó tính, bạn cùng phòng kỳ quặc và những bữa mì cuối tháng.\n\nNội dung có thể chứa ngôn từ người lớn.',
  },
  {
    slug: 'ai-builders-day-2027',
    title: 'AI Builders Day 2027',
    subtitle: 'Hội thảo AI ứng dụng',
    category: 'hoi-thao',
    venue: 'hall',
    hue: 190,
    image: '1505373877841-8d25f7d46678',
    tags: ['ai', 'llm', 'startup'],
    prices: [1_200_000, 790_000, 450_000],
    sessions: [{ days: 21, hour: 8, minute: 30 }],
    durationMinutes: 480,
    organizer: 'lightbox',
    description:
      'Mười bài nói và ba buổi demo về xây dựng sản phẩm với mô hình ngôn ngữ lớn: từ thiết kế prompt, đánh giá chất lượng tới vận hành chi phí.\n\nVé VIP gồm bữa trưa và buổi hỏi đáp riêng với diễn giả.',
  },
  {
    slug: 'startup-pitch-night',
    title: 'Startup Pitch Night #12',
    subtitle: 'Gọi vốn · Networking',
    category: 'hoi-thao',
    venue: 'studio',
    hue: 150,
    image: '1531058020387-3be344556be6',
    tags: ['startup', 'pitching', 'networking'],
    prices: [450_000, 250_000, 120_000],
    sessions: [{ days: 15, hour: 18, minute: 30 }],
    durationMinutes: 180,
    organizer: 'lightbox',
    description:
      'Tám nhóm khởi nghiệp trình bày ý tưởng trong năm phút trước hội đồng nhà đầu tư, sau đó là giờ giao lưu tự do.',
  },
  {
    slug: 'esports-showmatch-mua-dong',
    title: 'Esports Showmatch Mùa Đông',
    subtitle: 'Thể thao điện tử · Chung kết',
    category: 'the-thao',
    venue: 'arena',
    hue: 265,
    image: '1542751371-adc38448a05e',
    tags: ['esports', 'chung kết', 'game'],
    prices: [690_000, 450_000, 250_000],
    sessions: [
      { days: 17, hour: 14 },
      { days: 18, hour: 14 },
    ],
    durationMinutes: 300,
    organizer: 'lightbox',
    description:
      'Hai ngày thi đấu giữa bốn đội mạnh nhất mùa giải, bình luận trực tiếp trên màn hình LED 20 mét.\n\nKhán giả có vé VIP được chụp ảnh cùng tuyển thủ sau trận.',
  },
  {
    slug: 'boxing-night-vo-dai-lua',
    title: 'Boxing Night: Võ Đài Lửa',
    subtitle: 'Quyền anh · 6 trận đấu',
    category: 'the-thao',
    venue: 'arena',
    hue: 12,
    image: '1549719386-74dfcbf7dbed',
    tags: ['boxing', 'võ thuật'],
    prices: [1_600_000, 900_000, 450_000],
    sessions: [{ days: 24, hour: 19 }],
    durationMinutes: 210,
    ageLimit: 16,
    organizer: 'lightbox',
    description:
      'Sáu trận quyền anh chuyên nghiệp, trận chính tranh đai hạng nhẹ, với ánh sáng và âm thanh như một buổi hòa nhạc.',
  },
  {
    slug: 'workshop-gom-thu-cong',
    title: 'Workshop Gốm Thủ Công',
    subtitle: 'Nặn gốm · Vẽ men · Mang về',
    category: 'workshop',
    venue: 'studio',
    hue: 25,
    image: '1565193566173-7a0ee3dbe261',
    tags: ['gốm', 'thủ công', 'cuối tuần'],
    prices: [650_000, 550_000, 450_000],
    sessions: [
      { days: 6, hour: 9, minute: 30 },
      { days: 13, hour: 9, minute: 30 },
      { days: 20, hour: 9, minute: 30 },
    ],
    durationMinutes: 180,
    organizer: 'songnhac',
    description:
      'Học nặn một chiếc cốc hoặc bình nhỏ trên bàn xoay, vẽ men và nhận sản phẩm đã nung sau hai tuần.\n\nĐã bao gồm đất, men và phí nung. Nên mặc quần áo thoải mái.',
  },
  {
    slug: 'workshop-nhiep-anh-duong-pho',
    title: 'Workshop Nhiếp Ảnh Đường Phố',
    subtitle: 'Chụp ảnh · Bố cục · Hậu kỳ',
    category: 'workshop',
    venue: 'rooftop',
    hue: 210,
    image: '1477233534935-f5e6fe7c1159',
    tags: ['nhiếp ảnh', 'đường phố'],
    prices: [790_000, 590_000, 390_000],
    sessions: [
      { days: 14, hour: 8 },
      { days: 28, hour: 8 },
    ],
    durationMinutes: 240,
    organizer: 'songnhac',
    description:
      'Một buổi sáng học bố cục và ánh sáng trên sân thượng, sau đó ra phố thực hành và chỉnh ảnh cùng giảng viên.\n\nMang theo máy ảnh hoặc điện thoại của bạn.',
  },
  {
    slug: 'fluid-art-ve-tranh-dong-chay',
    title: 'Fluid Art: Vẽ Tranh Dòng Chảy',
    subtitle: 'Acrylic pouring · Thư giãn',
    category: 'workshop',
    venue: 'rooftop',
    hue: 320,
    image: '1574169208507-84376144848b',
    tags: ['vẽ tranh', 'thư giãn'],
    prices: [590_000, 490_000, 390_000],
    sessions: [
      { days: 9, hour: 15 },
      { days: 16, hour: 15 },
    ],
    durationMinutes: 150,
    organizer: 'songnhac',
    description:
      'Đổ màu acrylic tạo những vân loang độc đáo, không cần biết vẽ. Mỗi người hoàn thành hai bức tranh nhỏ để mang về.',
  },
];

const CATEGORIES = [
  { slug: 'am-nhac', name: 'Âm nhạc' },
  { slug: 'le-hoi', name: 'Lễ hội' },
  { slug: 'san-khau', name: 'Sân khấu' },
  { slug: 'hai-doc-thoai', name: 'Hài độc thoại' },
  { slug: 'hoi-thao', name: 'Hội thảo' },
  { slug: 'the-thao', name: 'Thể thao' },
  { slug: 'workshop', name: 'Workshop' },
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
  arena: {
    name: 'Nhà thi đấu Sao Mai',
    address: '102 Đường 30 Tháng 4, Ninh Kiều',
    city: 'Cần Thơ',
    build: concertHall,
  },
  rooftop: {
    name: 'Rooftop Mây Ngàn',
    address: '25 Trần Phú, Lộc Thọ',
    city: 'Nha Trang',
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
  await prisma.voucher.deleteMany();
  await prisma.bookingItem.deleteMany();
  await prisma.sessionSeat.deleteMany();
  await prisma.booking.deleteMany();
  await prisma.ticketType.deleteMany();
  await prisma.eventSession.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.artistFollow.deleteMany();
  await prisma.eventArtist.deleteMany();
  await prisma.artist.deleteMany();
  await prisma.event.deleteMany();
  await prisma.seat.deleteMany();
  await prisma.venue.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

/** [event slug, session index, seats, already used] */
const DEMO_TICKETS: [string, number, number, boolean][] = [
  ['dem-nhac-anh-trang', 0, 2, false],
  ['dem-jazz-song-hong', 1, 2, false],
  ['cuoi-xuyen-man-dem', 2, 1, false],
  ['nguoi-la-tren-pho', 3, 2, true],
  ['dem-thanh-ca-giang-sinh', 0, 2, false],
];
const DEMO_FOLLOWS = [
  'vu-khai-live-tour-2027',
  'saigon-neon-festival-2027',
  'electric-dreams-night',
  'indie-night-nhung-ke-mong-mo',
  'giao-huong-mua-dong',
  'countdown-2027',
  'le-hoi-xuan-dinh-mui-2027',
];
/** Same default as AppConfig (SERVICE_FEE_PER_TICKET). */
const SERVICE_FEE = 10_000;

/** A paid order made the way the API makes one: booking, order, payment, tickets, sold seats. */
async function buyForDemo(
  user: { id: string; fullName: string; email: string; phone: string | null },
  sessionId: string,
  count: number,
  used: boolean,
) {
  const seats = await prisma.sessionSeat.findMany({
    where: { sessionId, status: SeatStatus.AVAILABLE },
    include: { seat: true, ticketType: true, session: { include: { venue: true } } },
    orderBy: [
      { ticketType: { sortOrder: 'asc' } },
      { seat: { row: 'asc' } },
      { seat: { number: 'asc' } },
    ],
    take: count,
  });
  const layout = venueLayout(seats[0].session.venue);
  const subtotal = seats.reduce((sum, s) => sum + s.ticketType.price, 0);
  const serviceFee = SERVICE_FEE * seats.length;
  const paidAt = new Date(
    Math.min(Date.now(), seats[0].session.startsAt.getTime()) - 5 * 86_400_000,
  );
  const booking = await prisma.booking.create({
    data: {
      userId: user.id,
      sessionId,
      status: 'CONFIRMED',
      expiresAt: paidAt,
      totalAmount: subtotal + serviceFee,
      createdAt: paidAt,
      items: { create: seats.map((s) => ({ sessionSeatId: s.id, unitPrice: s.ticketType.price })) },
    },
  });
  await prisma.sessionSeat.updateMany({
    where: { id: { in: seats.map((s) => s.id) } },
    data: { status: SeatStatus.SOLD, bookingId: booking.id },
  });
  await prisma.order.create({
    data: {
      code: newOrderCode(),
      userId: user.id,
      bookingId: booking.id,
      status: 'PAID',
      subtotal,
      serviceFee,
      totalAmount: subtotal + serviceFee,
      buyerName: user.fullName,
      buyerEmail: user.email,
      buyerPhone: user.phone ?? '',
      createdAt: paidAt,
      paidAt,
      items: {
        create: seats.map((s) => ({
          sessionSeatId: s.id,
          ticketTypeName: s.ticketType.name,
          seatLabel: seatLabel(layout, s.seat),
          unitPrice: s.ticketType.price,
        })),
      },
      payments: {
        create: {
          method: 'MOMO',
          amount: subtotal + serviceFee,
          status: 'SUCCEEDED',
          idempotencyKey: `seed-${booking.id}`,
        },
      },
      tickets: {
        create: seats.map((s) => ({
          code: newTicketCode(),
          userId: user.id,
          sessionSeatId: s.id,
          status: used ? ('USED' as const) : ('VALID' as const),
          issuedAt: paidAt,
        })),
      },
    },
  });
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

  const artistId: Record<string, string> = {};
  for (const a of ARTISTS) {
    const { id } = await prisma.artist.create({
      data: {
        slug: a.slug,
        name: a.name,
        genre: a.genre,
        role: a.role,
        bio: a.bio,
        imageUrl: unsplash(a.image, 800),
        accentHue: a.hue,
        highlights: a.highlights,
        songs: a.songs,
      },
    });
    artistId[a.slug] = id;
  }

  const random = mulberry32(347);
  let sessionCount = 0;
  const sessionsOf = new Map<string, string[]>();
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
    await prisma.eventArtist.createMany({
      data: (LINEUPS[e.slug] ?? []).map(([artist, role, reveal], sortOrder) => ({
        eventId: event.id,
        artistId: artistId[artist],
        role,
        sortOrder,
        revealAt: reveal ? vnDate(reveal[0], reveal[1]) : null,
      })),
    });
    const venue = venues[e.venue];
    for (const s of e.sessions) {
      const startsAt = startOf(s);
      const opens = 'tonight' in s ? undefined : s.saleOpens;
      const session = await prisma.eventSession.create({
        data: {
          eventId: event.id,
          venueId: venue.id,
          startsAt,
          saleStartsAt: opens ? vnDate(opens[0], opens[1]) : null,
          doorsOpenAt: new Date(startsAt.getTime() - 60 * 60_000),
          endsAt: new Date(startsAt.getTime() + e.durationMinutes * 60_000),
          ticketTypes: {
            create: TIERS.map((t, i) => ({
              ...t,
              // Meeting the artist only makes sense when the event has a lineup.
              description: LINEUPS[e.slug]
                ? t.description
                : t.description.replace(', Giao lưu cùng nghệ sĩ', ''),
              price: e.prices[i],
              sortOrder: i,
            })),
          },
        },
        include: { ticketTypes: { orderBy: { sortOrder: 'asc' } } },
      });
      await prisma.sessionSeat.createMany({
        data: venue.seats.map((seat) => ({
          sessionId: session.id,
          seatId: seat.id,
          ticketTypeId: session.ticketTypes[seat.tier].id,
          status:
            random() < (e.soldRate ?? SOLD_RATE)[seat.tier]
              ? SeatStatus.SOLD
              : SeatStatus.AVAILABLE,
        })),
      });
      sessionsOf.set(e.slug, [...(sessionsOf.get(e.slug) ?? []), session.id]);
      sessionCount++;
    }
  }

  const anhTrang = await prisma.event.findUniqueOrThrow({ where: { slug: 'dem-nhac-anh-trang' } });
  await prisma.voucher.createMany({
    data: [
      {
        code: 'EVENTIFY10',
        title: 'Giảm 10% mọi sự kiện',
        kind: 'PERCENT',
        value: 10,
        maxDiscount: 100_000,
        endsAt: vnDate(60, 23, 59),
        usageLimit: 500,
        usedCount: 128,
      },
      {
        code: 'GIAM50K',
        title: 'Giảm 50.000 ₫ cho đơn từ 400.000 ₫',
        kind: 'FIXED',
        value: 50_000,
        minSubtotal: 400_000,
        endsAt: vnDate(30, 23, 59),
        usageLimit: 200,
        usedCount: 61,
      },
      {
        code: 'ANHTRANG20',
        title: 'Fan Ánh Trăng: giảm 20%',
        kind: 'PERCENT',
        value: 20,
        maxDiscount: 300_000,
        minSubtotal: 1_000_000,
        endsAt: vnDate(7, 23, 59),
        usageLimit: 50,
        usedCount: 47,
        eventId: anhTrang.id,
      },
      {
        code: 'FLASH100K',
        title: 'Flash sale: giảm 100.000 ₫',
        kind: 'FIXED',
        value: 100_000,
        endsAt: vnDate(2, 23, 59),
        usageLimit: 30,
        usedCount: 30,
      },
      {
        code: 'HETHAN',
        title: 'Ưu đãi đã kết thúc',
        kind: 'FIXED',
        value: 30_000,
        endsAt: vnDate(-1, 23, 59),
        usageLimit: 100,
      },
    ],
  });

  // The demo account starts with a timeline worth looking at: tickets (two of them clash),
  // one show tonight, one already over, and followed events whose sales open soon.
  const demo = await prisma.user.findUniqueOrThrow({ where: { email: 'demo@eventify.vn' } });
  for (const [slug, index, seats, used] of DEMO_TICKETS) {
    await buyForDemo(demo, sessionsOf.get(slug)![index], seats, used);
  }
  const followed = await prisma.event.findMany({ where: { slug: { in: DEMO_FOLLOWS } } });
  await prisma.favorite.createMany({
    data: followed.map((ev) => ({ userId: demo.id, eventId: ev.id })),
  });

  // Fans, so follower counts are real rows rather than made-up numbers.
  const fans = await prisma.user.createManyAndReturn({
    data: Array.from({ length: 60 }, (_, i) => ({
      email: `fan${i + 1}@eventify.vn`,
      fullName: `Fan ${i + 1}`,
      passwordHash,
    })),
  });
  await prisma.artistFollow.createMany({
    data: [
      ...fans.flatMap((fan) =>
        // ARTISTS[0] is the star of the seed: most fans follow them.
        ARTISTS.filter((_, i) => random() < (i === 0 ? 0.85 : 0.55 - i * 0.035)).map((a) => ({
          userId: fan.id,
          artistId: artistId[a.slug],
        })),
      ),
      { userId: demo.id, artistId: artistId['vu-khai'] },
      { userId: demo.id, artistId: artistId['kaia'] },
      { userId: demo.id, artistId: artistId['song-dem'] },
    ],
  });

  console.log(
    `Seeded ${EVENTS.length} events, ${sessionCount} sessions, ${ARTISTS.length} artists, ${Object.keys(venues).length} venues.`,
  );
  console.log(`Demo login: demo@eventify.vn / ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

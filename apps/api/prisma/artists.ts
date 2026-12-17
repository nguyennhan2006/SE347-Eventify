/**
 * Fictional artists and event lineups for the seed. Names, bios and songs are made up; photos
 * are Unsplash stage shots, not pictures of the people named here.
 */
import type { LineupRole } from '@prisma/client';

export interface ArtistSeed {
  slug: string;
  name: string;
  genre: string;
  role: string;
  hue: number;
  image: string;
  bio: string;
  highlights: string[];
  songs: string[];
}

export const ARTISTS: ArtistSeed[] = [
  // First in the list: the seed's follow odds fall with the index, so the star has the most fans.
  {
    slug: 'vu-khai',
    name: 'Vũ Khải',
    genre: 'V-Pop · R&B',
    role: 'Ca sĩ · Nhạc sĩ',
    hue: 265,
    image: '1429962714451-bb934ecdc4ec',
    bio: 'Vũ Khải tự viết, tự hoà âm và tự dàn dựng vũ đạo cho gần như mọi ca khúc của mình. Từ một video quay bằng điện thoại trong phòng trọ, "Hành tinh song song" trở thành bài hát được nghe nhiều nhất năm và câu hát "mình ở hai hành tinh song song" phủ kín mạng xã hội.\n\nLive Tour 2027 là lần đầu Vũ Khải mang ban nhạc 20 người, sân khấu LED 270° và 300 drone lên sân khấu nhà thi đấu.',
    highlights: [
      'MV "Hành tinh song song" đạt 100 triệu lượt xem sau 3 tuần (giả lập)',
      'Nghệ sĩ có lượt nghe nhạc số cao nhất năm (giả lập)',
      'Live Tour 2027 mở thêm đêm 2 vì đêm 1 bán quá nhanh (giả lập)',
    ],
    songs: [
      'Hành tinh song song',
      'Đừng tắt đèn',
      'Cứ để anh lo',
      'Lỡ hẹn mùa hạ',
      'Thủy tinh (feat. KAIA)',
      '2 giờ sáng',
    ],
  },
  {
    slug: 'kaia',
    name: 'KAIA',
    genre: 'V-Pop',
    role: 'Ca sĩ',
    hue: 320,
    image: '1517230878791-4d28214057c2',
    bio: 'KAIA bắt đầu từ những bản cover trên mạng xã hội trước khi ra mắt album đầu tay "Neon Heart". Giọng hát sáng, vũ đạo mạnh và những sân khấu đầy màu sắc khiến cô trở thành gương mặt quen thuộc của các lễ hội âm nhạc trẻ.\n\nNăm nay KAIA đi tour ba thành phố với ban nhạc sống và dàn vũ công 12 người.',
    highlights: [
      'Nghệ sĩ mới của năm (giải thưởng giả lập)',
      '3 bài hát top 10 bảng xếp hạng nhạc số',
      'Tour "Neon Heart" ba thành phố',
    ],
    songs: [
      'Neon Heart',
      'Thành phố không ngủ',
      'Thủy tinh (feat. Vũ Khải)',
      'Gọi tên em',
      'Mưa sao băng',
    ],
  },
  {
    slug: 'lam-phong',
    name: 'Lam Phong',
    genre: 'Ballad',
    role: 'Ca sĩ',
    hue: 25,
    image: '1460723237483-7a6dc9d0b212',
    bio: 'Lam Phong theo đuổi dòng ballad mộc mạc với cây guitar thùng. Anh viết phần lớn ca khúc của mình, kể những câu chuyện nhỏ về tuổi trẻ, những chuyến xe đêm và người ở lại.',
    highlights: [
      'Hơn 200 đêm diễn phòng trà',
      'Album "Chuyến xe cuối" bán hết bản đĩa than',
      'Giải Ca khúc của năm (giả lập)',
    ],
    songs: ['Chuyến xe cuối', 'Ánh trăng không ngủ', 'Người ở lại', 'Sài Gòn mưa'],
  },
  {
    slug: 'song-dem',
    name: 'Sóng Đêm',
    genre: 'Indie',
    role: 'Ban nhạc',
    hue: 220,
    image: '1598387993441-a364f854c3e1',
    bio: 'Bốn người bạn từ Đà Nẵng lập nhóm năm 2019, chơi dream pop với guitar nhiều hiệu ứng và lời ca thủ thỉ. Sóng Đêm nổi tiếng với những đêm diễn trong không gian nhỏ, ánh đèn xanh và khán giả hát theo từng câu.',
    highlights: ['EP "Thủy triều" lọt top album indie của năm', 'Đêm diễn kín chỗ tại 5 thành phố'],
    songs: ['Thủy triều', 'Những kẻ mộng mơ', 'Đèn xanh', 'Biển chưa ngủ'],
  },
  {
    slug: 'mikan',
    name: 'MIKAN',
    genre: 'Hip-hop',
    role: 'Rapper',
    hue: 30,
    image: '1525926477800-7a3b10316ac6',
    bio: 'MIKAN đi lên từ các đấu trường freestyle underground. Flow nhanh, câu chữ sắc và chất liệu đường phố miền Tây làm nên màu sắc riêng của anh.',
    highlights: ['Quán quân giải freestyle (giả lập)', 'Mixtape "Phù sa" 10 triệu lượt nghe'],
    songs: ['Phù sa', 'Chất', 'Đêm Ninh Kiều', 'Không dừng lại'],
  },
  {
    slug: 'nova',
    name: 'NOVA',
    genre: 'EDM',
    role: 'DJ & Producer',
    hue: 300,
    image: '1504898770365-14faca6a7320',
    bio: 'NOVA là DJ và nhà sản xuất nhạc điện tử, nổi bật với những set techno pha âm hưởng nhạc cụ dân tộc. Sân khấu của cô luôn đi cùng hiệu ứng ánh sáng do chính cô thiết kế.',
    highlights: ['Biểu diễn tại 4 lễ hội quốc tế', 'Remix "Trống đồng" lan truyền mạnh trên mạng'],
    songs: ['Trống đồng (NOVA remix)', 'Electric Dreams', 'Supernova'],
  },
  {
    slug: 'khang-sax',
    name: 'Khang Sax',
    genre: 'Jazz',
    role: 'Nghệ sĩ saxophone',
    hue: 200,
    image: '1471565661762-b9dfae862dbe',
    bio: 'Khang Sax học saxophone từ năm 12 tuổi và gắn bó với các câu lạc bộ jazz Hà Nội hơn mười năm. Anh thường phối lại nhạc Việt xưa theo phong cách swing và bossa nova.',
    highlights: ['Trưởng nhóm big band 16 người', 'Album "Phố cũ swing"'],
    songs: ['Phố cũ swing', 'Hà Nội mùa thu (jazz)', 'Blue Sông Hồng'],
  },
  {
    slug: 'truc-an',
    name: 'Trúc An',
    genre: 'Cổ điển',
    role: 'Nghệ sĩ piano',
    hue: 230,
    image: '1520523839897-bd0b52f945a0',
    bio: 'Trúc An tốt nghiệp nhạc viện và theo đuổi con đường biểu diễn độc tấu. Chị đưa piano cổ điển tới gần khán giả trẻ qua những chương trình nhạc phim và các buổi hòa nhạc ngoài trời.',
    highlights: ['Giải nhất cuộc thi piano trẻ (giả lập)', 'Độc tấu cùng dàn nhạc giao hưởng'],
    songs: ['Clair de lune', 'Nocturne Op. 9 No. 2', 'Merry-Go-Round of Life'],
  },
  {
    slug: 'hoai-thuong',
    name: 'Hoài Thương',
    genre: 'Bolero',
    role: 'Ca sĩ',
    hue: 290,
    image: '1485579149621-3123dd979885',
    bio: 'Giọng ca bolero ngọt ngào, Hoài Thương được khán giả lớn tuổi lẫn người trẻ yêu mến nhờ cách hát tình cảm và những bản phối mới cho nhạc xưa.',
    highlights: ['Hơn 15 năm hát phòng trà', 'Liveshow "Chuyện tình mùa thu" kín vé'],
    songs: ['Chuyện tình mùa thu', 'Đêm buồn tỉnh lẻ', 'Thư xuân'],
  },
  {
    slug: 'hai-dang',
    name: 'Hải Đăng',
    genre: 'Stand-up',
    role: 'Diễn viên hài',
    hue: 45,
    image: '1516280440614-37939bbacd81',
    bio: 'Hải Đăng kể chuyện đời thường bằng giọng miền Trung đặc sệt: ở trọ, đi xe buýt, gặp người yêu cũ. Anh là người đứng sau chuỗi đêm open mic giúp nhiều diễn viên hài mới có sân khấu đầu tiên.',
    highlights: ['Tour "Ở Trọ" 20 đêm', 'Sáng lập đêm Open Mic "Ai Cũng Hài"'],
    songs: ['Ở Trọ (special)', 'Xe buýt số 8 (special)'],
  },
  {
    slug: 'gio-bac',
    name: 'Gió Bấc',
    genre: 'Acoustic',
    role: 'Song ca',
    hue: 35,
    image: '1522536421511-14c9073df899',
    bio: 'Bộ đôi acoustic với một cây guitar và hai giọng hát hòa âm. Gió Bấc thường mở màn cho các đêm nhạc lớn và có lượng người nghe trung thành ở các quán cà phê nhạc sống.',
    highlights: ['Mở màn cho 30 đêm nhạc', 'Single "Gió mùa về" lan truyền trên mạng'],
    songs: ['Gió mùa về', 'Chiều mưa', 'Ga cuối'],
  },
  {
    slug: 'lumi',
    name: 'LUMI',
    genre: 'Pop rock',
    role: 'Ca sĩ & Bass',
    hue: 270,
    image: '1528489496900-d841974f5290',
    bio: 'LUMI vừa hát vừa chơi bass, mang năng lượng pop rock tươi sáng lên sân khấu. Cô hiếm khi xuất hiện, nên mỗi lần được công bố là một bất ngờ với người hâm mộ.',
    highlights: ['Album "Ánh sáng tím"', 'Khách mời bí ẩn được chờ đợi nhất mùa lễ hội'],
    songs: ['Ánh sáng tím', 'Bass line', 'Chạy về phía em'],
  },
  {
    slug: 'da-xanh',
    name: 'Đá Xanh',
    genre: 'Rock',
    role: 'Ban nhạc',
    hue: 250,
    image: '1498038432885-c6f3f1b912ee',
    bio: 'Ban nhạc rock năm thành viên với tiếng guitar dày và những đoạn solo dài. Đá Xanh là lựa chọn quen thuộc để khuấy động đám đông trước giờ nghệ sĩ chính lên sân khấu.',
    highlights: ['Giải Ban nhạc rock của năm (giả lập)', '10 năm hoạt động'],
    songs: ['Đá xanh', 'Lửa', 'Đường dài'],
  },
];

/** [artist slug, role, reveal: [days from seed, hour] for a secret artist] */
type LineupSeed = [string, LineupRole, ([days: number, hour: number] | undefined)?];

export const LINEUPS: Record<string, LineupSeed[]> = {
  'vu-khai-live-tour-2027': [
    ['vu-khai', 'HEADLINER'],
    ['kaia', 'SPECIAL_GUEST', [3, 20]],
    ['mikan', 'GUEST'],
  ],
  'saigon-neon-festival-2027': [
    ['kaia', 'HEADLINER'],
    ['nova', 'FEATURED'],
    ['mikan', 'FEATURED'],
    ['lumi', 'SPECIAL_GUEST', [2, 20]],
    ['da-xanh', 'OPENING'],
  ],
  'countdown-2027': [
    ['lam-phong', 'HEADLINER'],
    ['kaia', 'FEATURED'],
    ['da-xanh', 'GUEST'],
    ['nova', 'SPECIAL_GUEST', [4, 20]],
    ['gio-bac', 'OPENING'],
  ],
  'dem-nhac-anh-trang': [
    ['lam-phong', 'HEADLINER'],
    ['kaia', 'SPECIAL_GUEST', [1, 19]],
    ['gio-bac', 'OPENING'],
  ],
  'le-hoi-xuan-dinh-mui-2027': [
    ['hoai-thuong', 'FEATURED'],
    ['kaia', 'FEATURED'],
    ['da-xanh', 'SPECIAL_GUEST', [6, 10]],
  ],
  'electric-dreams-night': [
    ['nova', 'HEADLINER'],
    ['mikan', 'GUEST'],
  ],
  'indie-night-nhung-ke-mong-mo': [
    ['song-dem', 'HEADLINER'],
    ['gio-bac', 'FEATURED'],
    ['lumi', 'GUEST'],
  ],
  'lofi-rooftop-sessions': [
    ['khang-sax', 'FEATURED'],
    ['song-dem', 'GUEST'],
  ],
  'dem-jazz-song-hong': [['khang-sax', 'HEADLINER']],
  'giao-huong-mua-dong': [['truc-an', 'FEATURED']],
  'piano-duoi-bau-troi-sao': [['truc-an', 'HEADLINER']],
  'dem-bolero-tru-tinh': [
    ['hoai-thuong', 'HEADLINER'],
    ['lam-phong', 'GUEST'],
  ],
  'chat-underground-rap-show': [
    ['mikan', 'HEADLINER'],
    ['nova', 'GUEST'],
  ],
  'acoustic-chieu-mua': [
    ['gio-bac', 'HEADLINER'],
    ['song-dem', 'GUEST'],
  ],
  'dem-thanh-ca-giang-sinh': [
    ['lam-phong', 'FEATURED'],
    ['truc-an', 'GUEST'],
  ],
  'cuoi-xuyen-man-dem': [['hai-dang', 'HEADLINER']],
  'o-tro-tour-hai-doc-thoai': [['hai-dang', 'HEADLINER']],
  'open-mic-ai-cung-hai': [['hai-dang', 'OPENING']],
};

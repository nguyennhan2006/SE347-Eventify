import {
  ArrowRight,
  Armchair,
  MousePointerClick,
  QrCode,
  ShieldCheck,
  Ticket,
  Zap,
} from 'lucide-react';
import { Link } from 'react-router';
import { useCategories, useEvents } from '@/api/catalog';
import { ButtonLink } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/misc';
import { categoryIcon } from '@/features/events/event-utils';
import { EventCover, EventGrid } from '@/features/events/EventCard';
import { HeroSearch } from '@/features/events/HeroSearch';
import { formatDateShort, formatVnd } from '@/lib/format';

function SectionHeader({ title, subtitle, to }: { title: string; subtitle?: string; to?: string }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <h2 className="text-2xl font-extrabold sm:text-3xl">{title}</h2>
        {subtitle && <p className="mt-1.5 text-muted">{subtitle}</p>}
      </div>
      {to && (
        <Link
          to={to}
          className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary-soft hover:text-fg"
        >
          Xem tất cả <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}

/** Three popular events fanned out like tickets on a table. */
function HeroCollage() {
  const { data } = useEvents({ sort: 'popular', pageSize: 3 });
  const events = data?.data ?? [];
  const placements = [
    'left-0 top-10 -rotate-6 z-10 opacity-80',
    'left-1/2 top-0 -translate-x-1/2 z-20',
    'right-0 top-12 rotate-6 z-10 opacity-80',
  ];
  return (
    <div className="relative mx-auto h-[430px] w-full max-w-[520px]" aria-hidden>
      {placements.map((pos, i) => {
        const e = events[i];
        return (
          <div
            key={i}
            className={`absolute w-[58%] overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-2xl ${pos}`}
          >
            {e ? (
              <>
                <EventCover event={e} eager className="aspect-[4/5]" />
                {i === 1 && (
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-4 pt-16">
                    <p className="line-clamp-2 font-display font-bold text-white">{e.title}</p>
                    <p className="mt-1 text-xs text-white/70">
                      {e.nextSessionAt && formatDateShort(e.nextSessionAt)}
                      {e.priceFrom != null && ` · từ ${formatVnd(e.priceFrom)}`}
                    </p>
                  </div>
                )}
              </>
            ) : (
              <Skeleton className="aspect-[4/5] rounded-none" />
            )}
          </div>
        );
      })}
      <div className="absolute bottom-0 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-surface/90 px-4 py-2 text-sm shadow-glow backdrop-blur">
        <Armchair className="size-4 text-primary-soft" />
        Chọn ghế trực tiếp trên sơ đồ
      </div>
    </div>
  );
}

const PERKS = [
  { icon: Zap, label: 'Vé điện tử tức thì' },
  { icon: Armchair, label: 'Chọn đúng chỗ ngồi' },
  { icon: ShieldCheck, label: 'Không lo trùng ghế' },
];

const STEPS = [
  {
    icon: MousePointerClick,
    title: 'Chọn sự kiện',
    text: 'Lọc theo thể loại, thành phố và ngày để tìm đúng đêm diễn bạn muốn.',
  },
  {
    icon: Armchair,
    title: 'Chọn ghế trên sơ đồ',
    text: 'Xem giá từng khu, chọn tối đa 6 ghế. Ghế được giữ riêng cho bạn 5 phút.',
  },
  {
    icon: QrCode,
    title: 'Nhận vé QR',
    text: 'Thanh toán xong là có vé điện tử. Đưa mã QR ở cửa để vào.',
  },
];

export function HomePage() {
  const categories = useCategories();
  const upcoming = useEvents({ sort: 'date', pageSize: 8 });
  const popular = useEvents({ sort: 'popular', pageSize: 4 });

  return (
    <>
      <title>Eventify - Khám phá sự kiện, chọn ghế, nhận vé tức thì</title>
      <section className="bg-hero relative overflow-hidden border-b border-line/60">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 pt-14 pb-16 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-primary-soft backdrop-blur">
              <Ticket className="size-3.5" aria-hidden /> Nền tảng đặt vé sự kiện
            </p>
            <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold sm:text-5xl lg:text-6xl">
              Đêm nhạc, sân khấu, lễ hội.{' '}
              <span className="text-gradient">Chọn đúng chỗ ngồi bạn muốn.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Tìm sự kiện quanh bạn, nhìn sơ đồ ghế như ở rạp thật và nhận vé điện tử ngay sau khi
              thanh toán.
            </p>
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              {PERKS.map((p) => (
                <li key={p.label} className="flex items-center gap-2">
                  <p.icon className="size-4 text-primary-soft" aria-hidden /> {p.label}
                </li>
              ))}
            </ul>
          </div>
          <div className="hidden lg:block">
            <HeroCollage />
          </div>
          <div className="lg:col-span-2">
            <HeroSearch />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-4 pt-14 sm:px-6">
        <section aria-labelledby="cat-title">
          <h2 id="cat-title" className="sr-only">
            Danh mục
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
            {categories.isPending
              ? Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-24" />)
              : categories.data?.map((c) => {
                  const Icon = categoryIcon(c.slug);
                  return (
                    <Link
                      key={c.id}
                      to={`/explore?category=${c.slug}`}
                      className="group flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-primary/50 hover:bg-surface-2"
                    >
                      <span className="grid size-11 place-items-center rounded-xl bg-primary/15 text-primary-soft transition-colors group-hover:bg-primary group-hover:text-white">
                        <Icon className="size-5" aria-hidden />
                      </span>
                      <span>
                        <span className="block font-semibold">{c.name}</span>
                        <span className="text-xs text-subtle">{c.eventCount} sự kiện</span>
                      </span>
                    </Link>
                  );
                })}
          </div>
        </section>

        <section>
          <SectionHeader
            title="Sắp diễn ra"
            subtitle="Những suất diễn gần nhất còn đang mở bán."
            to="/explore?sort=date"
          />
          <EventGrid events={upcoming.data?.data} loading={upcoming.isPending} />
        </section>

        <section>
          <SectionHeader
            title="Đang được săn nhiều"
            subtitle="Vé bán nhanh nhất tuần này, đừng để lỡ."
            to="/explore?sort=popular"
          />
          <EventGrid events={popular.data?.data} loading={popular.isPending} skeletons={4} />
        </section>

        <section aria-labelledby="how-title" className="surface-card overflow-hidden p-6 sm:p-10">
          <h2 id="how-title" className="text-2xl font-extrabold sm:text-3xl">
            Đặt vé trong ba bước
          </h2>
          <ol className="mt-8 grid gap-6 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative rounded-2xl bg-surface-2 p-5">
                <span className="absolute top-4 right-5 font-display text-5xl font-extrabold text-line-strong">
                  {i + 1}
                </span>
                <span className="grid size-11 place-items-center rounded-xl bg-[linear-gradient(135deg,#7c3aed,#f43f5e)] text-white">
                  <s.icon className="size-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-lg font-bold">{s.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{s.text}</p>
              </li>
            ))}
          </ol>
          <ButtonLink to="/explore" variant="gradient" size="lg" className="mt-8">
            Bắt đầu khám phá <ArrowRight aria-hidden />
          </ButtonLink>
        </section>
      </div>
    </>
  );
}

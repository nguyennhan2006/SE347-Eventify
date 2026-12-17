import { CalendarDays, MapPin, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useCities } from '@/api/catalog';
import { Button } from '@/components/ui/button';

/** Keyword + city + date, submitted as URL params to /explore (BookEvent-style bar). */
export function HeroSearch() {
  const navigate = useNavigate();
  const { data: cities } = useCities();
  const [q, setQ] = useState('');
  const [city, setCity] = useState('');
  const [date, setDate] = useState('');

  function submit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (city) params.set('city', city);
    if (date) {
      params.set('from', date);
      params.set('to', date);
    }
    void navigate(`/explore${params.size ? `?${params}` : ''}`);
  }

  const cell =
    'flex min-w-0 items-center gap-2.5 px-4 py-3 [&_svg]:size-5 [&_svg]:shrink-0 [&_svg]:text-primary-soft';
  const control =
    'w-full min-w-0 bg-transparent text-sm text-fg placeholder:text-subtle focus:outline-none';

  return (
    <form
      onSubmit={submit}
      role="search"
      aria-label="Tìm sự kiện"
      className="grid gap-1 rounded-2xl border border-white/10 bg-surface/80 p-2 shadow-glow backdrop-blur-xl md:grid-cols-[1.6fr_1fr_1fr_auto] md:divide-x md:divide-line"
    >
      <label className={cell}>
        <Search aria-hidden />
        <span className="sr-only">Từ khóa</span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Tên sự kiện, nghệ sĩ, địa điểm..."
          className={control}
        />
      </label>
      <label className={cell}>
        <MapPin aria-hidden />
        <span className="sr-only">Thành phố</span>
        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className={`${control} cursor-pointer`}
        >
          <option value="">Mọi thành phố</option>
          {cities?.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </label>
      <label className={cell}>
        <CalendarDays aria-hidden />
        <span className="sr-only">Ngày</span>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={`${control} [color-scheme:dark]`}
        />
      </label>
      <Button type="submit" variant="gradient" size="lg" className="m-1 md:ml-2">
        <Search aria-hidden /> Tìm sự kiện
      </Button>
    </form>
  );
}

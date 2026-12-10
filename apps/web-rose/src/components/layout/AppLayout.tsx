import { Compass, LogOut, Ticket, UserRound } from 'lucide-react';
import { m } from 'motion/react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useLogout, useMe } from '@/api/auth';
import { Button, ButtonLink } from '@/components/ui/button';
import { cn } from '@/lib/cn';
import { TRANSITION } from '@/lib/motion';
import { errorMessage } from '@/lib/errors';

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      className={cn('flex items-center gap-2.5', className)}
      aria-label="Eventify - trang chủ"
    >
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className="font-display text-xl font-extrabold tracking-tight">
        Event<span className="text-gradient">ify</span>
      </span>
    </Link>
  );
}

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition-colors [&_svg]:size-4',
    isActive ? 'bg-surface-2 text-fg' : 'text-muted hover:text-fg',
  );

function UserMenu() {
  const { data: me, isPending } = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const location = useLocation();

  if (isPending) return <div className="h-9 w-28 animate-pulse-soft rounded-xl bg-surface-2" />;

  if (!me) {
    const next = encodeURIComponent(location.pathname + location.search);
    return (
      <div className="flex items-center gap-2">
        <ButtonLink to={`/login?next=${next}`} variant="ghost" size="sm">
          Đăng nhập
        </ButtonLink>
        <ButtonLink to={`/register?next=${next}`} size="sm" className="hidden sm:inline-flex">
          Đăng ký
        </ButtonLink>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <span className="hidden items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm md:flex">
        <UserRound className="size-4 text-primary-soft" aria-hidden />
        <span className="max-w-40 truncate">{me.fullName}</span>
      </span>
      <Button
        variant="ghost"
        size="icon"
        aria-label="Đăng xuất"
        title="Đăng xuất"
        loading={logout.isPending}
        onClick={() =>
          logout.mutate(undefined, {
            onSuccess: () => {
              toast.success('Đã đăng xuất');
              void navigate('/');
            },
            onError: (e) => toast.error(errorMessage(e)),
          })
        }
      >
        {!logout.isPending && <LogOut aria-hidden />}
      </Button>
    </div>
  );
}

function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        <Logo />
        <nav aria-label="Điều hướng chính" className="ml-2 flex items-center gap-1 sm:ml-6">
          <NavLink to="/explore" className={navClass}>
            <Compass aria-hidden />
            <span className="hidden sm:inline">Khám phá</span>
          </NavLink>
          <NavLink to="/me/tickets" className={navClass}>
            <Ticket aria-hidden />
            <span className="hidden sm:inline">Vé của tôi</span>
          </NavLink>
        </nav>
        <div className="ml-auto">
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className="mt-24 border-t border-line/70">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 text-sm text-muted sm:grid-cols-[1.5fr_1fr_1fr] sm:px-6">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-sm">
            Khám phá sự kiện, chọn đúng chỗ ngồi trên sơ đồ ghế và nhận vé điện tử ngay sau khi
            thanh toán.
          </p>
        </div>
        <div className="space-y-2">
          <h2 className="font-semibold text-fg">Khám phá</h2>
          <ul className="space-y-1.5">
            <li>
              <Link className="hover:text-fg" to="/explore?category=am-nhac">
                Âm nhạc
              </Link>
            </li>
            <li>
              <Link className="hover:text-fg" to="/explore?category=san-khau">
                Sân khấu
              </Link>
            </li>
            <li>
              <Link className="hover:text-fg" to="/explore?category=hoi-thao">
                Hội thảo
              </Link>
            </li>
          </ul>
        </div>
        <div className="space-y-2">
          <h2 className="font-semibold text-fg">Đồ án SE347</h2>
          <p>Dữ liệu sự kiện là dữ liệu mẫu. Thanh toán là cổng giả lập, không trừ tiền thật.</p>
        </div>
      </div>
    </footer>
  );
}

export function AppLayout() {
  const { pathname } = useLocation();
  return (
    <div className="flex min-h-dvh flex-col">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-primary px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Bỏ qua điều hướng
      </a>
      <Header />
      <main id="main" className="flex-1">
        {/* Opacity only: a transform here would break position:fixed bars inside pages. */}
        <m.div
          key={pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={TRANSITION.base}
        >
          <Outlet />
        </m.div>
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}

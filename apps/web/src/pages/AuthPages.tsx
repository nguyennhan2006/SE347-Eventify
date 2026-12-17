import { zodResolver } from '@hookform/resolvers/zod';
import { Armchair, QrCode, Zap } from 'lucide-react';
import type { ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { z } from 'zod';
import { useLogin, useMe, useRegister } from '@/api/auth';
import { Logo } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { fieldAria } from '@/components/ui/form-utils';
import { PHONE_PATTERN } from '@/features/checkout/checkout-schema';
import { isApiError } from '@/lib/api';
import { errorMessage } from '@/lib/errors';
import { safeNext } from '@/lib/redirect';

const DEMO = { email: 'demo@eventify.vn', password: 'Eventify@123' };

function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-6xl items-center gap-10 px-4 py-10 sm:px-6 lg:grid-cols-2">
      <div className="bg-hero hidden h-full flex-col justify-between rounded-3xl border border-line p-10 lg:flex">
        <Logo />
        <div>
          <h2 className="text-3xl leading-tight font-extrabold">
            Ghế đẹp không chờ ai. <span className="text-gradient">Đặt ngay trong vài phút.</span>
          </h2>
          <ul className="mt-6 space-y-3 text-muted">
            <li className="flex items-center gap-3">
              <Armchair className="size-5 text-primary-soft" aria-hidden /> Chọn ghế trên sơ đồ, xem
              giá từng khu
            </li>
            <li className="flex items-center gap-3">
              <Zap className="size-5 text-primary-soft" aria-hidden /> Ghế được giữ riêng cho bạn
              khi thanh toán
            </li>
            <li className="flex items-center gap-3">
              <QrCode className="size-5 text-primary-soft" aria-hidden /> Vé QR có ngay trong tài
              khoản
            </li>
          </ul>
        </div>
        <p className="text-xs text-subtle">Đồ án SE347 · dữ liệu mẫu</p>
      </div>
      <div className="mx-auto w-full max-w-md">
        <h1 className="text-3xl font-extrabold">{title}</h1>
        <div className="mt-2 text-muted">{subtitle}</div>
        <div className="mt-8">{children}</div>
      </div>
    </div>
  );
}

const loginSchema = z.object({
  email: z.email('Email không hợp lệ.'),
  password: z.string().min(1, 'Vui lòng nhập mật khẩu.'),
});
type LoginValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const { data: me } = useMe();
  const login = useLogin();
  const { register, handleSubmit, setValue, formState } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });
  const err = formState.errors;

  if (me) return <Navigate to={next} replace />;

  const onSubmit = handleSubmit((values) =>
    login.mutate(values, {
      onSuccess: (user) => {
        toast.success(`Chào mừng trở lại, ${user.fullName}!`);
        void navigate(next, { replace: true });
      },
    }),
  );

  return (
    <AuthShell
      title="Đăng nhập"
      subtitle={
        <>
          Chưa có tài khoản?{' '}
          <Link
            to={`/register?next=${encodeURIComponent(next)}`}
            className="font-semibold text-primary-soft hover:text-fg"
          >
            Đăng ký miễn phí
          </Link>
        </>
      }
    >
      <title>Đăng nhập · Eventify</title>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        {login.isError && (
          <p role="alert" className="rounded-xl bg-highlight/10 px-4 py-3 text-sm text-highlight">
            {errorMessage(login.error)}
          </p>
        )}
        <Field id="email" label="Email" error={err.email?.message}>
          <Input
            {...fieldAria('email', err.email?.message)}
            type="email"
            autoComplete="email"
            {...register('email')}
          />
        </Field>
        <Field id="password" label="Mật khẩu" error={err.password?.message}>
          <Input
            {...fieldAria('password', err.password?.message)}
            type="password"
            autoComplete="current-password"
            {...register('password')}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={login.isPending}>
          Đăng nhập
        </Button>
      </form>
      <div className="mt-6 rounded-2xl border border-dashed border-line p-4 text-sm text-muted">
        <p>
          Tài khoản thử: <span className="font-mono text-fg">{DEMO.email}</span> /{' '}
          <span className="font-mono text-fg">{DEMO.password}</span>
        </p>
        <button
          type="button"
          className="mt-2 font-semibold text-primary-soft hover:text-fg"
          onClick={() => {
            setValue('email', DEMO.email, { shouldValidate: true });
            setValue('password', DEMO.password, { shouldValidate: true });
          }}
        >
          Điền tài khoản thử
        </button>
      </div>
    </AuthShell>
  );
}

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Họ tên cần ít nhất 2 ký tự.').max(100),
  email: z.email('Email không hợp lệ.'),
  phone: z
    .string()
    .trim()
    .refine(
      (v) => v === '' || PHONE_PATTERN.test(v),
      'Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84.',
    ),
  password: z
    .string()
    .min(8, 'Mật khẩu cần ít nhất 8 ký tự.')
    .max(72, 'Mật khẩu tối đa 72 ký tự.')
    .regex(/[A-Za-z]/, 'Mật khẩu cần có chữ cái.')
    .regex(/\d/, 'Mật khẩu cần có chữ số.'),
});
type RegisterValues = z.infer<typeof registerSchema>;

export function RegisterPage() {
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));
  const navigate = useNavigate();
  const { data: me } = useMe();
  const signUp = useRegister();
  const { register, handleSubmit, setError, formState } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  });
  const err = formState.errors;

  if (me) return <Navigate to={next} replace />;

  const onSubmit = handleSubmit(({ phone, ...rest }) =>
    signUp.mutate(
      { ...rest, ...(phone ? { phone } : {}) },
      {
        onSuccess: (user) => {
          toast.success(`Tạo tài khoản thành công. Xin chào ${user.fullName}!`);
          void navigate(next, { replace: true });
        },
        onError: (error) => {
          if (isApiError(error) && error.code === 'EMAIL_TAKEN') {
            setError('email', { message: errorMessage(error) });
          } else if (isApiError(error) && error.code === 'VALIDATION_ERROR') {
            for (const [field, message] of Object.entries(error.fields)) {
              if (field in registerSchema.shape)
                setError(field as keyof RegisterValues, { message });
            }
          } else {
            toast.error(errorMessage(error));
          }
        },
      },
    ),
  );

  return (
    <AuthShell
      title="Tạo tài khoản"
      subtitle={
        <>
          Đã có tài khoản?{' '}
          <Link
            to={`/login?next=${encodeURIComponent(next)}`}
            className="font-semibold text-primary-soft hover:text-fg"
          >
            Đăng nhập
          </Link>
        </>
      }
    >
      <title>Đăng ký · Eventify</title>
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field id="fullName" label="Họ và tên" error={err.fullName?.message}>
          <Input
            {...fieldAria('fullName', err.fullName?.message)}
            autoComplete="name"
            {...register('fullName')}
          />
        </Field>
        <Field id="email" label="Email" error={err.email?.message}>
          <Input
            {...fieldAria('email', err.email?.message)}
            type="email"
            autoComplete="email"
            {...register('email')}
          />
        </Field>
        <Field
          id="phone"
          label="Số điện thoại (không bắt buộc)"
          error={err.phone?.message}
          hint="Tự điền vào thông tin người nhận vé khi thanh toán."
        >
          <Input
            {...fieldAria('phone', err.phone?.message)}
            type="tel"
            autoComplete="tel"
            {...register('phone')}
          />
        </Field>
        <Field
          id="password"
          label="Mật khẩu"
          error={err.password?.message}
          hint="Ít nhất 8 ký tự, có cả chữ và số."
        >
          <Input
            {...fieldAria('password', err.password?.message)}
            type="password"
            autoComplete="new-password"
            {...register('password')}
          />
        </Field>
        <Button type="submit" size="lg" className="w-full" loading={signUp.isPending}>
          Tạo tài khoản
        </Button>
      </form>
    </AuthShell>
  );
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  email,
  form,
  FormField,
  maxLength,
  minLength,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { errorCode, errorMessage, fieldErrorsOf, safeNext } from '../../core/api';
import { Auth } from '../../core/auth';
import { fieldError, PHONE_PATTERN } from '../../core/forms';
import { Toasts } from '../../core/toast';
import { AuthShell } from './auth-shell';

@Component({
  selector: 'app-register-page',
  imports: [AuthShell, FormField, RouterLink],
  template: `
    <app-auth-shell heading="Tạo tài khoản">
      <span sub>
        Đã có tài khoản?
        <a routerLink="/login" [queryParams]="{ next: target() }" class="switch">Đăng nhập</a>
      </span>

      <form novalidate (submit)="onSubmit($event)">
        <div class="form-row">
          <label for="fullName">Họ và tên</label>
          <input id="fullName" class="field" autocomplete="name" [formField]="f.fullName" />
          @if (err(f.fullName); as m) {
            <p class="error">{{ m }}</p>
          }
        </div>
        <div class="form-row">
          <label for="email">Email</label>
          <input id="email" class="field" type="email" autocomplete="email" [formField]="f.email" />
          @if (err(f.email); as m) {
            <p class="error">{{ m }}</p>
          }
        </div>
        <div class="form-row">
          <label for="phone">Số điện thoại (không bắt buộc)</label>
          <input id="phone" class="field" type="tel" autocomplete="tel" [formField]="f.phone" />
          @if (err(f.phone); as m) {
            <p class="error">{{ m }}</p>
          } @else {
            <p class="hint">Tự điền vào thông tin người nhận vé khi thanh toán.</p>
          }
        </div>
        <div class="form-row">
          <label for="password">Mật khẩu</label>
          <input
            id="password"
            class="field"
            type="password"
            autocomplete="new-password"
            [formField]="f.password"
          />
          @if (err(f.password); as m) {
            <p class="error">{{ m }}</p>
          } @else {
            <p class="hint">Ít nhất 8 ký tự, có cả chữ và số.</p>
          }
        </div>
        <button type="submit" class="btn btn-primary btn-lg" [disabled]="f().submitting()">
          @if (f().submitting()) {
            <span class="btn-spinner"></span>
          }
          Tạo tài khoản
        </button>
      </form>
    </app-auth-shell>
  `,
  styleUrl: './auth.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegisterPage {
  readonly next = input<string>();
  protected readonly target = computed(() => safeNext(this.next()));

  private readonly auth = inject(Auth);
  private readonly toasts = inject(Toasts);

  protected readonly model = signal({ fullName: '', email: '', phone: '', password: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.fullName, { message: 'Vui lòng nhập họ tên.' });
    minLength(p.fullName, 2, { message: 'Họ tên cần ít nhất 2 ký tự.' });
    maxLength(p.fullName, 100, { message: 'Họ tên tối đa 100 ký tự.' });
    required(p.email, { message: 'Vui lòng nhập email.' });
    email(p.email, { message: 'Email không hợp lệ.' });
    validate(p.phone, ({ value }) =>
      value() && !PHONE_PATTERN.test(value().trim())
        ? { kind: 'phone', message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0 hoặc +84.' }
        : null,
    );
    minLength(p.password, 8, { message: 'Mật khẩu cần ít nhất 8 ký tự.' });
    maxLength(p.password, 72, { message: 'Mật khẩu tối đa 72 ký tự.' });
    validate(p.password, ({ value }) =>
      /[A-Za-z]/.test(value()) && /\d/.test(value())
        ? null
        : { kind: 'mix', message: 'Mật khẩu cần có cả chữ và số.' },
    );
  });

  constructor() {
    const router = inject(Router);
    effect(() => {
      if (this.auth.user()) void router.navigateByUrl(this.target(), { replaceUrl: true });
    });
  }

  protected async onSubmit(e: Event): Promise<void> {
    e.preventDefault();
    await submit(this.f, async () => {
      const { phone, ...rest } = this.model();
      try {
        const user = await this.auth.register({
          ...rest,
          ...(phone.trim() ? { phone: phone.trim() } : {}),
        });
        this.toasts.show(`Tạo tài khoản thành công. Xin chào ${user.fullName}!`, 'success');
        return undefined;
      } catch (error) {
        // Server-side errors go back onto the fields, like the client-side ones.
        if (errorCode(error) === 'EMAIL_TAKEN') {
          return { kind: 'server', message: errorMessage(error), fieldTree: this.f.email };
        }
        const fields = fieldErrorsOf(error);
        const keys = ['fullName', 'email', 'phone', 'password'] as const;
        const mapped = keys
          .filter((k) => fields[k])
          .map((k) => ({ kind: 'server', message: fields[k], fieldTree: this.f[k] }));
        if (mapped.length) return mapped;
        this.toasts.show(errorMessage(error), 'error');
        return undefined;
      }
    });
  }

  protected readonly err = fieldError;
}

import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
} from '@angular/core';
import { email, form, FormField, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { LucideCircleAlert } from '@lucide/angular';
import { errorMessage, safeNext } from '../../core/api';
import { Auth } from '../../core/auth';
import { fieldError } from '../../core/forms';
import { Toasts } from '../../core/toast';
import { AuthShell } from './auth-shell';

const DEMO = { email: 'demo@eventify.vn', password: 'Eventify@123' };

/** Signal Forms (Angular 21): the model is a plain signal, rules live in a schema function. */
@Component({
  selector: 'app-login-page',
  imports: [AuthShell, FormField, RouterLink, LucideCircleAlert],
  template: `
    <app-auth-shell heading="Đăng nhập">
      <span sub>
        Chưa có tài khoản?
        <a routerLink="/register" [queryParams]="{ next: target() }" class="switch"
          >Đăng ký miễn phí</a
        >
      </span>

      <form novalidate (submit)="onSubmit($event)">
        @if (serverError(); as msg) {
          <p class="alert" role="alert">
            <svg lucideCircleAlert aria-hidden="true"></svg> {{ msg }}
          </p>
        }
        <div class="form-row">
          <label for="email">Email</label>
          <input id="email" class="field" type="email" autocomplete="email" [formField]="f.email" />
          @if (err(f.email); as m) {
            <p class="error">{{ m }}</p>
          }
        </div>
        <div class="form-row">
          <label for="password">Mật khẩu</label>
          <input
            id="password"
            class="field"
            type="password"
            autocomplete="current-password"
            [formField]="f.password"
          />
          @if (err(f.password); as m) {
            <p class="error">{{ m }}</p>
          }
        </div>
        <button type="submit" class="btn btn-primary btn-lg" [disabled]="f().submitting()">
          @if (f().submitting()) {
            <span class="btn-spinner"></span>
          }
          Đăng nhập
        </button>
      </form>

      <div class="demo">
        <p>
          Tài khoản thử: <code>{{ demo.email }}</code> / <code>{{ demo.password }}</code>
        </p>
        <button type="button" (click)="model.set({ email: demo.email, password: demo.password })">
          Điền tài khoản thử
        </button>
      </div>
    </app-auth-shell>
  `,
  styleUrl: './auth.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  /** ?next= from the URL (component input binding). */
  readonly next = input<string>();
  protected readonly target = computed(() => safeNext(this.next()));

  private readonly auth = inject(Auth);
  private readonly toasts = inject(Toasts);
  protected readonly demo = DEMO;
  protected readonly serverError = signal<string | null>(null);

  protected readonly model = signal({ email: '', password: '' });
  protected readonly f = form(this.model, (p) => {
    required(p.email, { message: 'Vui lòng nhập email.' });
    email(p.email, { message: 'Email không hợp lệ.' });
    required(p.password, { message: 'Vui lòng nhập mật khẩu.' });
  });

  constructor() {
    // Signed in (already, or just now): continue to where the user was going.
    const router = inject(Router);
    effect(() => {
      if (this.auth.user()) void router.navigateByUrl(this.target(), { replaceUrl: true });
    });
  }

  protected async onSubmit(e: Event): Promise<void> {
    e.preventDefault();
    this.serverError.set(null);
    await submit(this.f, async () => {
      try {
        const user = await this.auth.login(this.model());
        this.toasts.show(`Chào mừng trở lại, ${user.fullName}!`, 'success');
      } catch (error) {
        this.serverError.set(errorMessage(error));
      }
      return undefined;
    });
  }

  protected readonly err = fieldError;
}

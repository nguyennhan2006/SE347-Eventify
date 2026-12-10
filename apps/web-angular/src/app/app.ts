import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  type ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {
  LucideCalendarClock,
  LucideCircleAlert,
  LucideCircleCheck,
  LucideCompass,
  LucideMicVocal,
  LucideInfo,
  LucideLogIn,
  LucideLogOut,
  LucideTicket,
  LucideX,
} from '@lucide/angular';
import { Auth } from './core/auth';
import { Timeline } from './core/timeline';
import { Toasts } from './core/toast';
import { Glass } from './shared/glass';

@Component({
  selector: 'app-root',
  imports: [
    Glass,
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    LucideCompass,
    LucideMicVocal,
    LucideCalendarClock,
    LucideTicket,
    LucideLogIn,
    LucideLogOut,
    LucideCircleCheck,
    LucideCircleAlert,
    LucideInfo,
    LucideX,
  ],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly toasts = inject(Toasts);
  protected readonly timeline = inject(Timeline);
  protected readonly user = this.auth.user;
  protected readonly meLoading = this.auth.me.isLoading;
  protected readonly initials = computed(() =>
    (this.user()?.fullName ?? '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(-2)
      .map((w) => w[0]!.toUpperCase())
      .join(''),
  );

  /** A manual popover sits in the top layer: toasts stay above dialogs and other popovers. */
  private readonly toastList = viewChild.required<ElementRef<HTMLElement>>('toastList');

  constructor() {
    afterNextRender(() => this.toastList().nativeElement.showPopover());
  }

  protected async logout(): Promise<void> {
    await this.auth.logout();
    this.toasts.show('Đã đăng xuất.');
    void this.router.navigateByUrl('/');
  }
}

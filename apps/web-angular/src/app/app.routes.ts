import { Routes } from '@angular/router';
import { authGuard } from './core/auth';

/** Every page is lazy-loaded; route params and query params arrive as component inputs. */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Eventify - Khám phá sự kiện, chọn ghế, nhận vé tức thì',
    loadComponent: () => import('./pages/home/home-page').then((m) => m.HomePage),
  },
  {
    path: 'explore',
    title: 'Khám phá sự kiện · Eventify',
    loadComponent: () => import('./pages/explore/explore-page').then((m) => m.ExplorePage),
  },
  {
    path: 'artists',
    title: 'Nghệ sĩ · Eventify',
    loadComponent: () => import('./pages/artists/artists-page').then((m) => m.ArtistsPage),
  },
  {
    path: 'artists/:slug',
    loadComponent: () => import('./pages/artists/artist-page').then((m) => m.ArtistPage),
  },
  {
    path: 'events/:slug',
    loadComponent: () =>
      import('./pages/event-detail/event-detail-page').then((m) => m.EventDetailPage),
  },
  {
    path: 'sessions/:sessionId/seats',
    loadComponent: () => import('./pages/seats/seat-page').then((m) => m.SeatPage),
  },
  {
    path: 'login',
    title: 'Đăng nhập · Eventify',
    loadComponent: () => import('./pages/auth/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    title: 'Đăng ký · Eventify',
    loadComponent: () => import('./pages/auth/register-page').then((m) => m.RegisterPage),
  },
  {
    path: '',
    canActivate: [authGuard],
    children: [
      {
        path: 'checkout/:bookingId',
        title: 'Thanh toán · Eventify',
        loadComponent: () => import('./pages/checkout/checkout-page').then((m) => m.CheckoutPage),
      },
      {
        path: 'orders/:orderId',
        title: 'Đặt vé thành công · Eventify',
        loadComponent: () => import('./pages/order/order-page').then((m) => m.OrderPage),
      },
      {
        path: 'me/tickets',
        title: 'Vé của tôi · Eventify',
        loadComponent: () => import('./pages/tickets/my-tickets-page').then((m) => m.MyTicketsPage),
      },
      {
        path: 'me/timeline',
        title: 'Lịch của tôi · Eventify',
        loadComponent: () => import('./pages/timeline/timeline-page').then((m) => m.TimelinePage),
      },
      {
        path: 'me/tickets/:code',
        title: 'Vé điện tử · Eventify',
        loadComponent: () =>
          import('./pages/tickets/ticket-detail-page').then((m) => m.TicketDetailPage),
      },
    ],
  },
  {
    path: '**',
    title: 'Không tìm thấy trang · Eventify',
    loadComponent: () => import('./pages/not-found-page').then((m) => m.NotFoundPage),
  },
];

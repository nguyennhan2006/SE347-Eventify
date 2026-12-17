import { createBrowserRouter } from 'react-router';
import { AppLayout } from '@/components/layout/AppLayout';
import { RequireAuth } from '@/components/layout/RequireAuth';
import { PageSpinner } from '@/components/ui/misc';
import { EventDetailPage } from '@/pages/EventDetailPage';
import { ExplorePage } from '@/pages/ExplorePage';
import { HomePage } from '@/pages/HomePage';
import { NotFoundPage, RouteErrorPage } from '@/pages/NotFoundPage';

/**
 * Browsing pages ship in the main bundle; forms (auth, checkout: zod + react-hook-form)
 * and the booking flow (seat map, QR tickets) are split out and loaded on demand.
 */
export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouteErrorPage />,
    hydrateFallbackElement: <PageSpinner />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'explore', element: <ExplorePage /> },
      { path: 'events/:slug', element: <EventDetailPage /> },
      {
        path: 'sessions/:sessionId/seats',
        lazy: async () => ({
          Component: (await import('@/pages/SeatSelectionPage')).SeatSelectionPage,
        }),
      },
      {
        path: 'login',
        lazy: async () => ({ Component: (await import('@/pages/AuthPages')).LoginPage }),
      },
      {
        path: 'register',
        lazy: async () => ({ Component: (await import('@/pages/AuthPages')).RegisterPage }),
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: 'checkout/:bookingId',
            lazy: async () => ({ Component: (await import('@/pages/CheckoutPage')).CheckoutPage }),
          },
          {
            path: 'orders/:orderId',
            lazy: async () => ({ Component: (await import('@/pages/OrderPage')).OrderPage }),
          },
          {
            path: 'me/tickets',
            lazy: async () => ({
              Component: (await import('@/pages/MyTicketsPage')).MyTicketsPage,
            }),
          },
          {
            path: 'me/tickets/:code',
            lazy: async () => ({
              Component: (await import('@/pages/TicketDetailPage')).TicketDetailPage,
            }),
          },
        ],
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';

import { routes } from './app.routes';
import { STATIC_DATA } from './core/static-data';

// No zone.js (Angular 21 default): signals tell Angular exactly what to re-render.
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(
      routes,
      // Query params arrive as component inputs: the URL is the filter state.
      withComponentInputBinding(),
      // Every navigation runs inside document.startViewTransition().
      withViewTransitions({
        skipInitialTransition: true,
        // Same route, other query params (a filter change): tag the transition so CSS
        // can skip the page cross-fade (:active-view-transition-type(same-page)).
        onViewTransitionCreated: ({ transition, from, to }) => {
          if (from.firstChild?.routeConfig === to.firstChild?.routeConfig) {
            (transition as { types?: Set<string> }).types?.add('same-page');
          }
        },
      }),
    ),
    // STATIC_DATA is empty except in the `prototype` build (static hosting, saved data).
    provideHttpClient(withFetch(), withInterceptors(STATIC_DATA)),
  ],
};

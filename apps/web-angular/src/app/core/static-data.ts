import type { HttpInterceptorFn } from '@angular/common/http';

/**
 * Interceptors that answer the API from saved JSON instead of the server. None here: the
 * `prototype` build configuration swaps in static-data.prototype.ts (see angular.json).
 */
export const STATIC_DATA: HttpInterceptorFn[] = [];

import { HttpClient, httpResource } from '@angular/common/http';
import { computed, inject, Injectable } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import type { DataEnvelope, LoginRequest, RegisterRequest, UserDto } from '@eventify/contracts';
import { catchError, firstValueFrom, map, of } from 'rxjs';
import { API } from './api';

/** The signed-in user, shared by the header, the guard and the booking pages. */
@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);

  /** 401 for guests: the resource is then in its error state and hasValue() is false. */
  readonly me = httpResource<DataEnvelope<UserDto>>(() => `${API}/auth/me`);
  readonly user = computed(() => (this.me.hasValue() ? this.me.value().data : null));

  async login(body: LoginRequest): Promise<UserDto> {
    const res = await firstValueFrom(
      this.http.post<DataEnvelope<UserDto>>(`${API}/auth/login`, body),
    );
    this.me.set(res);
    return res.data;
  }

  async register(body: RegisterRequest): Promise<UserDto> {
    const res = await firstValueFrom(
      this.http.post<DataEnvelope<UserDto>>(`${API}/auth/register`, body),
    );
    this.me.set(res);
    return res.data;
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post(`${API}/auth/logout`, null));
    this.me.reload();
  }
}

/** Private routes: guests go to /login and come back through ?next=. */
export const authGuard: CanActivateFn = (_route, state) => {
  const router = inject(Router);
  return inject(HttpClient)
    .get(`${API}/auth/me`)
    .pipe(
      map(() => true),
      catchError(() => of(router.createUrlTree(['/login'], { queryParams: { next: state.url } }))),
    );
};

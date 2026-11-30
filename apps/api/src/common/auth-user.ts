import type { Role } from '@eventify/contracts';
import type { Request } from 'express';

export const AUTH_COOKIE = 'eventify_token';

export interface AuthUser {
  id: string;
  role: Role;
}

export interface JwtPayload {
  sub: string;
  role: Role;
}

export type AuthedRequest = Request & { user?: AuthUser };

/** Browser clients send an HttpOnly cookie; Postman/tests may use a Bearer header. */
export function extractToken(req: Request): string | undefined {
  const cookies = req.cookies as Record<string, string | undefined> | undefined;
  const fromCookie = cookies?.[AUTH_COOKIE];
  if (fromCookie) return fromCookie;
  const header = req.headers.authorization;
  return header?.startsWith('Bearer ') ? header.slice(7) : undefined;
}

import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Role } from '@eventify/contracts';
import { AuthedRequest, AuthUser, extractToken, JwtPayload } from '../auth-user';
import { forbidden, unauthorized } from '../errors/app.exception';
import { ROLES_KEY } from '../decorators/roles.decorator';

async function readUser(jwt: JwtService, req: AuthedRequest): Promise<AuthUser | undefined> {
  const token = extractToken(req);
  if (!token) return undefined;
  try {
    const payload = await jwt.verifyAsync<JwtPayload>(token);
    return { id: payload.sub, role: payload.role };
  } catch {
    return undefined;
  }
}

/** Requires a valid JWT (cookie or Bearer). Honours @Roles(...) when present. */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    const user = await readUser(this.jwt, req);
    if (!user) throw unauthorized();
    req.user = user;
    const roles = this.reflector.getAllAndOverride<Role[] | undefined>(ROLES_KEY, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);
    if (roles && !roles.includes(user.role)) throw forbidden();
    return true;
  }
}

/** Attaches the user when a valid token is present, but never blocks the request. */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    req.user = await readUser(this.jwt, req);
    return true;
  }
}

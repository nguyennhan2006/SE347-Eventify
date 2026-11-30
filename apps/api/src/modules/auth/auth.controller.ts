import { Body, Controller, Get, HttpCode, Post, Res, UseGuards } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { User } from '@prisma/client';
import type { CookieOptions, Response } from 'express';
import type { DataEnvelope, UserDto } from '@eventify/contracts';
import { AUTH_COOKIE, type AuthUser } from '../../common/auth-user';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AppConfig } from '../../config/app-config';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthService, toUserDto } from './auth.service';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Post('register')
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataEnvelope<UserDto>> {
    const user = await this.auth.register(dto);
    await this.setSessionCookie(res, user);
    return { data: toUserDto(user) };
  }

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ): Promise<DataEnvelope<UserDto>> {
    const user = await this.auth.login(dto);
    await this.setSessionCookie(res, user);
    return { data: toUserDto(user) };
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(AUTH_COOKIE, this.cookieOptions());
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: AuthUser): Promise<DataEnvelope<UserDto>> {
    return { data: await this.auth.me(user.id) };
  }

  /** HttpOnly so page scripts (and XSS) cannot read the token; SameSite=Lax blocks CSRF posts. */
  private cookieOptions(): CookieOptions {
    return { httpOnly: true, sameSite: 'lax', secure: this.config.cookieSecure, path: '/' };
  }

  private async setSessionCookie(res: Response, user: User) {
    const token = await this.auth.sign(user);
    res.cookie(AUTH_COOKIE, token, {
      ...this.cookieOptions(),
      maxAge: this.config.jwtExpiresInDays * 24 * 60 * 60 * 1000,
    });
  }
}

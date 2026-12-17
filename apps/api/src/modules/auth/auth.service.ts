import { HttpStatus, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, type User } from '@prisma/client';
import * as argon2 from 'argon2';
import type { UserDto } from '@eventify/contracts';
import type { JwtPayload } from '../../common/auth-user';
import { AppException, unauthorized } from '../../common/errors/app.exception';
import { PrismaService } from '../../database/prisma.service';
import type { LoginDto, RegisterDto } from './auth.dto';

export const toUserDto = (u: User): UserDto => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  phone: u.phone,
  role: u.role,
});

const emailTaken = () =>
  new AppException(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'Email is already registered');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<User> {
    const exists = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (exists) throw emailTaken();
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    try {
      return await this.prisma.user.create({
        data: { email: dto.email, fullName: dto.fullName, phone: dto.phone, passwordHash },
      });
    } catch (err) {
      // Two concurrent sign-ups with the same email: the unique index decides.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw emailTaken();
      }
      throw err;
    }
  }

  async login(dto: LoginDto): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    const ok = user ? await argon2.verify(user.passwordHash, dto.password) : false;
    if (!user || !ok) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'Email or password is incorrect',
      );
    }
    return user;
  }

  async me(userId: string): Promise<UserDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw unauthorized();
    return toUserDto(user);
  }

  sign(user: Pick<User, 'id' | 'role'>): Promise<string> {
    const payload: JwtPayload = { sub: user.id, role: user.role };
    return this.jwt.signAsync(payload);
  }
}

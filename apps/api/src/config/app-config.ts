import { Global, Injectable, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

/** Typed, validated view of the environment. Fails fast on boot if something is missing. */
@Injectable()
export class AppConfig {
  readonly port: number;
  readonly webOrigin: string;
  readonly jwtSecret: string;
  readonly jwtExpiresInDays: number;
  readonly cookieSecure: boolean;
  readonly holdMinutes: number;
  readonly maxSeatsPerBooking: number;
  readonly serviceFeePerTicket: number;

  constructor(config: ConfigService) {
    const int = (key: string, fallback: number) => {
      const raw = config.get<string>(key);
      const value = raw === undefined || raw === '' ? fallback : Number(raw);
      if (!Number.isInteger(value) || value < 0) {
        throw new Error(`Env ${key} must be a non-negative integer`);
      }
      return value;
    };
    const secret = config.get<string>('JWT_SECRET') ?? '';
    if (secret.length < 32) throw new Error('Env JWT_SECRET must be at least 32 characters');

    this.port = int('PORT', 3100);
    this.webOrigin = config.get<string>('WEB_ORIGIN') ?? 'http://localhost:5173';
    this.jwtSecret = secret;
    this.jwtExpiresInDays = int('JWT_EXPIRES_IN_DAYS', 7);
    this.cookieSecure = config.get<string>('COOKIE_SECURE') === 'true';
    this.holdMinutes = int('HOLD_MINUTES', 5);
    this.maxSeatsPerBooking = int('MAX_SEATS_PER_BOOKING', 6);
    this.serviceFeePerTicket = int('SERVICE_FEE_PER_TICKET', 10_000);
  }
}

@Global()
@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true })],
  providers: [AppConfig],
  exports: [AppConfig],
})
export class AppConfigModule {}

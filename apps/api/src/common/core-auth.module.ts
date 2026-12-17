import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AppConfig } from '../config/app-config';
import { JwtAuthGuard, OptionalAuthGuard } from './guards/jwt-auth.guard';

/** JWT signing/verification shared by every feature module. */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [AppConfig],
      useFactory: (config: AppConfig) => ({
        secret: config.jwtSecret,
        signOptions: { expiresIn: `${config.jwtExpiresInDays}d` },
      }),
    }),
  ],
  providers: [JwtAuthGuard, OptionalAuthGuard],
  exports: [JwtModule, JwtAuthGuard, OptionalAuthGuard],
})
export class CoreAuthModule {}

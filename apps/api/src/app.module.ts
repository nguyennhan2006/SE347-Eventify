import { Module } from '@nestjs/common';
import { AppConfigModule } from './config/app-config';
import { PrismaModule } from './database/prisma.service';
import { HealthModule } from './modules/health/health.controller';

/** Modular monolith (ADR-003): one deployable, one module per business capability. */
@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    HealthModule,
  ],
})
export class AppModule {}

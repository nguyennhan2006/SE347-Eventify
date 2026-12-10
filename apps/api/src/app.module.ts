import { Module } from '@nestjs/common';
import { CoreAuthModule } from './common/core-auth.module';
import { AppConfigModule } from './config/app-config';
import { PrismaModule } from './database/prisma.service';
import { AuthModule } from './modules/auth/auth.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { HealthModule } from './modules/health/health.controller';
import { OrdersModule } from './modules/orders/orders.module';
import { SessionsModule } from './modules/sessions/sessions.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { TimelineModule } from './modules/timeline/timeline.module';
import { ArtistsModule } from './modules/artists/artists.module';

/** Modular monolith (ADR-003): one deployable, one module per business capability. */
@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    CoreAuthModule,
    HealthModule,
    AuthModule,
    CatalogModule,
    SessionsModule,
    BookingsModule,
    OrdersModule,
    TicketsModule,
    TimelineModule,
    ArtistsModule,
  ],
})
export class AppModule {}

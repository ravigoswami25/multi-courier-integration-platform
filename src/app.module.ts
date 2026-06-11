import { Module } from '@nestjs/common';
import { ConfigModule } from './config/config.module';
import { DatabaseModule } from './database/database.module';
import { CourierModule } from './couriers/factory/courier.module';
import { HealthModule } from './modules/health/health.module';
import { OrdersModule } from './modules/orders/orders.module';
import { BatchesModule } from './modules/batches/batches.module';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    CourierModule,
    HealthModule,
    OrdersModule,
    BatchesModule,
  ],
})
export class AppModule {}

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '../src/config/config.module';
import { CourierModule } from '../src/couriers/factory/courier.module';
import { Order } from '../src/database/entities/order.entity';
import { TrackingHistory } from '../src/database/entities/tracking-history.entity';
import { Batch } from '../src/database/entities/batch.entity';
import { BatchItem } from '../src/database/entities/batch-item.entity';
import { HealthModule } from '../src/modules/health/health.module';
import { OrdersModule } from '../src/modules/orders/orders.module';
import { BatchesModule } from '../src/modules/batches/batches.module';

@Module({
  imports: [
    ConfigModule,
    TypeOrmModule.forRoot({
      type: 'better-sqlite3',
      database: ':memory:',
      entities: [Order, TrackingHistory, Batch, BatchItem],
      synchronize: true,
      dropSchema: true,
    }),
    CourierModule,
    HealthModule,
    OrdersModule,
    BatchesModule,
  ],
})
export class E2eTestModule {}

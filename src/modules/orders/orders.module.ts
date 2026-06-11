import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CourierModule } from '../../couriers/factory/courier.module';
import { Order } from '../../database/entities/order.entity';
import { TrackingHistory } from '../../database/entities/tracking-history.entity';
import { BatchesModule } from '../batches/batches.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Order, TrackingHistory]),
    CourierModule,
    forwardRef(() => BatchesModule),
  ],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}

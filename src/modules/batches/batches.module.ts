import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BatchItem } from '../../database/entities/batch-item.entity';
import { Batch } from '../../database/entities/batch.entity';
import { OrdersModule } from '../orders/orders.module';
import { BatchService } from './batch.service';
import { BatchesController } from './batches.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Batch, BatchItem]),
    forwardRef(() => OrdersModule),
  ],
  controllers: [BatchesController],
  providers: [BatchService],
  exports: [BatchService],
})
export class BatchesModule {}

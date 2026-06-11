import {
  forwardRef,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { runWithConcurrency } from '../../common/utils/concurrency';
import { CreateOrderDto } from '../../common/dto/create-order.dto';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { BatchItemStatus } from '../../common/enums/batch-item-status.enum';
import { BatchStatus } from '../../common/enums/batch-status.enum';
import { BatchItem } from '../../database/entities/batch-item.entity';
import { Batch } from '../../database/entities/batch.entity';
import { OrdersService } from '../orders/orders.service';

@Injectable()
export class BatchService {
  private readonly logger = new Logger(BatchService.name);

  constructor(
    @InjectRepository(Batch)
    private readonly batchRepository: Repository<Batch>,
    @InjectRepository(BatchItem)
    private readonly batchItemRepository: Repository<BatchItem>,
    @Inject(forwardRef(() => OrdersService))
    private readonly ordersService: OrdersService,
    private readonly configService: ConfigService,
  ) {}

  async createBatch(orders: CreateOrderDto[], requestId?: string) {
    const batch = await this.batchRepository.save(
      this.batchRepository.create({
        status: BatchStatus.PENDING,
        totalCount: orders.length,
      }),
    );

    const items = await this.batchItemRepository.save(
      orders.map((order) =>
        this.batchItemRepository.create({
          batchId: batch.id,
          orderId: order.order_id,
          status: BatchItemStatus.PENDING,
        }),
      ),
    );

    void this.processBatch(batch.id, orders, items, requestId);

    return {
      batch_id: batch.id,
      status: BatchStatus.PENDING,
      total_count: orders.length,
      message: 'Batch accepted for processing. Poll GET /api/v1/batches/:batch_id for results.',
    };
  }

  async getBatch(batchId: string) {
    const batch = await this.batchRepository.findOne({
      where: { id: batchId },
      relations: { items: true },
    });

    if (!batch) {
      throw new AppException(
        ErrorCode.BATCH_NOT_FOUND,
        `Batch not found: ${batchId}`,
        HttpStatus.NOT_FOUND,
      );
    }

    return {
      batch_id: batch.id,
      status: batch.status,
      total_count: batch.totalCount,
      success_count: batch.successCount,
      failure_count: batch.failureCount,
      created_at: batch.createdAt,
      updated_at: batch.updatedAt,
      items: (batch.items ?? []).map((item) => ({
        order_id: item.orderId,
        status: item.status,
        result: item.result,
        error: item.error,
      })),
    };
  }

  private async processBatch(
    batchId: string,
    orders: CreateOrderDto[],
    items: BatchItem[],
    requestId?: string,
  ) {
    await this.batchRepository.update(batchId, {
      status: BatchStatus.PROCESSING,
    });

    const concurrency = this.configService.get<number>('bulkConcurrency', 10);
    const orderMap = new Map(orders.map((o) => [o.order_id, o]));

    const results = await runWithConcurrency(
      items.map((item) => async () => {
        const orderDto = orderMap.get(item.orderId);
        if (!orderDto) {
          throw new Error(`Order payload missing for ${item.orderId}`);
        }

        try {
          const result = await this.ordersService.createOrder(
            orderDto,
            requestId,
          );

          await this.batchItemRepository.update(item.id, {
            status: BatchItemStatus.SUCCESS,
            internalOrderId: result.id,
            result: result as never,
              error: undefined,
          });

          return { success: true };
        } catch (error) {
          const errorPayload = this.toErrorPayload(error);
          await this.batchItemRepository.update(item.id, {
            status: BatchItemStatus.FAILED,
            error: errorPayload as never,
          });

          this.logger.error(
            `Batch item failed | batch_id=${batchId} order_id=${item.orderId} request_id=${requestId ?? 'unknown'}`,
            error instanceof Error ? error.stack : undefined,
          );

          return { success: false };
        }
      }),
      concurrency,
    );

    const successCount = results.filter(
      (r) => r.status === 'fulfilled' && r.value?.success,
    ).length;
    const failureCount = items.length - successCount;

    let status = BatchStatus.COMPLETED;
    if (failureCount > 0 && successCount > 0) {
      status = BatchStatus.PARTIAL_FAILURE;
    } else if (failureCount === items.length) {
      status = BatchStatus.PARTIAL_FAILURE;
    }

    await this.batchRepository.update(batchId, {
      status,
      successCount,
      failureCount,
    });
  }

  private toErrorPayload(error: unknown): Record<string, unknown> {
    if (error instanceof AppException) {
      const response = error.getResponse() as Record<string, unknown>;
      return {
        code: response.code,
        message: error.message,
        details: response.details,
      };
    }

    return {
      code: ErrorCode.INTERNAL_ERROR,
      message: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

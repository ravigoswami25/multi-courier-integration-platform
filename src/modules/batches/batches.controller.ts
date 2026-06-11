import { Controller, Get, Param } from '@nestjs/common';
import { BatchService } from './batch.service';

@Controller('api/v1/batches')
export class BatchesController {
  constructor(private readonly batchService: BatchService) {}

  @Get(':batch_id')
  async getBatch(@Param('batch_id') batchId: string) {
    return this.batchService.getBatch(batchId);
  }
}

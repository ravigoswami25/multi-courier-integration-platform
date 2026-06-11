import { Module } from '@nestjs/common';
import { UrbaneBoltAdapter } from './urbanebolt.adapter';
import { UrbaneBoltClient } from './urbanebolt.client';
import { RetryService } from '../../common/utils/retry.service';

@Module({
  providers: [RetryService, UrbaneBoltClient, UrbaneBoltAdapter],
  exports: [UrbaneBoltAdapter],
})
export class UrbaneBoltModule {}

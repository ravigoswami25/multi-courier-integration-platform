import { Module } from '@nestjs/common';
import { COURIER_ADAPTERS } from '../interfaces/courier-adapter.interface';
import { MockCourierAdapter } from '../mock/mock.adapter';
import { UrbaneBoltAdapter } from '../urbanebolt/urbanebolt.adapter';
import { UrbaneBoltClient } from '../urbanebolt/urbanebolt.client';
import { CourierRegistry } from './courier.registry';
import { RetryService } from '../../common/utils/retry.service';

@Module({
  providers: [
    RetryService,
    UrbaneBoltClient,
    MockCourierAdapter,
    UrbaneBoltAdapter,
    {
      provide: COURIER_ADAPTERS,
      useFactory: (
        mock: MockCourierAdapter,
        urbanebolt: UrbaneBoltAdapter,
      ) => [mock, urbanebolt],
      inject: [MockCourierAdapter, UrbaneBoltAdapter],
    },
    CourierRegistry,
  ],
  exports: [CourierRegistry, RetryService],
})
export class CourierModule {}

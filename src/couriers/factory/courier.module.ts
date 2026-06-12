import { Module } from '@nestjs/common';
import { COURIER_ADAPTERS } from '../interfaces/courier-adapter.interface';
import { DelhiveryAdapter } from '../delhivery/delhivery.adapter';
import { DelhiveryClient } from '../delhivery/delhivery.client';
import { MockCourierAdapter } from '../mock/mock.adapter';
import { UrbaneBoltAdapter } from '../urbanebolt/urbanebolt.adapter';
import { UrbaneBoltClient } from '../urbanebolt/urbanebolt.client';
import { CourierRegistry } from './courier.registry';
import { RetryService } from '../../common/utils/retry.service';

@Module({
  providers: [
    RetryService,
    UrbaneBoltClient,
    DelhiveryClient,
    MockCourierAdapter,
    UrbaneBoltAdapter,
    DelhiveryAdapter,
    {
      provide: COURIER_ADAPTERS,
      useFactory: (
        mock: MockCourierAdapter,
        urbanebolt: UrbaneBoltAdapter,
        delhivery: DelhiveryAdapter,
      ) => [mock, urbanebolt, delhivery],
      inject: [MockCourierAdapter, UrbaneBoltAdapter, DelhiveryAdapter],
    },
    CourierRegistry,
  ],
  exports: [CourierRegistry, RetryService],
})
export class CourierModule {}

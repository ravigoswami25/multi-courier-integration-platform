import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  COURIER_ADAPTERS,
  ICourierAdapter,
} from '../interfaces/courier-adapter.interface';

@Injectable()
export class CourierRegistry {
  private readonly adapterMap: Map<string, ICourierAdapter>;

  constructor(
    @Inject(COURIER_ADAPTERS) adapters: ICourierAdapter[],
  ) {
    this.adapterMap = new Map(
      adapters.map((adapter) => [adapter.partnerId.toLowerCase(), adapter]),
    );
  }

  get(partnerId: string): ICourierAdapter {
    const adapter = this.adapterMap.get(partnerId.toLowerCase());
    if (!adapter) {
      throw new AppException(
        ErrorCode.UNKNOWN_COURIER,
        `Unknown courier partner: ${partnerId}`,
        HttpStatus.BAD_REQUEST,
        [
          {
            field: 'courier_partner',
            message: `Supported couriers: ${this.getSupportedCouriers().join(', ')}`,
          },
        ],
      );
    }
    return adapter;
  }

  getSupportedCouriers(): string[] {
    return Array.from(this.adapterMap.keys());
  }
}

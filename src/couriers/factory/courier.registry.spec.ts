import { HttpStatus } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { ICourierAdapter } from '../interfaces/courier-adapter.interface';
import { CourierRegistry } from './courier.registry';

describe('CourierRegistry', () => {
  const mockAdapter: ICourierAdapter = {
    partnerId: 'mock',
    authenticate: jest.fn(),
    createShipment: jest.fn(),
    trackShipment: jest.fn(),
    cancelShipment: jest.fn(),
  };

  const registry = new CourierRegistry([mockAdapter]);

  it('returns adapter for known partner', () => {
    expect(registry.get('mock')).toBe(mockAdapter);
    expect(registry.get('MOCK')).toBe(mockAdapter);
  });

  it('throws UNKNOWN_COURIER for unknown partner', () => {
    try {
      registry.get('unknown');
      fail('Expected exception');
    } catch (error) {
      expect(error).toBeInstanceOf(AppException);
      const ex = error as AppException;
      expect(ex.code).toBe(ErrorCode.UNKNOWN_COURIER);
      expect(ex.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    }
  });

  it('lists supported couriers', () => {
    expect(registry.getSupportedCouriers()).toEqual(['mock']);
  });
});

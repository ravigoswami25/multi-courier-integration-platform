import { HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RetryService } from '../../common/utils/retry.service';
import {
  DelhiveryCancelResponse,
  DelhiveryCreateRequest,
  DelhiveryCreateResponse,
  DelhiveryTrackResponse,
} from './delhivery.types';

@Injectable()
export class DelhiveryClient {
  private readonly http: AxiosInstance;

  constructor(
    private readonly configService: ConfigService,
    private readonly retryService: RetryService,
  ) {
    const baseURL =
      this.configService.get<string>('delhivery.baseUrl') ??
      'https://staging-express.delhivery.com';
    const timeout = this.configService.get<number>('delhivery.timeoutMs', 10000);

    this.http = axios.create({
      baseURL,
      timeout,
    });
  }

  async authenticate(): Promise<void> {
    const token = this.getApiToken();
    if (!token) {
      throw new AppException(
        ErrorCode.COURIER_AUTH_ERROR,
        'Delhivery API token is not configured',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
  }

  async createShipment(
    payload: DelhiveryCreateRequest,
  ): Promise<DelhiveryCreateResponse> {
    const body = new URLSearchParams({
      format: 'json',
      data: JSON.stringify(payload),
    });

    return this.request<DelhiveryCreateResponse>(
      'post',
      '/api/cmu/create.json',
      body.toString(),
      'application/x-www-form-urlencoded',
    );
  }

  async trackShipment(params: {
    awbNumber?: string;
    courierOrderId?: string;
    orderId: string;
  }): Promise<DelhiveryTrackResponse> {
    const waybill = params.awbNumber ?? params.courierOrderId;
    if (!waybill) {
      throw new AppException(
        ErrorCode.COURIER_CLIENT_ERROR,
        'AWB number is required to track Delhivery shipment',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.request<DelhiveryTrackResponse>(
      'get',
      `/api/v1/packages/json/?waybill=${encodeURIComponent(waybill)}`,
    );
  }

  async cancelShipment(params: {
    awbNumber?: string;
    courierOrderId?: string;
    orderId: string;
    reason?: string;
  }): Promise<DelhiveryCancelResponse> {
    const waybill = params.awbNumber ?? params.courierOrderId;
    if (!waybill) {
      throw new AppException(
        ErrorCode.COURIER_CLIENT_ERROR,
        'AWB number is required to cancel Delhivery shipment',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.request<DelhiveryCancelResponse>(
      'post',
      '/api/p/edit',
      { waybill, cancellation: 'true' },
      'application/json',
    );
  }

  private getApiToken(): string {
    return this.configService.get<string>('delhivery.apiToken', '');
  }

  private getAuthHeaders(
    contentType?: string,
  ): Record<string, string> {
    const headers: Record<string, string> = {
      Authorization: `Token ${this.getApiToken()}`,
      Accept: 'application/json',
    };

    if (contentType) {
      headers['Content-Type'] = contentType;
    }

    return headers;
  }

  private async request<T>(
    method: 'get' | 'post',
    url: string,
    data?: unknown,
    contentType?: string,
  ): Promise<T> {
    await this.authenticate();

    try {
      const response = await this.retryService.execute(() =>
        this.http.request<T>({
          method,
          url,
          data,
          headers: this.getAuthHeaders(contentType),
        }),
      );
      return response.data;
    } catch (error) {
      throw this.mapError(error);
    }
  }

  private mapError(error: unknown): AppException {
    if (error instanceof AxiosError) {
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return new AppException(
          ErrorCode.COURIER_TIMEOUT,
          'Courier request timed out after retries',
          HttpStatus.GATEWAY_TIMEOUT,
        );
      }

      if (!error.response) {
        return new AppException(
          ErrorCode.COURIER_SERVER_ERROR,
          'Unable to reach courier service',
          HttpStatus.BAD_GATEWAY,
        );
      }

      const status = error.response.status;
      if (status === 401 || status === 403) {
        return new AppException(
          ErrorCode.COURIER_AUTH_ERROR,
          'Courier authentication failed',
          HttpStatus.BAD_GATEWAY,
        );
      }

      if (status >= 400 && status < 500) {
        return new AppException(
          ErrorCode.COURIER_CLIENT_ERROR,
          'Courier rejected the request',
          HttpStatus.BAD_GATEWAY,
        );
      }

      return new AppException(
        ErrorCode.COURIER_SERVER_ERROR,
        'Courier service encountered an error',
        HttpStatus.BAD_GATEWAY,
      );
    }

    if (error instanceof AppException) {
      return error;
    }

    return new AppException(
      ErrorCode.COURIER_SERVER_ERROR,
      'Unexpected courier error',
      HttpStatus.BAD_GATEWAY,
    );
  }
}

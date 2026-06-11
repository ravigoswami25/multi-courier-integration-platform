import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios, { AxiosError, AxiosInstance } from 'axios';
import { AppException } from '../../common/errors/app.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { RetryService } from '../../common/utils/retry.service';
import {
  UrbaneBoltAuthResponse,
  UrbaneBoltCancelResponse,
  UrbaneBoltManifestRequest,
  UrbaneBoltManifestResponse,
  UrbaneBoltTrackResponse,
} from './urbanebolt.types';

@Injectable()
export class UrbaneBoltClient {
  private readonly logger = new Logger(UrbaneBoltClient.name);
  private readonly http: AxiosInstance;
  private accessToken: string | null = null;
  private tokenExpiresAt = 0;

  constructor(
    private readonly configService: ConfigService,
    private readonly retryService: RetryService,
  ) {
    const baseURL =
      this.configService.get<string>('urbanebolt.baseUrl') ||
      'https://uat.urbanebolt.in';
    const timeout = this.configService.get<number>('urbanebolt.timeoutMs', 10000);

    this.http = axios.create({
      baseURL,
      timeout,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async authenticate(): Promise<void> {
    const username = this.configService.get<string>('urbanebolt.username', '');
    const password = this.configService.get<string>('urbanebolt.password', '');

    if (!username || !password) {
      throw new AppException(
        ErrorCode.COURIER_AUTH_ERROR,
        'UrbaneBolt credentials are not configured',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }

    const response = await this.retryService.execute(() =>
      this.http.post<UrbaneBoltAuthResponse>('/api/v1/auth/getToken/', {
        username,
        password,
      }),
    );

    this.accessToken =
      response.data.token ?? response.data.access_token ?? null;

    if (!this.accessToken) {
      throw new AppException(
        ErrorCode.COURIER_AUTH_ERROR,
        'UrbaneBolt authentication did not return a token',
        HttpStatus.BAD_GATEWAY,
      );
    }

    const expiresIn = response.data.expires_in ?? 3600;
    this.tokenExpiresAt = Date.now() + expiresIn * 1000 - 60000;
  }

  private async ensureAuthenticated(): Promise<void> {
    if (!this.accessToken || Date.now() >= this.tokenExpiresAt) {
      await this.authenticate();
    }
  }

  private async request<T>(
    method: 'get' | 'post' | 'put' | 'delete',
    url: string,
    data?: unknown,
    retriedAuth = false,
  ): Promise<T> {
    await this.ensureAuthenticated();

    try {
      const response = await this.retryService.execute(() =>
        this.http.request<T>({
          method,
          url,
          data,
          headers: {
            Authorization: `Bearer ${this.accessToken}`,
          },
        }),
      );
      return response.data;
    } catch (error) {
      if (
        error instanceof AxiosError &&
        error.response?.status === 401 &&
        !retriedAuth
      ) {
        this.logger.warn('UrbaneBolt auth token expired, re-authenticating');
        this.accessToken = null;
        await this.authenticate();
        return this.request<T>(method, url, data, true);
      }
      throw this.mapError(error);
    }
  }

  async createShipment(
    payload: UrbaneBoltManifestRequest,
  ): Promise<UrbaneBoltManifestResponse> {
    return this.request<UrbaneBoltManifestResponse>(
      'post',
      '/api/v1/services/manifest/',
      [payload],
    );
  }

  async trackShipment(params: {
    awbNumber?: string;
    courierOrderId?: string;
    orderId: string;
  }): Promise<UrbaneBoltTrackResponse> {
    const awb = params.awbNumber ?? params.courierOrderId ?? params.orderId;
    return this.request<UrbaneBoltTrackResponse>(
      'get',
      `/api/v1/services/tracking-pub/?awb=${encodeURIComponent(awb)}`,
    );
  }

  async cancelShipment(params: {
    awbNumber?: string;
    courierOrderId?: string;
    orderId: string;
    reason?: string;
  }): Promise<UrbaneBoltCancelResponse> {
    const awb = params.awbNumber ?? params.courierOrderId;
    if (!awb) {
      throw new AppException(
        ErrorCode.COURIER_CLIENT_ERROR,
        'AWB number is required to cancel UrbaneBolt shipment',
        HttpStatus.BAD_REQUEST,
      );
    }

    return this.request<UrbaneBoltCancelResponse>(
      'post',
      '/api/v1/services/cancel/',
      { awbs: awb },
    );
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

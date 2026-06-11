import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AxiosError } from 'axios';

export interface RetryOptions {
  maxRetries?: number;
  baseDelayMs?: number;
  shouldRetry?: (error: unknown) => boolean;
}

@Injectable()
export class RetryService {
  constructor(private readonly configService: ConfigService) {}

  async execute<T>(
    fn: () => Promise<T>,
    options: RetryOptions = {},
  ): Promise<T> {
    const maxRetries =
      options.maxRetries ??
      this.configService.get<number>('courierRetryCount', 3);
    const baseDelayMs =
      options.baseDelayMs ??
      this.configService.get<number>('courierRetryBaseDelayMs', 500);
    const shouldRetry =
      options.shouldRetry ?? RetryService.defaultShouldRetry;

    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt === maxRetries || !shouldRetry(error)) {
          throw error;
        }
        const delay = baseDelayMs * Math.pow(2, attempt);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    throw lastError;
  }

  static defaultShouldRetry(error: unknown): boolean {
    if (error instanceof AxiosError) {
      if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
        return true;
      }
      if (!error.response) {
        return true;
      }
      const status = error.response.status;
      return status >= 500;
    }
    return false;
  }
}

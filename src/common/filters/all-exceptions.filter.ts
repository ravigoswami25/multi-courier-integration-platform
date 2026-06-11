import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { ErrorCode } from '../errors/error-codes';
import { AppException } from '../errors/app.exception';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();
    const requestId = request.requestId ?? 'unknown';
    const timestamp = new Date().toISOString();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = ErrorCode.INTERNAL_ERROR;
    let message = 'An unexpected error occurred';
    let details: { field?: string; message: string }[] = [];

    if (exception instanceof AppException) {
      status = exception.getStatus();
      code = exception.code;
      message = exception.message;
      details = exception.details;
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const body = exception.getResponse();

      if (typeof body === 'object' && body !== null) {
        const responseBody = body as Record<string, unknown>;
        if (exception instanceof AppException) {
          code = (responseBody.code as ErrorCode) ?? code;
        }
        if (status === HttpStatus.BAD_REQUEST) {
          code = ErrorCode.VALIDATION_ERROR;
          message = 'Validation failed';
        }

        if (Array.isArray(responseBody.message)) {
          details = responseBody.message.map((msg: string) => ({
            message: msg,
          }));
        } else if (
          typeof responseBody.message === 'object' &&
          responseBody.message !== null
        ) {
          details = this.flattenValidationErrors(
            responseBody.message as Record<string, unknown>,
          );
        } else if (typeof responseBody.message === 'string') {
          message = responseBody.message;
        }
      } else if (typeof body === 'string') {
        message = body;
      }
    }

    if (status >= 500) {
      this.logger.error(
        `[${requestId}] ${code}: ${message}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    } else {
      this.logger.warn(`[${requestId}] ${code}: ${message}`);
    }

    response.status(status).json({
      error: {
        code,
        message,
        details,
        request_id: requestId,
        timestamp,
      },
    });
  }

  private flattenValidationErrors(
    errors: Record<string, unknown>,
    parent = '',
  ): { field?: string; message: string }[] {
    const details: { field?: string; message: string }[] = [];

    for (const [key, value] of Object.entries(errors)) {
      const field = parent ? `${parent}.${key}` : key;

      if (Array.isArray(value)) {
        for (const msg of value) {
          if (typeof msg === 'string') {
            details.push({ field, message: msg });
          }
        }
      } else if (typeof value === 'object' && value !== null) {
        details.push(
          ...this.flattenValidationErrors(
            value as Record<string, unknown>,
            field,
          ),
        );
      }
    }

    return details;
  }
}

import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request & { requestId?: string }>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    let code = 'INTERNAL_ERROR';

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      if (typeof res === 'string') {
        message = res;
      } else if (typeof res === 'object' && res !== null) {
        const body = res as Record<string, unknown>;
        message = (body.message as string | string[]) || exception.message;
        code = (body.error as string) || exception.name;
      }
    } else if (exception instanceof QueryFailedError) {
      const driverError = exception.driverError as { code?: string; detail?: string };
      if (driverError?.code === '23505') {
        status = HttpStatus.CONFLICT;
        message = 'A record with the provided unique value already exists';
        code = 'UNIQUE_VIOLATION';
      } else if (driverError?.code === '23503') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Referenced entity does not exist';
        code = 'FOREIGN_KEY_VIOLATION';
      } else if (driverError?.code === '23514') {
        status = HttpStatus.BAD_REQUEST;
        message = 'Database constraint violation';
        code = 'CHECK_VIOLATION';
      }
    }

    if (status >= 500) {
      this.logger.error(
        `[${request.requestId || 'no-req-id'}] ${request.method} ${request.url} -> ${status}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }

    response.status(status).json({
      success: false,
      error: {
        code,
        message,
        statusCode: status,
      },
      requestId: request.requestId,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}

import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map, tap } from 'rxjs/operators';
import { v4 as uuidv4 } from 'uuid';

export interface ApiResponseEnvelope<T> {
  success: true;
  data: T;
  requestId: string;
  timestamp: string;
}

@Injectable()
export class ResponseTransformInterceptor<T> implements NestInterceptor<T, ApiResponseEnvelope<T>> {
  private readonly logger = new Logger('HTTP');

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiResponseEnvelope<T>> {
    const req = context.switchToHttp().getRequest();
    const res = context.switchToHttp().getResponse();
    const requestId = (req.headers['x-request-id'] as string) || uuidv4();
    req.requestId = requestId;
    res.setHeader('x-request-id', requestId);

    const startedAt = Date.now();

    return next.handle().pipe(
      tap(() => {
        const duration = Date.now() - startedAt;
        this.logger.log(
          `[${requestId}] ${req.method} ${req.originalUrl || req.url} ${res.statusCode} ${duration}ms`,
        );
      }),
      map((data) => ({
        success: true as const,
        data,
        requestId,
        timestamp: new Date().toISOString(),
      })),
    );
  }
}

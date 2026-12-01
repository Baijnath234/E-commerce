import type { DefineMethods } from 'aspida';
import type { Order, PaginatedResponse } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    query?: { page?: number; limit?: number };
    resBody: PaginatedResponse<Order>;
  };
}>;

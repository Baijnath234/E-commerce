import type { DefineMethods } from 'aspida';
import type { Brand, PaginatedResponse } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    query?: { page?: number; limit?: number; search?: string };
    resBody: PaginatedResponse<Brand>;
  };
}>;

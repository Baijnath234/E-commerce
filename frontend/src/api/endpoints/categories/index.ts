import type { DefineMethods } from 'aspida';
import type { Category, PaginatedResponse } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    query?: { page?: number; limit?: number; search?: string };
    resBody: PaginatedResponse<Category>;
  };
  post: {
    reqBody: Record<string, unknown>;
    resBody: Category;
  };
}>;

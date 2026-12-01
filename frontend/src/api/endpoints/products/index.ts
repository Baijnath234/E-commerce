import type { DefineMethods } from 'aspida';
import type { PaginatedResponse, Product } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    query?: {
      page?: number;
      limit?: number;
      search?: string;
      categoryId?: string;
      categorySlug?: string;
      brandId?: string;
      minPrice?: number;
      maxPrice?: number;
      featured?: string;
      trending?: string;
      inStock?: string;
      sortBy?: string;
      sortOrder?: 'ASC' | 'DESC';
    };
    resBody: PaginatedResponse<Product>;
  };
  post: {
    reqBody: Record<string, unknown>;
    resBody: Product;
  };
}>;

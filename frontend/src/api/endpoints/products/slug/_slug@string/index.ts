import type { DefineMethods } from 'aspida';
import type { Product } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    resBody: Product;
  };
}>;

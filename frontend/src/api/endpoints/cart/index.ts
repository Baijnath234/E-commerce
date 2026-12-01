import type { DefineMethods } from 'aspida';
import type { CartSummary } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    resBody: CartSummary;
  };
}>;

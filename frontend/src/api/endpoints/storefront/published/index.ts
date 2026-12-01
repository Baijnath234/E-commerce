import type { DefineMethods } from 'aspida';
import type { StorefrontConfigPayload } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    resBody: StorefrontConfigPayload;
  };
}>;

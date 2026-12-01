import type { DefineMethods } from 'aspida';
import type { StorefrontPageRecord } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    resBody: StorefrontPageRecord;
  };
}>;

import type { DefineMethods } from 'aspida';
import type { AuthTokenResponse } from '@/api/types';

export type Methods = DefineMethods<{
  post: {
    reqBody: { email: string; password: string };
    resBody: AuthTokenResponse;
  };
}>;

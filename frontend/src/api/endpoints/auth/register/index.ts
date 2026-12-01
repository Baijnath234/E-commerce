import type { DefineMethods } from 'aspida';
import type { AuthTokenResponse } from '@/api/types';

export type Methods = DefineMethods<{
  post: {
    reqBody: {
      email: string;
      password: string;
      firstName: string;
      lastName: string;
      phone?: string;
    };
    resBody: AuthTokenResponse;
  };
}>;

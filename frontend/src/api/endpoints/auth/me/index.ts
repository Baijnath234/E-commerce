import type { DefineMethods } from 'aspida';
import type { UserProfile } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    resBody: UserProfile;
  };
}>;

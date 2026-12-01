import type { DefineMethods } from 'aspida';
import type { Order, PaginatedResponse } from '@/api/types';

export type Methods = DefineMethods<{
  get: {
    query?: { page?: number; limit?: number; search?: string; status?: string };
    resBody: PaginatedResponse<Order>;
  };
  post: {
    reqHeaders?: { 'Idempotency-Key': string };
    reqBody: {
      items?: Array<{ variantId: string; quantity: number }>;
      shippingAddress: Record<string, string>;
      billingAddress?: Record<string, string>;
      shippingMethodId?: string;
      couponCode?: string;
      notes?: string;
      idempotencyKey?: string;
    };
    resBody: Order;
  };
}>;

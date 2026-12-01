import type { AspidaClient } from 'aspida';
import { dataToURLString } from 'aspida';
import type { Methods as Methods_19l45fu } from './auth/login';
import type { Methods as Methods_109kc9r } from './auth/me';
import type { Methods as Methods_1e7oni0 } from './auth/register';
import type { Methods as Methods_imw4i4 } from './brands';
import type { Methods as Methods_6z15vk } from './cart';
import type { Methods as Methods_ldtlk2 } from './categories';
import type { Methods as Methods_c8s91v } from './orders';
import type { Methods as Methods_2uyj0m } from './orders/my';
import type { Methods as Methods_sl75mm } from './products';
import type { Methods as Methods_1fl2v9e } from './products/slug/_slug@string';
import type { Methods as Methods_wagdj9 } from './storefront/pages/_slug@string';
import type { Methods as Methods_qktz6f } from './storefront/published';

const api = <T>({ baseURL, fetch }: AspidaClient<T>) => {
  const prefix = (baseURL === undefined ? '' : baseURL).replace(/\/$/, '');
  const PATH0 = '/auth/login';
  const PATH1 = '/auth/me';
  const PATH2 = '/auth/register';
  const PATH3 = '/brands';
  const PATH4 = '/cart';
  const PATH5 = '/categories';
  const PATH6 = '/orders';
  const PATH7 = '/orders/my';
  const PATH8 = '/products';
  const PATH9 = '/products/slug';
  const PATH10 = '/storefront/pages';
  const PATH11 = '/storefront/published';
  const GET = 'GET';
  const POST = 'POST';

  return {
    auth: {
      login: {
        post: (option: { body: Methods_19l45fu['post']['reqBody'], config?: T | undefined }) =>
          fetch<Methods_19l45fu['post']['resBody']>(prefix, PATH0, POST, option).json(),
        $post: (option: { body: Methods_19l45fu['post']['reqBody'], config?: T | undefined }) =>
          fetch<Methods_19l45fu['post']['resBody']>(prefix, PATH0, POST, option).json().then(r => r.body),
        $path: () => `${prefix}${PATH0}`,
      },
      me: {
        get: (option?: { config?: T | undefined } | undefined) =>
          fetch<Methods_109kc9r['get']['resBody']>(prefix, PATH1, GET, option).json(),
        $get: (option?: { config?: T | undefined } | undefined) =>
          fetch<Methods_109kc9r['get']['resBody']>(prefix, PATH1, GET, option).json().then(r => r.body),
        $path: () => `${prefix}${PATH1}`,
      },
      register: {
        post: (option: { body: Methods_1e7oni0['post']['reqBody'], config?: T | undefined }) =>
          fetch<Methods_1e7oni0['post']['resBody']>(prefix, PATH2, POST, option).json(),
        $post: (option: { body: Methods_1e7oni0['post']['reqBody'], config?: T | undefined }) =>
          fetch<Methods_1e7oni0['post']['resBody']>(prefix, PATH2, POST, option).json().then(r => r.body),
        $path: () => `${prefix}${PATH2}`,
      },
    },
    brands: {
      get: (option?: { query?: Methods_imw4i4['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_imw4i4['get']['resBody']>(prefix, PATH3, GET, option).json(),
      $get: (option?: { query?: Methods_imw4i4['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_imw4i4['get']['resBody']>(prefix, PATH3, GET, option).json().then(r => r.body),
      $path: (option?: { method?: 'get' | undefined; query: Methods_imw4i4['get']['query'] } | undefined) =>
        `${prefix}${PATH3}${option && option.query ? `?${dataToURLString(option.query)}` : ''}`,
    },
    cart: {
      get: (option?: { config?: T | undefined } | undefined) =>
        fetch<Methods_6z15vk['get']['resBody']>(prefix, PATH4, GET, option).json(),
      $get: (option?: { config?: T | undefined } | undefined) =>
        fetch<Methods_6z15vk['get']['resBody']>(prefix, PATH4, GET, option).json().then(r => r.body),
      $path: () => `${prefix}${PATH4}`,
    },
    categories: {
      get: (option?: { query?: Methods_ldtlk2['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_ldtlk2['get']['resBody']>(prefix, PATH5, GET, option).json(),
      $get: (option?: { query?: Methods_ldtlk2['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_ldtlk2['get']['resBody']>(prefix, PATH5, GET, option).json().then(r => r.body),
      post: (option: { body: Methods_ldtlk2['post']['reqBody'], config?: T | undefined }) =>
        fetch<Methods_ldtlk2['post']['resBody']>(prefix, PATH5, POST, option).json(),
      $post: (option: { body: Methods_ldtlk2['post']['reqBody'], config?: T | undefined }) =>
        fetch<Methods_ldtlk2['post']['resBody']>(prefix, PATH5, POST, option).json().then(r => r.body),
      $path: (option?: { method?: 'get' | undefined; query: Methods_ldtlk2['get']['query'] } | undefined) =>
        `${prefix}${PATH5}${option && option.query ? `?${dataToURLString(option.query)}` : ''}`,
    },
    orders: {
      my: {
        get: (option?: { query?: Methods_2uyj0m['get']['query'] | undefined, config?: T | undefined } | undefined) =>
          fetch<Methods_2uyj0m['get']['resBody']>(prefix, PATH7, GET, option).json(),
        $get: (option?: { query?: Methods_2uyj0m['get']['query'] | undefined, config?: T | undefined } | undefined) =>
          fetch<Methods_2uyj0m['get']['resBody']>(prefix, PATH7, GET, option).json().then(r => r.body),
        $path: (option?: { method?: 'get' | undefined; query: Methods_2uyj0m['get']['query'] } | undefined) =>
          `${prefix}${PATH7}${option && option.query ? `?${dataToURLString(option.query)}` : ''}`,
      },
      get: (option?: { query?: Methods_c8s91v['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_c8s91v['get']['resBody']>(prefix, PATH6, GET, option).json(),
      $get: (option?: { query?: Methods_c8s91v['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_c8s91v['get']['resBody']>(prefix, PATH6, GET, option).json().then(r => r.body),
      post: (option: { body: Methods_c8s91v['post']['reqBody'], headers?: Methods_c8s91v['post']['reqHeaders'] | undefined, config?: T | undefined }) =>
        fetch<Methods_c8s91v['post']['resBody']>(prefix, PATH6, POST, option).json(),
      $post: (option: { body: Methods_c8s91v['post']['reqBody'], headers?: Methods_c8s91v['post']['reqHeaders'] | undefined, config?: T | undefined }) =>
        fetch<Methods_c8s91v['post']['resBody']>(prefix, PATH6, POST, option).json().then(r => r.body),
      $path: (option?: { method?: 'get' | undefined; query: Methods_c8s91v['get']['query'] } | undefined) =>
        `${prefix}${PATH6}${option && option.query ? `?${dataToURLString(option.query)}` : ''}`,
    },
    products: {
      slug: {
        _slug: (val2: string) => {
          const prefix2 = `${PATH9}/${val2}`;

          return {
            get: (option?: { config?: T | undefined } | undefined) =>
              fetch<Methods_1fl2v9e['get']['resBody']>(prefix, prefix2, GET, option).json(),
            $get: (option?: { config?: T | undefined } | undefined) =>
              fetch<Methods_1fl2v9e['get']['resBody']>(prefix, prefix2, GET, option).json().then(r => r.body),
            $path: () => `${prefix}${prefix2}`,
          };
        },
      },
      get: (option?: { query?: Methods_sl75mm['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_sl75mm['get']['resBody']>(prefix, PATH8, GET, option).json(),
      $get: (option?: { query?: Methods_sl75mm['get']['query'] | undefined, config?: T | undefined } | undefined) =>
        fetch<Methods_sl75mm['get']['resBody']>(prefix, PATH8, GET, option).json().then(r => r.body),
      post: (option: { body: Methods_sl75mm['post']['reqBody'], config?: T | undefined }) =>
        fetch<Methods_sl75mm['post']['resBody']>(prefix, PATH8, POST, option).json(),
      $post: (option: { body: Methods_sl75mm['post']['reqBody'], config?: T | undefined }) =>
        fetch<Methods_sl75mm['post']['resBody']>(prefix, PATH8, POST, option).json().then(r => r.body),
      $path: (option?: { method?: 'get' | undefined; query: Methods_sl75mm['get']['query'] } | undefined) =>
        `${prefix}${PATH8}${option && option.query ? `?${dataToURLString(option.query)}` : ''}`,
    },
    storefront: {
      pages: {
        _slug: (val2: string) => {
          const prefix2 = `${PATH10}/${val2}`;

          return {
            get: (option?: { config?: T | undefined } | undefined) =>
              fetch<Methods_wagdj9['get']['resBody']>(prefix, prefix2, GET, option).json(),
            $get: (option?: { config?: T | undefined } | undefined) =>
              fetch<Methods_wagdj9['get']['resBody']>(prefix, prefix2, GET, option).json().then(r => r.body),
            $path: () => `${prefix}${prefix2}`,
          };
        },
      },
      published: {
        get: (option?: { config?: T | undefined } | undefined) =>
          fetch<Methods_qktz6f['get']['resBody']>(prefix, PATH11, GET, option).json(),
        $get: (option?: { config?: T | undefined } | undefined) =>
          fetch<Methods_qktz6f['get']['resBody']>(prefix, PATH11, GET, option).json().then(r => r.body),
        $path: () => `${prefix}${PATH11}`,
      },
    },
  };
};

export type ApiInstance = ReturnType<typeof api>;
export default api;

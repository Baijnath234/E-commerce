import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { NativeModules } from 'react-native';
import Constants from 'expo-constants';
import { useMobileAuthStore } from '../stores';

function resolveMobileApiBaseUrl(): string {
  const configured = process.env.EXPO_PUBLIC_API_BASE_URL;

  // In development, route through the Metro server origin (supports both ngrok tunnel & LAN)
  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    const scriptURL: string | undefined = NativeModules?.SourceCode?.getConstants?.()?.scriptURL;
    if (scriptURL && /^https?:\/\//i.test(scriptURL)) {
      try {
        const parsed = new URL(scriptURL);
        return `${parsed.origin}/api/v1`;
      } catch {
        // Fallback below
      }
    }
    const hostUri = Constants.expoConfig?.hostUri;
    if (hostUri) {
      const protocol =
        hostUri.includes('exp.direct') || hostUri.includes('ngrok') ? 'https' : 'http';
      return `${protocol}://${hostUri}/api/v1`;
    }
  }

  return configured || 'http://localhost:4000/api/v1';
}

export const MOBILE_API_BASE_URL = resolveMobileApiBaseUrl();

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  const apiOrigin = MOBILE_API_BASE_URL.replace(/\/api\/v1\/?$/, '');
  if (url.startsWith('/')) {
    return `${apiOrigin}${url}`;
  }
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(url)) {
    return url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i, apiOrigin);
  }
  return url;
}

export const mobileApi = axios.create({
  baseURL: MOBILE_API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

mobileApi.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useMobileAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

mobileApi.interceptors.response.use(
  (response) => {
    if (
      response.data &&
      typeof response.data === 'object' &&
      'success' in response.data &&
      'data' in response.data
    ) {
      response.data = response.data.data;
    }
    return response;
  },
  async (error: AxiosError) => {
    const original = error.config as
      (InternalAxiosRequestConfig & { _retry?: boolean }) | undefined;
    if (
      error.response?.status === 401 &&
      original &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/register')
    ) {
      original._retry = true;
      const refreshToken = useMobileAuthStore.getState().refreshToken;
      if (refreshToken) {
        try {
          const res = await axios.post(`${MOBILE_API_BASE_URL}/auth/refresh`, { refreshToken });
          const payload = res.data.data;
          useMobileAuthStore.getState().setSession(payload);
          original.headers.Authorization = `Bearer ${payload.accessToken}`;
          return mobileApi(original);
        } catch {
          useMobileAuthStore.getState().clearSession();
        }
      }
    }
    return Promise.reject(error);
  },
);

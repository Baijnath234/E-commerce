import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import aspida from '@aspida/axios';
import api from './endpoints/$api';
import { useAuthStore } from '@/stores/auth.store';
import type { ApiEnvelope, AuthTokenResponse } from './types';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
});

axiosInstance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let refreshPromise: Promise<string | null> | null = null;

axiosInstance.interceptors.response.use(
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
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) {
        if (!refreshPromise) {
          refreshPromise = axios
            .post<ApiEnvelope<AuthTokenResponse>>(`${API_BASE_URL}/auth/refresh`, {
              refreshToken,
            })
            .then((res) => {
              const payload = res.data.data;
              useAuthStore.getState().setSession({
                accessToken: payload.accessToken,
                refreshToken: payload.refreshToken,
                user: payload.user,
              });
              return payload.accessToken;
            })
            .catch(() => {
              useAuthStore.getState().clearSession();
              return null;
            })
            .finally(() => {
              refreshPromise = null;
            });
        }
        const nextToken = await refreshPromise;
        if (nextToken) {
          original.headers.Authorization = `Bearer ${nextToken}`;
          return axiosInstance(original);
        }
      }
    }
    return Promise.reject(error);
  },
);

export const apiClient = api(aspida(axiosInstance));

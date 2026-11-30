import axios, { type InternalAxiosRequestConfig } from 'axios';
import type { LoginResponse } from '@/features/auth/types/auth.types';
import { authStorage } from '@/features/auth/utils/auth.storage';
import { apiClient } from '@/infrastructure/api/client/axios.instance';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

type AuthConfig = InternalAxiosRequestConfig & { authRetried?: boolean };
const rejectedToken = new Set(['AUTH_TOKEN_INVALID', 'AUTH_TOKEN_EXPIRED', 'AUTH_SESSION_REVOKED']);
const refreshClient = axios.create({ baseURL: apiClient.defaults.baseURL, timeout: apiClient.defaults.timeout });
let renewal: Promise<void> | undefined;
let installed = false;

async function refreshSession(current: LoginResponse) {
  try {
    const { data } = await refreshClient.post<LoginResponse>('/auth/refresh', { refreshToken: current.refreshToken });
    if (authStorage.getSession()?.refreshToken === current.refreshToken) authStorage.set(data);
  } catch (error) {
    if (axios.isAxiosError(error) && [400, 401].includes(error.response?.status ?? 0) &&
        authStorage.getSession()?.refreshToken === current.refreshToken) authStorage.clear();
    throw error;
  }
}

async function renew(current: LoginResponse) {
  const rotate = async () => {
    if (authStorage.getSession()?.refreshToken === current.refreshToken) await refreshSession(current);
  };
  if (navigator.locks) await navigator.locks.request('cinetrux-session-renewal', rotate);
  else await rotate();
}

export function setupInterceptors() {
  if (installed) return;
  installed = true;

  apiClient.interceptors.request.use(config => {
    const token = authStorage.getAccessToken();
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  });

  apiClient.interceptors.response.use(undefined, async (error: unknown) => {
    if (!axios.isAxiosError(error)) throw error;
    const status = error.response?.status ?? 0;
    const data = error.response?.data as { code?: string; message?: string | string[] } | undefined;
    const message = Array.isArray(data?.message) ? data.message.join(', ') : data?.message;
    const config = error.config as AuthConfig | undefined;
    const session = authStorage.getSession();
    if (status === 401 && data?.code && rejectedToken.has(data.code) && config && !config.authRetried && session) {
      config.authRetried = true;
      if (config.headers.get('Authorization') === `Bearer ${session.accessToken}`) {
        if (!session.refreshToken) {
          authStorage.clear();
          throw new ApiError(status, 'Inicia sesión para renovar tu acceso');
        }
        renewal ??= renew(session).finally(() => { renewal = undefined; });
        try {
          await renewal;
        } catch (refreshError) {
          const refreshStatus = axios.isAxiosError(refreshError) ? refreshError.response?.status ?? 0 : 0;
          throw new ApiError(refreshStatus, refreshStatus === 401 || refreshStatus === 400
            ? 'La sesión venció. Inicia sesión nuevamente.'
            : 'No se pudo renovar la sesión. Vuelve a intentar cuando el backend responda.');
        }
      }
      if (authStorage.getSession()) return apiClient.request(config);
    }

    throw new ApiError(status, message ?? (status === 0 ? 'No se pudo conectar con el backend' : 'No se pudo completar la solicitud'));
  });
}

import type { LoginValues } from '@/features/auth/schemas/login.schema';
import type { LoginResponse, SessionUser } from '@/features/auth/types/auth.types';
import { apiClient, apiGet, apiPost } from '@/infrastructure/api/client/axios.instance';
import { API_ENDPOINTS } from '@/infrastructure/api/endpoints';

export const authService = {
  login: (credentials: LoginValues): Promise<LoginResponse> => apiPost(API_ENDPOINTS.AUTH.LOGIN, credentials),
  me: (): Promise<SessionUser> => apiGet(API_ENDPOINTS.AUTH.ME),
  logout: (accessToken: string) => apiClient.post('/auth/logout', undefined, { headers: { Authorization: `Bearer ${accessToken}` } }),
};

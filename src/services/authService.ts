import { apiRequest } from '@/services/apiClient';
import type { LoginRequest, LoginResponse } from '@/types/auth';

/** Authenticate against POST /api/auth/login and return the JWT payload. */
export async function loginWithCredentials(credentials: LoginRequest): Promise<LoginResponse> {
  return apiRequest<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: credentials,
    skipAuth: true,
  });
}

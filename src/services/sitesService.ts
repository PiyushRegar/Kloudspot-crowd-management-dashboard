import { apiRequest } from '@/services/apiClient';
import type { Site } from '@/types/site';

/** Fetch all accessible sites from GET /api/sites. */
export async function getSites(): Promise<Site[]> {
  return apiRequest<Site[]>('/api/sites', {
    method: 'GET',
  });
}

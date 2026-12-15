import { apiRequest } from '@/services/apiClient';
import type {
  AnalyticsTimeRangeRequest,
  DemographicsResponse,
  DwellResponse,
  EntryExitRequest,
  EntryExitResponse,
  FootfallResponse,
  OccupancyResponse,
} from '@/types/analytics';

/** POST /api/analytics/footfall — Total entry events in the given UTC range. */
export async function getFootfall(
  payload: AnalyticsTimeRangeRequest
): Promise<FootfallResponse> {
  return apiRequest<FootfallResponse>('/api/analytics/footfall', {
    method: 'POST',
    body: payload,
  });
}

/** POST /api/analytics/dwell — Average dwell duration (minutes) in the given UTC range. */
export async function getDwell(payload: AnalyticsTimeRangeRequest): Promise<DwellResponse> {
  return apiRequest<DwellResponse>('/api/analytics/dwell', {
    method: 'POST',
    body: payload,
  });
}

/** POST /api/analytics/occupancy — Hourly occupancy buckets in the given UTC range. */
export async function getOccupancy(
  payload: AnalyticsTimeRangeRequest
): Promise<OccupancyResponse> {
  return apiRequest<OccupancyResponse>('/api/analytics/occupancy', {
    method: 'POST',
    body: payload,
  });
}

/** POST /api/analytics/demographics — Hourly male/female counts in the given UTC range. */
export async function getDemographics(
  payload: AnalyticsTimeRangeRequest
): Promise<DemographicsResponse> {
  return apiRequest<DemographicsResponse>('/api/analytics/demographics', {
    method: 'POST',
    body: payload,
  });
}

/** POST /api/analytics/entry-exit — Paginated visitor entry-exit session records. */
export async function getEntryExit(payload: EntryExitRequest): Promise<EntryExitResponse> {
  return apiRequest<EntryExitResponse>('/api/analytics/entry-exit', {
    method: 'POST',
    body: payload,
  });
}

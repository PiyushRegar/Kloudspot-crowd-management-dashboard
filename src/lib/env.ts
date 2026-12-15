function normalizeUrl(value: string | undefined, fallback: string): string {
  const trimmed = (value ?? '').trim();
  const target = trimmed.length > 0 ? trimmed : fallback;
  return target.replace(/\/+$/, '');
}

/** Validated public environment configuration for API and Socket.IO endpoints. */
export const env = {
  apiBaseUrl: normalizeUrl(
    import.meta.env.VITE_API_BASE_URL,
    'https://hiring-dev.internal.kloudspot.com'
  ),
  socketUrl: normalizeUrl(
    import.meta.env.VITE_SOCKET_URL,
    'https://hiring-dev.internal.kloudspot.com'
  ),
} as const;

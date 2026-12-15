import type { AuthUser, JwtClaims } from '@/types/auth';

function decodeBase64Url(segment: string): string {
  const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
  return atob(padded);
}

/**
 * Safely decode JWT payload claims on the client without verifying the signature.
 * Returns null if the token is malformed or missing required exp/sub/email claims.
 */
export function decodeJwtClaims(token: string): JwtClaims | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3 || !parts[1]) {
      return null;
    }
    const parsed = JSON.parse(decodeBase64Url(parts[1])) as Partial<JwtClaims>;
    if (
      typeof parsed.sub !== 'string' ||
      typeof parsed.email !== 'string' ||
      typeof parsed.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return null;
    }
    return {
      sub: parsed.sub,
      email: parsed.email,
      name: typeof parsed.name === 'string' ? parsed.name : undefined,
      role: typeof parsed.role === 'string' ? parsed.role : undefined,
      iat: typeof parsed.iat === 'number' ? parsed.iat : 0,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

/** Returns remaining milliseconds until JWT expiration, or 0 if already expired. */
export function getTokenRemainingMs(claims: JwtClaims, nowMs: number = Date.now()): number {
  const remaining = claims.exp * 1000 - nowMs;
  return remaining > 0 ? remaining : 0;
}

/** Derive a display-safe AuthUser object from decoded JWT claims. */
export function claimsToUser(claims: JwtClaims): AuthUser {
  return {
    id: claims.sub,
    email: claims.email,
    name: claims.name ?? claims.email,
    role: claims.role ?? 'user',
  };
}

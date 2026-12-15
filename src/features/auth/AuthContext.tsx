import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { claimsToUser, decodeJwtClaims, getTokenRemainingMs } from '@/lib/jwt';
import { configureApiAuth, resetUnauthorizedGuard } from '@/services/apiClient';
import { loginWithCredentials } from '@/services/authService';
import type { AuthUser, LoginRequest } from '@/types/auth';

export type LogoutReason = 'manual' | 'expired' | 'unauthorized';

interface AuthContextValue {
  isAuthenticated: boolean;
  accessToken: string | null;
  user: AuthUser | null;
  expiresAtMs: number | null;
  logoutReason: LogoutReason | null;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: (reason?: LogoutReason) => void;
  clearLogoutReason: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const MAX_TIMEOUT_MS = 2_147_483_647;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [expiresAtMs, setExpiresAtMs] = useState<number | null>(null);
  const [logoutReason, setLogoutReason] = useState<LogoutReason | null>(null);

  const tokenRef = useRef<string | null>(null);
  const expiryTimerRef = useRef<number | null>(null);

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const logout = useCallback(
    (reason: LogoutReason = 'manual') => {
      clearExpiryTimer();
      tokenRef.current = null;
      setToken(null);
      setUser(null);
      setExpiresAtMs(null);
      setLogoutReason(reason);
    },
    [clearExpiryTimer]
  );

  useEffect(() => {
    configureApiAuth(
      () => tokenRef.current,
      () => {
        logout('unauthorized');
      }
    );
  }, [logout]);

  useEffect(() => {
    return () => {
      clearExpiryTimer();
    };
  }, [clearExpiryTimer]);

  const login = useCallback(
    async (credentials: LoginRequest) => {
      const response = await loginWithCredentials(credentials);
      const claims = decodeJwtClaims(response.token);

      if (!claims) {
        throw new Error('Received an invalid authentication token from the server.');
      }

      const remainingMs = getTokenRemainingMs(claims);
      if (remainingMs <= 0) {
        throw new Error('Authentication token is already expired.');
      }

      clearExpiryTimer();
      resetUnauthorizedGuard();

      tokenRef.current = response.token;
      setToken(response.token);
      setUser(claimsToUser(claims));
      setExpiresAtMs(claims.exp * 1000);
      setLogoutReason(null);

      const delay = Math.min(remainingMs, MAX_TIMEOUT_MS);
      expiryTimerRef.current = window.setTimeout(() => {
        logout('expired');
      }, delay);
    },
    [clearExpiryTimer, logout]
  );

  const clearLogoutReason = useCallback(() => {
    setLogoutReason(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isAuthenticated: Boolean(token && user),
      accessToken: token,
      user,
      expiresAtMs,
      logoutReason,
      login,
      logout,
      clearLogoutReason,
    }),
    [token, user, expiresAtMs, logoutReason, login, logout, clearLogoutReason]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

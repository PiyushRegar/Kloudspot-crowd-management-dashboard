import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { useSite } from '@/features/sites/SiteContext';
import { createSocketClient } from '@/services/socketClient';
import type {
  AlertEvent,
  AlertNotification,
  LiveOccupancyEvent,
  SocketConnectionStatus,
} from '@/types/socket';

const MAX_ALERTS_PER_SITE = 50;

interface SocketContextValue {
  status: SocketConnectionStatus;
  errorMessage: string | null;
  liveOccupancy: LiveOccupancyEvent | null;
  alerts: AlertNotification[];
  unreadCount: number;
  markAlertRead: (eventId: string) => void;
  markAllAlertsRead: () => void;
  clearAlerts: () => void;
}

const SocketContext = createContext<SocketContextValue | null>(null);

function isValidLiveOccupancy(payload: unknown): payload is LiveOccupancyEvent {
  if (!payload || typeof payload !== 'object') return false;
  const obj = payload as Record<string, unknown>;
  return (
    typeof obj.siteId === 'string' &&
    obj.siteId.length > 0 &&
    typeof obj.siteOccupancy === 'number' &&
    Number.isFinite(obj.siteOccupancy) &&
    typeof obj.ts === 'number'
  );
}

function isValidAlert(payload: unknown): payload is AlertEvent {
  if (!payload || typeof payload !== 'object') return false;
  const obj = payload as Record<string, unknown>;
  return (
    typeof obj.siteId === 'string' &&
    obj.siteId.length > 0 &&
    typeof obj.eventId === 'string' &&
    obj.eventId.length > 0 &&
    typeof obj.ts === 'number'
  );
}

export function SocketProvider({ children }: { children: ReactNode }) {
  const { accessToken, logout } = useAuth();
  const { selectedSiteId } = useSite();
  const queryClient = useQueryClient();

  const [status, setStatus] = useState<SocketConnectionStatus>('disconnected');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [occupancyBySite, setOccupancyBySite] = useState<Record<string, LiveOccupancyEvent>>({});
  const [alertsBySite, setAlertsBySite] = useState<Record<string, AlertNotification[]>>({});

  useEffect(() => {
    if (!accessToken) {
      setStatus('disconnected');
      setErrorMessage(null);
      setOccupancyBySite({});
      setAlertsBySite({});
      return;
    }

    setStatus('connecting');
    setErrorMessage(null);

    const socket = createSocketClient(accessToken);

    function handleConnect() {
      setStatus('connected');
      setErrorMessage(null);
    }

    function handleDisconnect(reason: string) {
      if (reason === 'io client disconnect') {
        setStatus('disconnected');
      } else {
        setStatus('reconnecting');
      }
    }

    function handleConnectError(err: Error) {
      const msg = err?.message ?? 'Socket connection error';
      if (/auth|unauthorized|jwt|token/i.test(msg)) {
        setStatus('error');
        setErrorMessage(msg);
        socket.disconnect();
        logout('unauthorized');
        return;
      }
      setStatus('error');
      setErrorMessage(msg);
    }

    function handleReconnectAttempt() {
      setStatus('reconnecting');
    }

    function handleReconnect() {
      setStatus('connected');
      setErrorMessage(null);
      void queryClient.invalidateQueries({ queryKey: ['analytics'] });
    }

    function handleLiveOccupancy(payload: unknown) {
      if (!isValidLiveOccupancy(payload)) return;
      setOccupancyBySite((prev) => ({
        ...prev,
        [payload.siteId]: payload,
      }));
    }

    function handleAlert(payload: unknown) {
      if (!isValidAlert(payload)) return;
      setAlertsBySite((prev) => {
        const existing = prev[payload.siteId] ?? [];
        if (existing.some((item) => item.eventId === payload.eventId)) {
          return prev;
        }
        const nextItem: AlertNotification = { ...payload, read: false };
        return {
          ...prev,
          [payload.siteId]: [nextItem, ...existing].slice(0, MAX_ALERTS_PER_SITE),
        };
      });
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleConnectError);
    socket.on('live_occupancy', handleLiveOccupancy);
    socket.on('alert', handleAlert);
    socket.io.on('reconnect_attempt', handleReconnectAttempt);
    socket.io.on('reconnect', handleReconnect);

    socket.connect();

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleConnectError);
      socket.off('live_occupancy', handleLiveOccupancy);
      socket.off('alert', handleAlert);
      socket.io.off('reconnect_attempt', handleReconnectAttempt);
      socket.io.off('reconnect', handleReconnect);
      socket.disconnect();
    };
  }, [accessToken, logout, queryClient]);

  const markAlertRead = useCallback(
    (eventId: string) => {
      if (!selectedSiteId) return;
      setAlertsBySite((prev) => {
        const existing = prev[selectedSiteId];
        if (!existing) return prev;
        return {
          ...prev,
          [selectedSiteId]: existing.map((item) =>
            item.eventId === eventId ? { ...item, read: true } : item
          ),
        };
      });
    },
    [selectedSiteId]
  );

  const markAllAlertsRead = useCallback(() => {
    if (!selectedSiteId) return;
    setAlertsBySite((prev) => {
      const existing = prev[selectedSiteId];
      if (!existing || existing.length === 0) return prev;
      return {
        ...prev,
        [selectedSiteId]: existing.map((item) => (item.read ? item : { ...item, read: true })),
      };
    });
  }, [selectedSiteId]);

  const clearAlerts = useCallback(() => {
    if (!selectedSiteId) return;
    setAlertsBySite((prev) => {
      if (!prev[selectedSiteId]?.length) return prev;
      return {
        ...prev,
        [selectedSiteId]: [],
      };
    });
  }, [selectedSiteId]);

  const liveOccupancy = useMemo(
    () => (selectedSiteId ? occupancyBySite[selectedSiteId] ?? null : null),
    [selectedSiteId, occupancyBySite]
  );

  const alerts = useMemo(
    () => (selectedSiteId ? alertsBySite[selectedSiteId] ?? [] : []),
    [selectedSiteId, alertsBySite]
  );

  const unreadCount = useMemo(
    () => alerts.reduce((count, item) => (item.read ? count : count + 1), 0),
    [alerts]
  );

  const value = useMemo<SocketContextValue>(
    () => ({
      status,
      errorMessage,
      liveOccupancy,
      alerts,
      unreadCount,
      markAlertRead,
      markAllAlertsRead,
      clearAlerts,
    }),
    [
      status,
      errorMessage,
      liveOccupancy,
      alerts,
      unreadCount,
      markAlertRead,
      markAllAlertsRead,
      clearAlerts,
    ]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return ctx;
}

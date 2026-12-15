import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/features/auth/AuthContext';
import { getSites } from '@/services/sitesService';
import type { Site } from '@/types/site';

interface SiteContextValue {
  sites: Site[];
  selectedSite: Site | null;
  selectedSiteId: string | null;
  selectSite: (siteId: string) => void;
  isLoading: boolean;
  isError: boolean;
  error: Error | null;
  refetch: () => void;
}

const SiteContext = createContext<SiteContextValue | null>(null);

export function SiteProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated } = useAuth();
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);

  const {
    data: sites = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<Site[], Error>({
    queryKey: ['sites'],
    queryFn: getSites,
    enabled: isAuthenticated,
    staleTime: 5 * 60 * 1000,
  });

  // Reset selection on logout and select a valid default site once sites load.
  useEffect(() => {
    if (!isAuthenticated) {
      setSelectedSiteId(null);
      return;
    }

    if (sites.length > 0) {
      const stillValid = selectedSiteId && sites.some((s) => s.siteId === selectedSiteId);
      if (!stillValid) {
        setSelectedSiteId(sites[0].siteId);
      }
    } else if (!isLoading) {
      setSelectedSiteId(null);
    }
  }, [isAuthenticated, sites, selectedSiteId, isLoading]);

  const selectSite = useCallback(
    (siteId: string) => {
      if (sites.some((s) => s.siteId === siteId)) {
        setSelectedSiteId(siteId);
      }
    },
    [sites]
  );

  const selectedSite = useMemo(
    () => sites.find((s) => s.siteId === selectedSiteId) ?? null,
    [sites, selectedSiteId]
  );

  const handleRefetch = useCallback(() => {
    void refetch();
  }, [refetch]);

  const value = useMemo<SiteContextValue>(
    () => ({
      sites,
      selectedSite,
      selectedSiteId,
      selectSite,
      isLoading,
      isError,
      error: error ?? null,
      refetch: handleRefetch,
    }),
    [sites, selectedSite, selectedSiteId, selectSite, isLoading, isError, error, handleRefetch]
  );

  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}

export function useSite(): SiteContextValue {
  const ctx = useContext(SiteContext);
  if (!ctx) {
    throw new Error('useSite must be used within a SiteProvider');
  }
  return ctx;
}

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthContext';
import { SiteProvider } from '@/features/sites/SiteContext';
import { SocketProvider } from '@/features/socket/SocketContext';

export function AppProviders({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SiteProvider>
          <SocketProvider>
            <BrowserRouter>{children}</BrowserRouter>
          </SocketProvider>
        </SiteProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

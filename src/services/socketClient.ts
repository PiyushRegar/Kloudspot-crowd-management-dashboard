import { io, type Socket } from 'socket.io-client';
import { env } from '@/lib/env';

/**
 * Create a Socket.IO client configured for Kloudspot's authenticated stream.
 * Passes the JWT via `auth: { token }` and uses the default `/socket.io/` path.
 */
export function createSocketClient(token: string): Socket {
  return io(env.socketUrl, {
    path: '/socket.io/',
    auth: { token },
    autoConnect: false,
    reconnection: true,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 30_000,
  });
}

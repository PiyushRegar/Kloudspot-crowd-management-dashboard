import '@testing-library/jest-dom/vitest';
import { beforeAll, vi } from 'vitest';

beforeAll(async () => {
  await Promise.all([
    import('@/features/overview/OverviewPage'),
    import('@/features/entries/CrowdEntriesPage'),
  ]);
}, 20_000);

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

// Provide a clean mock socket emitter for jsdom unit tests by default.
type Listener = (...args: unknown[]) => void;

export function createMockSocket() {
  const listeners = new Map<string, Set<Listener>>();
  const managerListeners = new Map<string, Set<Listener>>();

  const add = (map: Map<string, Set<Listener>>, event: string, fn: Listener) => {
    if (!map.has(event)) map.set(event, new Set());
    map.get(event)!.add(fn);
  };
  const remove = (map: Map<string, Set<Listener>>, event: string, fn?: Listener) => {
    if (!fn) {
      map.delete(event);
      return;
    }
    map.get(event)?.delete(fn);
  };
  const emitLocal = (map: Map<string, Set<Listener>>, event: string, ...args: unknown[]) => {
    map.get(event)?.forEach((fn) => fn(...args));
  };

  return {
    connected: false,
    on: vi.fn((event: string, fn: Listener) => add(listeners, event, fn)),
    off: vi.fn((event: string, fn?: Listener) => remove(listeners, event, fn)),
    connect: vi.fn(),
    disconnect: vi.fn(),
    io: {
      on: vi.fn((event: string, fn: Listener) => add(managerListeners, event, fn)),
      off: vi.fn((event: string, fn?: Listener) => remove(managerListeners, event, fn)),
      __emit: (event: string, ...args: unknown[]) => emitLocal(managerListeners, event, ...args),
    },
    __emit: (event: string, ...args: unknown[]) => emitLocal(listeners, event, ...args),
    __listenerCount: (event: string) => listeners.get(event)?.size ?? 0,
  };
}

export const mockIoState = {
  lastSocket: createMockSocket(),
  sockets: [] as ReturnType<typeof createMockSocket>[],
};

vi.mock('socket.io-client', () => ({
  io: vi.fn(() => {
    const s = createMockSocket();
    mockIoState.lastSocket = s;
    mockIoState.sockets.push(s);
    return s;
  }),
}));

import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import {
  createLiveInvalidation,
  type LiveInvalidationSettings,
  type LiveSocketListeners,
  type OpenSocket,
} from './live-invalidation.setup';
import { authKeys, type SessionProbeResult } from './queries/auth.queries';
import type { RealtimeTicketGrant } from './queries/realtime.queries';

const GRANT: RealtimeTicketGrant = { url: 'wss://socket.example/prod', ticket: 'signed' };

interface FakeSocket {
  readonly address: string;
  readonly listeners: LiveSocketListeners;
  isClosed: boolean;
}

interface HarnessOptions {
  readonly grant?: RealtimeTicketGrant | null;
  readonly isOnPublicPage?: boolean;
}

function buildHarness(options: HarnessOptions = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const sockets: FakeSocket[] = [];
  const visibilityListeners: (() => void)[] = [];
  const connectivityListeners: (() => void)[] = [];
  const presenceListeners: (() => void)[] = [];
  const waits: { readonly milliseconds: number; readonly callback: () => void }[] = [];
  const page = { isVisible: true, isOnline: true, isMemberPresent: true };
  const requestTicket = vi.fn(() =>
    Promise.resolve(options.grant === undefined ? GRANT : options.grant),
  );
  const onLiveConnectionLost = vi.fn<() => void>();
  const openSocket: OpenSocket = (address, listeners) => {
    const socket: FakeSocket = { address, listeners, isClosed: false };
    sockets.push(socket);
    return {
      close: () => {
        socket.isClosed = true;
      },
    };
  };
  const settings: LiveInvalidationSettings = {
    queryClient,
    onLiveConnectionLost,
    clientId: 'tab-1',
    requestTicket,
    isPageVisible: () => page.isVisible,
    onPageVisibilityChange: (listener) => {
      visibilityListeners.push(listener);
    },
    isOnline: () => page.isOnline,
    onConnectivityChange: (listener) => {
      connectivityListeners.push(listener);
    },
    isMemberPresent: () => page.isMemberPresent,
    onPresenceChange: (listener) => {
      presenceListeners.push(listener);
    },
    wait: (milliseconds, callback) => {
      const wait = { milliseconds, callback };
      waits.push(wait);
      return () => {
        const index = waits.indexOf(wait);
        if (index !== -1) waits.splice(index, 1);
      };
    },
  };
  const live = createLiveInvalidation(settings);
  const screen = {
    leave: options.isOnPublicPage === true ? () => undefined : live.keepLive(openSocket),
  };
  return {
    leaveMemberScreen: () => screen.leave(),
    queryClient,
    sockets,
    waits,
    requestTicket,
    onLiveConnectionLost,
    signIn: () => {
      queryClient.setQueryData<SessionProbeResult>(authKeys.session(), { authenticated: true });
    },
    setOnline: (isOnline: boolean) => {
      page.isOnline = isOnline;
      connectivityListeners.forEach((listener) => {
        listener();
      });
    },
    setMemberPresent: (isMemberPresent: boolean) => {
      page.isMemberPresent = isMemberPresent;
      presenceListeners.forEach((listener) => {
        listener();
      });
    },
    setVisible: (isVisible: boolean) => {
      page.isVisible = isVisible;
      visibilityListeners.forEach((listener) => {
        listener();
      });
    },
  };
}

function lastSocket(sockets: readonly FakeSocket[]): FakeSocket {
  const socket = sockets.at(-1);
  if (socket === undefined) throw new Error('no socket was opened');
  return socket;
}

function isInvalidated(queryClient: QueryClient, queryKey: readonly string[]): boolean {
  return queryClient.getQueryState(queryKey)?.isInvalidated === true;
}

// @FollowsBlueprint test-pure-unit
describe('the live invalidation of one tab', () => {
  it('opens no socket before the member is signed in', async () => {
    const harness = buildHarness();
    harness.setVisible(true);
    await Promise.resolve();
    expect(harness.requestTicket).not.toHaveBeenCalled();
  });

  it('asks for no ticket on a public page, although the browser is signed in', async () => {
    const harness = buildHarness({ isOnPublicPage: true });
    harness.signIn();
    harness.setVisible(true);
    await Promise.resolve();
    expect(harness.requestTicket).not.toHaveBeenCalled();
  });

  it('closes the socket when the last member screen leaves the page', async () => {
    const harness = buildHarness();
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    lastSocket(harness.sockets).listeners.onOpen();
    harness.leaveMemberScreen();
    expect(lastSocket(harness.sockets).isClosed).toBe(true);
  });

  it('opens the socket the ticket names once a visible tab is signed in', async () => {
    const harness = buildHarness();
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    expect(lastSocket(harness.sockets).address).toBe(
      'wss://socket.example/prod?ticket=signed&client=tab-1',
    );
  });

  it('invalidates the queries that read what a message says was written, and only those', async () => {
    const harness = buildHarness();
    harness.queryClient.setQueryData(['setlists', 'list'], []);
    harness.queryClient.setQueryData(['studies', 'overview'], {});
    harness.queryClient.setQueryData(['songs', 'list'], []);
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    const socket = lastSocket(harness.sockets);
    socket.listeners.onOpen();
    socket.listeners.onMessage('{"kind":"stale","written":["setlists"]}');
    expect(isInvalidated(harness.queryClient, ['setlists', 'list'])).toBe(true);
    expect(isInvalidated(harness.queryClient, ['studies', 'overview'])).toBe(true);
    expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(false);
  });

  it('closes the socket when the page is hidden, and invalidates everything when it opens again', async () => {
    const harness = buildHarness();
    harness.queryClient.setQueryData(['songs', 'list'], []);
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    lastSocket(harness.sockets).listeners.onOpen();

    harness.setVisible(false);
    expect(lastSocket(harness.sockets).isClosed).toBe(true);
    lastSocket(harness.sockets).listeners.onClose();
    expect(harness.waits).toHaveLength(0);

    harness.setVisible(true);
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(2);
    });
    lastSocket(harness.sockets).listeners.onOpen();
    expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(true);
  });

  it('says once that the band was in sync until then, when an open connection is lost', async () => {
    const harness = buildHarness();
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    harness.setOnline(false);
    expect(harness.onLiveConnectionLost).not.toHaveBeenCalled();
    harness.setOnline(true);
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(2);
    });
    lastSocket(harness.sockets).listeners.onOpen();
    harness.setOnline(false);
    lastSocket(harness.sockets).listeners.onClose();
    expect(harness.onLiveConnectionLost).toHaveBeenCalledTimes(1);
  });

  it('lets go of the socket once the member left, and reads everything again on return', async () => {
    const harness = buildHarness();
    harness.queryClient.setQueryData(['songs', 'list'], []);
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    lastSocket(harness.sockets).listeners.onOpen();

    harness.setMemberPresent(false);
    lastSocket(harness.sockets).listeners.onClose();
    expect(lastSocket(harness.sockets).isClosed).toBe(true);
    expect(harness.waits).toHaveLength(0);
    expect(harness.requestTicket).toHaveBeenCalledTimes(1);
    expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(false);

    harness.setMemberPresent(true);
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(2);
    });
    lastSocket(harness.sockets).listeners.onOpen();
    expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(true);
  });

  it('asks for no ticket while the phone is offline, and reads everything again once back', async () => {
    const harness = buildHarness();
    harness.queryClient.setQueryData(['songs', 'list'], []);
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    lastSocket(harness.sockets).listeners.onOpen();

    harness.setOnline(false);
    lastSocket(harness.sockets).listeners.onClose();
    expect(lastSocket(harness.sockets).isClosed).toBe(true);
    expect(harness.waits).toHaveLength(0);
    expect(harness.requestTicket).toHaveBeenCalledTimes(1);

    harness.setOnline(true);
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(2);
    });
    lastSocket(harness.sockets).listeners.onOpen();
    expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(true);
  });

  it('invalidates at once while a write is pending, because the band draws its changes over the answer', async () => {
    const harness = buildHarness();
    harness.queryClient.setQueryData(['setlists', 'list'], []);
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    const socket = lastSocket(harness.sockets);
    socket.listeners.onOpen();
    const write = harness.queryClient
      .getMutationCache()
      .build(harness.queryClient, { mutationFn: () => new Promise(() => undefined) });
    void write.execute(undefined);

    socket.listeners.onMessage('{"kind":"stale","written":["setlists"]}');
    expect(isInvalidated(harness.queryClient, ['setlists', 'list'])).toBe(true);
  });

  it('reconnects after an unexpected close, once the delay has passed', async () => {
    const harness = buildHarness();
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(1);
    });
    lastSocket(harness.sockets).listeners.onClose();
    expect(harness.waits.map((wait) => wait.milliseconds)).toStrictEqual([1_000]);

    harness.waits[0]?.callback();
    await vi.waitFor(() => {
      expect(harness.sockets).toHaveLength(2);
    });
    expect(harness.requestTicket).toHaveBeenCalledTimes(2);
  });

  it('opens nothing when the API names no socket', async () => {
    const harness = buildHarness({ grant: { url: null, ticket: 'signed' } });
    harness.signIn();
    await vi.waitFor(() => {
      expect(harness.requestTicket).toHaveBeenCalledTimes(1);
    });
    harness.queryClient.setQueryData(['songs', 'list'], []);
    await Promise.resolve();
    expect(harness.sockets).toHaveLength(0);
    expect(harness.requestTicket).toHaveBeenCalledTimes(1);
  });
});

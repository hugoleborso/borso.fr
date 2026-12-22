/** @DependsOnExternal browser-websocket */
/** @Feature live-invalidation */

import type { QueryClient } from '@tanstack/react-query';
import { REALTIME_CLIENT_ID } from './api.client';
import {
  advanceLiveConnection,
  INITIAL_LIVE_CONNECTION,
  KEEP_ALIVE_FRAME,
  KEEP_ALIVE_INTERVAL_MS,
  type LiveConnectionEffects,
  type LiveConnectionEvent,
  selectInvalidationFilters,
} from './live-invalidation.core';
import { authKeys, type SessionProbeResult } from './queries/auth.queries';
import { type RealtimeTicketGrant, requestRealtimeTicket } from './queries/realtime.queries';
import { queryClient } from './query-client.setup';

const VISIBLE = 'visible';
const VISIBILITY_CHANGE_EVENT = 'visibilitychange';
const CONNECTIVITY_EVENTS = ['online', 'offline'] as const;

export interface LiveSocketListeners {
  readonly onOpen: () => void;
  readonly onMessage: (data: unknown) => void;
  readonly onClose: () => void;
}

export interface LiveSocket {
  readonly send: (frame: string) => void;
  readonly close: () => void;
}

export interface LiveInvalidationSettings {
  readonly queryClient: QueryClient;
  readonly clientId: string;
  readonly requestTicket: () => Promise<RealtimeTicketGrant | null>;
  readonly openSocket: (address: string, listeners: LiveSocketListeners) => LiveSocket;
  readonly isPageVisible: () => boolean;
  readonly onPageVisibilityChange: (listener: () => void) => void;
  readonly isOnline: () => boolean;
  readonly onConnectivityChange: (listener: () => void) => void;
  readonly wait: (milliseconds: number, callback: () => void) => () => void;
}

export interface LiveInvalidation {
  readonly refresh: () => void;
}

function isSignedIn(client: QueryClient): boolean {
  return client.getQueryData<SessionProbeResult>(authKeys.session())?.authenticated === true;
}

// @FollowsBlueprint machine-singleton
export function createLiveInvalidation(settings: LiveInvalidationSettings): LiveInvalidation {
  const client = settings.queryClient;
  let state = INITIAL_LIVE_CONNECTION;
  let socket: LiveSocket | null = null;
  let cancelRetry: (() => void) | null = null;
  let cancelKeepAlive: (() => void) | null = null;

  function stopKeepingAlive(): void {
    cancelKeepAlive?.();
    cancelKeepAlive = null;
  }

  function keepAlive(): void {
    stopKeepingAlive();
    cancelKeepAlive = settings.wait(KEEP_ALIVE_INTERVAL_MS, () => {
      socket?.send(KEEP_ALIVE_FRAME);
      keepAlive();
    });
  }

  function stop(): void {
    cancelRetry?.();
    cancelRetry = null;
    stopKeepingAlive();
    socket?.close();
    socket = null;
  }

  function open(generation: number, address: string): void {
    socket = settings.openSocket(address, {
      onOpen: () => {
        const isAbandoned = generation !== state.generation;
        if (isAbandoned) return;
        keepAlive();
        dispatch({ kind: 'socket-opened', generation, isMutating: client.isMutating() > 0 });
      },
      onMessage: (data) => {
        dispatch({
          kind: 'message-received',
          generation,
          data,
          isMutating: client.isMutating() > 0,
        });
      },
      onClose: () => {
        const isAbandoned = generation !== state.generation;
        if (isAbandoned) return;
        stopKeepingAlive();
        dispatch({ kind: 'socket-closed', generation });
      },
    });
  }

  function fetchTicket(generation: number): void {
    void settings.requestTicket().then((grant) => {
      dispatch({ kind: 'ticket-answered', generation, grant, clientId: settings.clientId });
    });
  }

  function scheduleRetry(generation: number, delayMilliseconds: number): void {
    cancelRetry = settings.wait(delayMilliseconds, () => {
      cancelRetry = null;
      dispatch({ kind: 'retry-due', generation });
    });
  }

  function apply(effects: LiveConnectionEffects): void {
    if (effects.isStopping) stop();
    if (effects.ticketRequestFor !== null) fetchTicket(effects.ticketRequestFor);
    if (effects.socketToOpen !== null) {
      open(effects.socketToOpen.generation, effects.socketToOpen.address);
    }
    if (effects.retry !== null) {
      scheduleRetry(effects.retry.generation, effects.retry.delayMilliseconds);
    }
    for (const filter of selectInvalidationFilters(effects.writtenRootsToInvalidate)) {
      void client.invalidateQueries(filter);
    }
  }

  function dispatch(event: LiveConnectionEvent): void {
    const step = advanceLiveConnection(state, event);
    state = step.state;
    apply(step.effects);
  }

  function refresh(): void {
    dispatch({
      kind: 'conditions-changed',
      isSignedIn: isSignedIn(client),
      isPageVisible: settings.isPageVisible(),
      isOnline: settings.isOnline(),
    });
  }

  client.getQueryCache().subscribe(refresh);
  client.getMutationCache().subscribe(() => {
    dispatch({ kind: 'mutations-changed', isMutating: client.isMutating() > 0 });
  });
  settings.onPageVisibilityChange(refresh);
  settings.onConnectivityChange(refresh);

  return { refresh };
}

function openBrowserSocket(address: string, listeners: LiveSocketListeners): LiveSocket {
  const socket = new WebSocket(address);
  socket.addEventListener('open', listeners.onOpen);
  socket.addEventListener('message', (event: MessageEvent<unknown>) => {
    listeners.onMessage(event.data);
  });
  socket.addEventListener('close', listeners.onClose);
  return { send: (frame) => socket.send(frame), close: () => socket.close() };
}

function isDocumentVisible(): boolean {
  return document.visibilityState === VISIBLE;
}

function listenToVisibility(listener: () => void): void {
  document.addEventListener(VISIBILITY_CHANGE_EVENT, listener);
}

function isBrowserOnline(): boolean {
  return navigator.onLine;
}

function listenToConnectivity(listener: () => void): void {
  for (const event of CONNECTIVITY_EVENTS) window.addEventListener(event, listener);
}

function waitInBrowser(milliseconds: number, callback: () => void): () => void {
  const timer = setTimeout(callback, milliseconds);
  return () => clearTimeout(timer);
}

export function startLiveInvalidation(): void {
  createLiveInvalidation({
    queryClient,
    clientId: REALTIME_CLIENT_ID,
    requestTicket: requestRealtimeTicket,
    openSocket: openBrowserSocket,
    isPageVisible: isDocumentVisible,
    onPageVisibilityChange: listenToVisibility,
    isOnline: isBrowserOnline,
    onConnectivityChange: listenToConnectivity,
    wait: waitInBrowser,
  }).refresh();
}

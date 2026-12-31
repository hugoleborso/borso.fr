/** @DependsOnExternal browser-websocket */
/** @Feature live-invalidation */

import { type Connect, connectWhileRead } from '@borso/shared/realtime/connect-while-read';
import type { QueryClient } from '@tanstack/react-query';
import { REALTIME_CLIENT_ID } from './api.client';
import {
  advanceLiveConnection,
  INITIAL_LIVE_CONNECTION,
  isConnectionLost,
  type LiveConnectionEffects,
  type LiveConnectionEvent,
  selectInvalidationFilters,
} from './live-invalidation.core';
import { bandListKey } from './band/band-lists.core';
import { noteBandStillInSync } from './band/band.setup';
import { readMemberPresence } from './member-presence.setup';
import { isSignedIn } from './queries/auth.queries';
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
  readonly close: () => void;
}

export type OpenSocket = (address: string, listeners: LiveSocketListeners) => LiveSocket;

export interface LiveInvalidationSettings {
  readonly queryClient: QueryClient;
  readonly clientId: string;
  readonly requestTicket: () => Promise<RealtimeTicketGrant | null>;
  readonly isPageVisible: () => boolean;
  readonly onPageVisibilityChange: (listener: () => void) => void;
  readonly isOnline: () => boolean;
  readonly onConnectivityChange: (listener: () => void) => void;
  readonly isMemberPresent: () => boolean;
  readonly onPresenceChange: (listener: () => void) => void;
  readonly onLiveConnectionLost: () => void;
  readonly wait: (milliseconds: number, callback: () => void) => () => void;
}

export interface LiveInvalidation {
  readonly keepLive: (openSocket: OpenSocket) => () => void;
}

// @FollowsBlueprint machine-singleton
export function createLiveInvalidation(settings: LiveInvalidationSettings): LiveInvalidation {
  const client = settings.queryClient;
  let state = INITIAL_LIVE_CONNECTION;
  let socket: LiveSocket | null = null;
  let cancelRetry: (() => void) | null = null;
  let openSocket: OpenSocket | null = null;

  function stop(): void {
    cancelRetry?.();
    cancelRetry = null;
    socket?.close();
    socket = null;
  }

  function open(generation: number, address: string): void {
    if (openSocket === null) return;
    socket = openSocket(address, {
      onOpen: () => {
        dispatch({ kind: 'socket-opened', generation });
      },
      onMessage: (data) => {
        dispatch({ kind: 'message-received', generation, data });
      },
      onClose: () => {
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
    const isLost = isConnectionLost(state, step.state);
    state = step.state;
    if (isLost) settings.onLiveConnectionLost();
    apply(step.effects);
  }

  function refresh(): void {
    dispatch({
      kind: 'conditions-changed',
      isMemberScreenShown: openSocket !== null,
      isSignedIn: isSignedIn(client),
      isPageVisible: settings.isPageVisible(),
      isOnline: settings.isOnline(),
      isMemberPresent: settings.isMemberPresent(),
    });
  }

  function keepLive(openSocketOfScreen: OpenSocket): () => void {
    openSocket = openSocketOfScreen;
    refresh();
    return () => {
      openSocket = null;
      refresh();
    };
  }

  client.getQueryCache().subscribe(refresh);
  settings.onPageVisibilityChange(refresh);
  settings.onConnectivityChange(refresh);
  settings.onPresenceChange(refresh);

  return { keepLive };
}

function openBrowserSocket(
  connect: Connect,
  address: string,
  listeners: LiveSocketListeners,
): LiveSocket {
  const socket = connect(address);
  socket.addEventListener('open', listeners.onOpen);
  socket.addEventListener('message', (event: MessageEvent<unknown>) => {
    listeners.onMessage(event.data);
  });
  socket.addEventListener('close', listeners.onClose);
  return { close: () => socket.close() };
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

function watchBandInBrowser(): LiveInvalidation {
  const presence = readMemberPresence();
  return createLiveInvalidation({
    queryClient,
    clientId: REALTIME_CLIENT_ID,
    requestTicket: requestRealtimeTicket,
    isPageVisible: isDocumentVisible,
    onPageVisibilityChange: listenToVisibility,
    isOnline: isBrowserOnline,
    onConnectivityChange: listenToConnectivity,
    isMemberPresent: presence.isPresent,
    onPresenceChange: presence.onChange,
    onLiveConnectionLost: noteBandStillInSync,
    wait: waitInBrowser,
  });
}

const started: { live?: LiveInvalidation } = {};

export function keepBandLive(): () => void {
  const live = (started.live ??= watchBandInBrowser());
  const read = { queryClient, updates: bandListKey('sessions') };
  return connectWhileRead(read, (connect) =>
    live.keepLive((address, listeners) => openBrowserSocket(connect, address, listeners)),
  );
}

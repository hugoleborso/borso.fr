/** @DependsOnExternal browser-websocket */

import type { QueryClient } from '@tanstack/react-query';
import { isConnectionUsed, LIVE_CONNECTION_EVENT, type NamedKey } from './connect-while-read.core';

const FIRST_DISPLAY_EVENT = 'resize';

export type Connect = (address: string) => WebSocket;

export interface LiveRead {
  readonly queryClient: QueryClient;
  readonly updates: NamedKey;
}

function connect(address: string): WebSocket {
  // eslint-disable-next-line no-restricted-globals -- the one place that opens a connection, handed only to the callback of connectWhileRead
  return new WebSocket(address);
}

/**
 * @Blueprint adapter-connection-held-by-a-read
 * @BlueprintName Connection Held By The Read It Updates
 * @BlueprintUsage Use for every connection a site keeps open with its API. Name the read its messages update, and open the connection in the callback, with the ticket it needs.
 * @BlueprintDescription The browser shares a session between its tabs, and `document.visibilityState` says visible on a page Firefox for Android loaded and never displayed, so neither says that a page needs the connection. A mounted component that reads the updated query does. The callback runs when the first one mounts and its cleanup when the last one leaves, wherever this function was called from. The width stays 0 until the first display. Each opening is announced on `window`, and `pnpm screens` refuses it on a screen whose walk does not say `isLive`, which is what stops a query every page reads.
 */
export function connectWhileRead(
  { queryClient, updates }: LiveRead,
  open: (connect: Connect) => () => void,
): () => void {
  const cache = queryClient.getQueryCache();
  const held: { hasBeenDisplayed: boolean; isOpen: boolean; closing: (() => void)[] } = {
    hasBeenDisplayed: false,
    isOpen: false,
    closing: [],
  };

  const hold = (isWanted: boolean): void => {
    if (isWanted === held.isOpen) return;
    held.isOpen = isWanted;
    if (!isWanted) {
      for (const close of held.closing.splice(0)) close();
      return;
    }
    window.dispatchEvent(new CustomEvent(LIVE_CONNECTION_EVENT, { detail: updates }));
    held.closing.push(open(connect));
  };
  const follow = (): void => {
    held.hasBeenDisplayed ||= window.innerWidth > 0;
    const { length: readerCount } = cache.findAll({ queryKey: updates, type: 'active' });
    hold(isConnectionUsed({ hasBeenDisplayed: held.hasBeenDisplayed, readerCount }));
  };

  const stopFollowing = cache.subscribe(follow);
  window.addEventListener(FIRST_DISPLAY_EVENT, follow);
  follow();

  return () => {
    stopFollowing();
    window.removeEventListener(FIRST_DISPLAY_EVENT, follow);
    hold(false);
  };
}

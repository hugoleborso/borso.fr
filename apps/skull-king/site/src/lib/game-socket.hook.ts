import { type QueryClient, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { type GameCache, isBehindNotice, receiveBroadcast } from './game-cache.core';
import { gameKeys } from './queries/game.queries';

const RECONNECT_DELAY_MS = 1_500;

function buildSocketAddress(baseUrl: string, joinCode: string): string {
  const address = new URL(baseUrl);
  address.searchParams.set('code', joinCode);
  return address.toString();
}

async function dropReadsUnderWayAndReadAgain(
  queryClient: QueryClient,
  joinCode: string,
): Promise<void> {
  const queryKey = gameKeys.detail(joinCode);
  await queryClient.cancelQueries({ queryKey });
  await queryClient.invalidateQueries({ queryKey });
}

// @FollowsBlueprint hook-socket-feeding-the-query-cache
export function useGameSocket(socketUrl: string | null, joinCode: string): void {
  const queryClient = useQueryClient();

  // eslint-disable-next-line borso/no-use-effect -- synchronises with an external system: the WebSocket connection to API Gateway, which owns its own lifetime, renders nothing, and has to be closed when the screen goes away
  useEffect(() => {
    if (socketUrl === null || joinCode.length === 0) return;

    let isClosed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const open = () => {
      if (isClosed) return;
      socket = new WebSocket(buildSocketAddress(socketUrl, joinCode));
      socket.addEventListener('message', (event: MessageEvent<unknown>) => {
        const key = gameKeys.detail(joinCode);
        queryClient.setQueryData<GameCache>(key, (cache) =>
          receiveBroadcast(cache, event.data, joinCode),
        );
        const cache = queryClient.getQueryData<GameCache>(key);
        const isBehind = isBehindNotice(cache, event.data, joinCode);
        if (isBehind) {
          void dropReadsUnderWayAndReadAgain(queryClient, joinCode);
        }
      });
      socket.addEventListener('close', () => {
        if (isClosed) return;
        reconnectTimer = setTimeout(open, RECONNECT_DELAY_MS);
      });
    };

    open();

    return () => {
      isClosed = true;
      if (reconnectTimer !== null) clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [socketUrl, joinCode, queryClient]);
}

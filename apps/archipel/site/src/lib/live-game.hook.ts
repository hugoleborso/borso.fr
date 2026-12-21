/** @DependsOnExternal browser-websocket */

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { planWake, waitBeforeWake } from './deadline-wake.core';
import { type GameCache, parseLiveMessage, receiveLiveMessage } from './game-cache.core';
import {
  buildSocketAddress,
  isLogBehind,
  isPageShown,
  LOG_CATCH_UP_MILLISECONDS,
  RECONNECT_DELAY_MILLISECONDS,
  shouldWake,
} from './live-game.core';
import { fetchGame, gameKeys, requestAdvance } from './queries/game.queries';
import { announceReaction } from './reaction.store';
import { playTableSounds } from './table-sound.adapter';
import { listTableSounds } from './table-sound.core';
import { isTurnHandedToViewer } from './turn-pulse.core';
import { pulseForTurn } from './vibration.adapter';

const VISIBILITY_EVENT = 'visibilitychange';

// @FollowsBlueprint hook-socket-feeding-the-query-cache
export function useLiveGame(socketUrl: string | null, code: string, token: string | null): void {
  const queryClient = useQueryClient();

  // eslint-disable-next-line borso/no-use-effect -- synchronises with external systems: the WebSocket to API Gateway, the wall clock of the next deadline the server has to be woken for, the page visibility that a locked phone changes, and the speaker that sounds what the table did
  useEffect(() => {
    if (code.length === 0) return;
    const key = gameKeys.detail(code);
    let isClosed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
    let wakeTimer: ReturnType<typeof setTimeout> | undefined;
    let firedWakeKey: string | null = null;
    let catchUpTimer: ReturnType<typeof setTimeout> | undefined;
    const refetch = () => {
      fetchGame(queryClient, code, token).catch(() => undefined);
    };

    const catchUpLog = (viewRevision: number) => {
      const cache = queryClient.getQueryData<GameCache>(key);
      if (cache === undefined || catchUpTimer !== undefined) return;
      if (!isLogBehind(cache.log.at(-1)?.revision ?? null, viewRevision)) return;
      catchUpTimer = setTimeout(() => {
        catchUpTimer = undefined;
        refetch();
      }, LOG_CATCH_UP_MILLISECONDS);
    };

    const scheduleWake = () => {
      clearTimeout(wakeTimer);
      const cache = queryClient.getQueryData<GameCache>(key);
      if (cache === undefined) return;
      const plan = planWake({
        revision: cache.view.revision,
        deadlines: cache.view.deadlines,
        viewer: cache.view.viewer,
        connectedSeats: cache.connectedSeats,
        table: cache.table,
        controls: cache.view,
        absences: cache.absences,
      });
      if (plan === null || !shouldWake(plan.key, firedWakeKey)) return;
      wakeTimer = setTimeout(
        () => {
          firedWakeKey = plan.key;
          void requestAdvance(queryClient, code, token, plan.revision);
        },
        waitBeforeWake(plan, Date.now()),
      );
    };

    const open = () => {
      if (isClosed || socketUrl === null) return;
      socket = new WebSocket(buildSocketAddress(socketUrl, code, token));
      socket.addEventListener('message', (event: MessageEvent<unknown>) => {
        const message = parseLiveMessage(event.data);
        if (message === null) return;
        const isReaction = message.kind === 'reaction';
        const isView = message.kind === 'view';
        if (isReaction) announceReaction(message);
        const before = queryClient.getQueryData<GameCache>(key);
        const after = queryClient.setQueryData<GameCache>(key, (previous) =>
          previous === undefined ? previous : receiveLiveMessage(previous, message),
        );
        const isViewerTurnNow = isTurnHandedToViewer(before?.view, after?.view);
        if (isViewerTurnNow) pulseForTurn();
        if (isView) catchUpLog(message.view.revision);
      });
      socket.addEventListener('close', () => {
        if (isClosed) return;
        reconnectTimer = setTimeout(() => {
          open();
          refetch();
        }, RECONNECT_DELAY_MILLISECONDS);
      });
    };

    const onVisibilityChange = () => {
      if (!isPageShown(document.visibilityState)) return;
      refetch();
      const isSocketClosed = socket === null || socket.readyState === WebSocket.CLOSED;
      if (isSocketClosed) open();
    };

    let heardView = queryClient.getQueryData<GameCache>(key)?.view;
    const unsubscribe = queryClient.getQueryCache().subscribe(() => {
      const view = queryClient.getQueryData<GameCache>(key)?.view;
      playTableSounds(listTableSounds(heardView, view));
      heardView = view;
      scheduleWake();
    });

    open();
    scheduleWake();
    document.addEventListener(VISIBILITY_EVENT, onVisibilityChange);

    return () => {
      isClosed = true;
      unsubscribe();
      document.removeEventListener(VISIBILITY_EVENT, onVisibilityChange);
      clearTimeout(reconnectTimer);
      clearTimeout(wakeTimer);
      clearTimeout(catchUpTimer);
      socket?.close();
    };
  }, [socketUrl, code, token, queryClient]);
}

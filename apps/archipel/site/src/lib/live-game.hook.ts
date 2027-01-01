/** @DependsOnExternal browser-websocket */

import { buildTableEntryFrame } from '@domain/table-entry.core';
import { type Connect, connectWhileRead } from '@borso/shared/realtime/connect-while-read';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { countWake, planWake, type WakeAttempts, waitBeforeWake } from './deadline-wake.core';
import { type GameCache, parseLiveMessage, receiveLiveMessage } from './game-cache.core';
import {
  buildSocketAddress,
  ENTRY_TIMEOUT_MILLISECONDS,
  isLogBehind,
  LOG_CATCH_UP_MILLISECONDS,
  RECONNECT_DELAY_MILLISECONDS,
  shouldCatchUp,
  shouldReconnect,
} from './live-game.core';
import { fetchGame, gameKeys, requestAdvance } from './queries/game.queries';
import { announceReaction } from './reaction.store';
import { readSeaMode } from './sea/sea-scene.store';
import { loadTableSounds, playTableSounds } from './table-sound.adapter';
import { listTableSounds } from './table-sound.core';
import { isTurnHandedToViewer } from './turn-pulse.core';
import { pulseForTurn } from './vibration.adapter';

const VISIBILITY_EVENT = 'visibilitychange';
const PAGE_HIDE_EVENT = 'pagehide';
const PAGE_SHOW_EVENT = 'pageshow';

// @FollowsBlueprint hook-socket-feeding-the-query-cache
export function useLiveGame(socketUrl: string | null, code: string, token: string | null): void {
  const queryClient = useQueryClient();

  // eslint-disable-next-line borso/no-use-effect -- synchronises with external systems: the WebSocket to API Gateway, the wall clock of the next deadline the server has to be woken for, the page visibility that a locked phone changes, the back-forward cache that parks the page with its socket open, and the speaker that sounds what the table did
  useEffect(() => {
    if (code.length === 0) return;
    const key = gameKeys.detail(code);
    return connectWhileRead({ queryClient, updates: key }, (connect) => {
      let isClosed = false;
      let isParked = false;
      let socket: ReturnType<Connect> | null = null;
      let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
      let wakeTimer: ReturnType<typeof setTimeout> | undefined;
      let wakeAttempts: WakeAttempts | null = null;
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
        if (plan === null) return;
        const wait = waitBeforeWake(plan, wakeAttempts, Date.now());
        if (wait === null) return;
        wakeTimer = setTimeout(() => {
          wakeAttempts = countWake(plan, wakeAttempts, Date.now());
          void requestAdvance(queryClient, code, token, plan.revision).finally(() => {
            if (!isClosed) scheduleWake();
          });
        }, wait);
      };

      const open = () => {
        if (isClosed || socketUrl === null) return;
        const opened = connect(buildSocketAddress(socketUrl, code, token));
        socket = opened;
        let hasEntered = false;
        let entryTimer: ReturnType<typeof setTimeout> | undefined;
        opened.addEventListener('open', () => {
          opened.send(buildTableEntryFrame(code, token, readSeaMode()));
          entryTimer = setTimeout(() => {
            opened.close();
          }, ENTRY_TIMEOUT_MILLISECONDS);
        });
        opened.addEventListener('message', (event: MessageEvent<unknown>) => {
          const message = parseLiveMessage(event.data);
          if (message === null) return;
          if (!hasEntered) {
            hasEntered = true;
            clearTimeout(entryTimer);
            refetch();
          }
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
        opened.addEventListener('close', () => {
          clearTimeout(entryTimer);
          const isLatest = socket === opened;
          if (!shouldReconnect({ isGameLeft: isClosed, isPageParked: isParked, isLatest })) return;
          reconnectTimer = setTimeout(() => {
            open();
            refetch();
          }, RECONNECT_DELAY_MILLISECONDS);
        });
      };

      const catchUp = () => {
        refetch();
        const isSocketClosed = socket === null || socket.readyState === socket.CLOSED;
        if (isSocketClosed) open();
      };

      const onVisibilityChange = () => {
        if (!shouldCatchUp(isParked, document.visibilityState)) return;
        catchUp();
      };

      const onPageHide = () => {
        isParked = true;
        clearTimeout(reconnectTimer);
        socket?.close();
      };

      const onPageShow = () => {
        if (!isParked) return;
        isParked = false;
        catchUp();
      };

      let heardGame = queryClient.getQueryData<GameCache>(key);
      const unsubscribe = queryClient.getQueryCache().subscribe(() => {
        const game = queryClient.getQueryData<GameCache>(key);
        playTableSounds(listTableSounds(heardGame, game));
        heardGame = game;
        if (game !== undefined) loadTableSounds();
        scheduleWake();
      });

      if (heardGame !== undefined) loadTableSounds();
      open();
      scheduleWake();
      document.addEventListener(VISIBILITY_EVENT, onVisibilityChange);
      window.addEventListener(PAGE_HIDE_EVENT, onPageHide);
      window.addEventListener(PAGE_SHOW_EVENT, onPageShow);

      return () => {
        isClosed = true;
        unsubscribe();
        document.removeEventListener(VISIBILITY_EVENT, onVisibilityChange);
        window.removeEventListener(PAGE_HIDE_EVENT, onPageHide);
        window.removeEventListener(PAGE_SHOW_EVENT, onPageShow);
        clearTimeout(reconnectTimer);
        clearTimeout(wakeTimer);
        clearTimeout(catchUpTimer);
        socket?.close();
      };
    });
  }, [socketUrl, code, token, queryClient]);
}

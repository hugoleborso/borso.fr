/** @Feature game */

import type { RoundPhase } from '@domain/round.core';
import {
  type QueryClient,
  skipToken,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { api, ApiError } from '../api.client';
import { readFailureCode } from '../api-failure.core';
import {
  addPendingEdit,
  dropPendingEdit,
  type GameCache,
  type PendingEdit,
  readShownGame,
  receiveGame,
  selectShownGame,
} from '../game-cache.core';
import type { BonusEdit } from '../bonus-count.core';
import {
  type GameEdit,
  isRefusalKept,
  type RoundEdit,
  type SeenCellEdit,
  type SeenPlayerEdit,
} from '../game-edits.core';
import { selectLatestEntry } from '../game-scores.core';
import { describeRefusedWrite, type RefusedWrite } from '../refused-write.core';
import type { TablePlace } from '../table-place.core';
import type { GameEntry, GameView } from '../game-view.core';
import { type RosterPlayer, selectSeatsToCreate } from '../roster.core';

export const gameKeys = {
  all: ['game'] as const,
  detail: (joinCode: string) => [...gameKeys.all, joinCode] as const,
  config: ['config'] as const,
  refusal: (joinCode: string) => ['game-refusal', joinCode] as const,
  writes: (joinCode: string) => [...gameKeys.all, joinCode, 'write'] as const,
};

interface KeptRefusal {
  readonly failure: Error;
  readonly refused: RefusedWrite | null;
}

interface GameAnswer {
  readonly ok: boolean;
  readonly status: number;
  json(): Promise<{ readonly game: GameView }>;
}

async function readGame(response: GameAnswer): Promise<GameView> {
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    throw new ApiError(response.status, readFailureCode(body));
  }
  const body = await response.json();
  return body.game;
}

export function settleGame(queryClient: QueryClient, game: GameView): void {
  queryClient.setQueryData<GameCache>(gameKeys.detail(game.joinCode), (cache) =>
    receiveGame(cache, game),
  );
}

export function useConfig() {
  return useQuery({
    queryKey: gameKeys.config,
    queryFn: async () => {
      const response = await api.api.config.$get();
      if (!response.ok) return { websocketUrl: null };
      return await response.json();
    },
    staleTime: Number.POSITIVE_INFINITY,
  });
}

// @FollowsBlueprint query-module
export function useGame(joinCode: string) {
  const queryClient = useQueryClient();
  const key = gameKeys.detail(joinCode);
  return useQuery({
    queryKey: key,
    queryFn: async (): Promise<GameCache> => {
      const response = await api.api.games[':code'].$get({ param: { code: joinCode } });
      const fetched = await readGame(response);
      return receiveGame(queryClient.getQueryData<GameCache>(key), fetched);
    },
    select: selectShownGame,
    enabled: joinCode.length > 0,
  });
}

// @FollowsBlueprint query-settled-from-the-write-response
export interface TableToSeat {
  readonly players: readonly RosterPlayer[];
  readonly isFirstSeatMine: boolean;
  readonly hasExpansion: boolean;
}

export function useCreateGame() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (table: TableToSeat): Promise<GameView> => {
      const players = selectSeatsToCreate(table.players, table.isFirstSeatMine);
      const json = { players: [...players], hasExpansion: table.hasExpansion };
      return await readGame(await api.api.games.$post({ json }));
    },
    onSuccess: (game) => {
      settleGame(queryClient, game);
    },
  });
}

export function useRematch(joinCode: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (): Promise<GameView> => {
      const response = await api.api.games[':code'].rematch.$post({ param: { code: joinCode } });
      return await readGame(response);
    },
    onSuccess: (game) => {
      settleGame(queryClient, game);
    },
  });
}

/**
 * @Blueprint query-optimistic-write-guarded-by-read-time
 * @BlueprintName Query Optimistic Write Laid Over The Newest Server View
 * @BlueprintUsage Use for a write that a broadcast of the whole record also reaches, where every tap has to show at once and several phones write the same record.
 * @BlueprintDescription Records the edit as pending in `onMutate` beside the server's view rather than writing a prediction over it, so a broadcast from another phone that lands meanwhile still replaces the server's view and the screen shows both. The answer goes through the same newest-wins rule as every broadcast and read, and the edit leaves the pending list by its own id once the write settles, because the cache copies the edits it holds, whether it succeeded or failed, so a refused write vanishes from the screen without any snapshot to restore. A refusal reads the record again, because this phone may have missed the change that caused it. The refusal of a round or player write is kept in the cache, with what its author typed, until the next tap rather than in the hook, whose own error is gone as soon as a later write is sent or the screen that sent it closes.
 */
export function useOptimisticGameWrite<TVariables>(
  joinCode: string,
  describeEdit: (variables: TVariables) => GameEdit,
  send: (variables: TVariables) => Promise<GameView>,
) {
  const queryClient = useQueryClient();
  const key = gameKeys.detail(joinCode);
  return useMutation({
    mutationFn: send,
    mutationKey: gameKeys.writes(joinCode),
    scope: { id: `game-${joinCode}` },
    onMutate: async (variables: TVariables) => {
      queryClient.setQueryData<KeptRefusal | null>(gameKeys.refusal(joinCode), null);
      await queryClient.cancelQueries({ queryKey: key });
      const pending: PendingEdit = { id: Symbol('pending edit'), edit: describeEdit(variables) };
      queryClient.setQueryData<GameCache>(key, (cache) => addPendingEdit(cache, pending));
      return { pending };
    },
    onError: (failure, variables) => {
      const change = describeEdit(variables);
      const isKept = isRefusalKept(change);
      if (isKept) {
        const game = queryClient.getQueryData<GameCache>(key)?.server;
        queryClient.setQueryData<KeptRefusal | null>(gameKeys.refusal(joinCode), {
          failure,
          refused: describeRefusedWrite(game, change),
        });
      }
      // eslint-disable-next-line borso/no-refetch-of-optimistically-written-query -- a refused write answers no game to reconcile from, and receiveGame drops a read of an older revision
      void queryClient.invalidateQueries({ queryKey: key });
    },
    onSuccess: (game) => {
      settleGame(queryClient, game);
    },
    onSettled: (_game, _failure, _variables, context) => {
      const pending = context?.pending;
      if (pending === undefined) return;
      queryClient.setQueryData<GameCache>(key, (cache) => dropPendingEdit(cache, pending));
    },
  });
}

export interface WriteRefusal {
  readonly failure: Error | null;
  readonly refused: RefusedWrite | null;
  readonly forget: () => void;
}

// @FollowsBlueprint query-module
export function useWriteRefusal(joinCode: string): WriteRefusal {
  const queryClient = useQueryClient();
  const queryKey = gameKeys.refusal(joinCode);
  const kept = useQuery<KeptRefusal | null>({ queryKey, queryFn: skipToken, gcTime: 0 });
  return {
    failure: kept.data?.failure ?? null,
    refused: kept.data?.refused ?? null,
    forget: () => {
      queryClient.setQueryData<KeptRefusal | null>(queryKey, null);
    },
  };
}

export interface EntryWrite {
  readonly roundNumber: number;
  readonly playerId: string;
  readonly edit: BonusEdit | SeenCellEdit;
}

export function useWriteEntry(joinCode: string) {
  return useOptimisticGameWrite(
    joinCode,
    (write: EntryWrite) => ({
      kind: 'entry',
      roundNumber: write.roundNumber,
      playerId: write.playerId,
      edit: write.edit,
    }),
    async (write) => {
      const response = await api.api.games[':code'].rounds[':round'].entries[':playerId'].$put({
        param: { code: joinCode, round: String(write.roundNumber), playerId: write.playerId },
        json: { ...write.edit },
      });
      return await readGame(response);
    },
  );
}

export interface RoundWrite {
  readonly roundNumber: number;
  readonly edit: RoundEdit;
}

export function useWriteRound(joinCode: string) {
  return useOptimisticGameWrite(
    joinCode,
    (write: RoundWrite) => ({ kind: 'round', roundNumber: write.roundNumber, edit: write.edit }),
    async (write) => {
      const response = await api.api.games[':code'].rounds[':round'].$put({
        param: { code: joinCode, round: String(write.roundNumber) },
        json: { ...write.edit },
      });
      return await readGame(response);
    },
  );
}

export interface PhaseMove {
  readonly round: number;
  readonly phase: RoundPhase;
}

export interface TableMove extends PhaseMove {
  readonly from: TablePlace;
}

export function useMovePhase(joinCode: string) {
  return useOptimisticGameWrite(
    joinCode,
    (move: TableMove) => ({ kind: 'phase', round: move.round, phase: move.phase }),
    async (move) => {
      const response = await api.api.games[':code'].phase.$put({
        param: { code: joinCode },
        json: { round: move.round, phase: move.phase },
      });
      return await readGame(response);
    },
  );
}

export interface PlayerChange {
  readonly playerId: string;
  readonly edit: SeenPlayerEdit;
}

export function useChangePlayer(joinCode: string) {
  return useOptimisticGameWrite(
    joinCode,
    (change: PlayerChange) => ({ kind: 'player', playerId: change.playerId, edit: change.edit }),
    async (change) => {
      const response = await api.api.games[':code'].players[':playerId'].$patch({
        param: { code: joinCode, playerId: change.playerId },
        json: { ...change.edit },
      });
      return await readGame(response);
    },
  );
}

export function useReadLatestEntry(joinCode: string) {
  const queryClient = useQueryClient();
  return (roundNumber: number, playerId: string): GameEntry | null =>
    selectLatestEntry(
      readShownGame(queryClient.getQueryData<GameCache>(gameKeys.detail(joinCode))),
      roundNumber,
      playerId,
    );
}

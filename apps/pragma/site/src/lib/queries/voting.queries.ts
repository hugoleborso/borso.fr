/** @Feature setlist-voting */

import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';
import { setlistKeys } from './setlists.queries';
import { applyScoreToBoard, type VoteBoard } from './voting.utils';
import { writeKeepingStaleness } from './cache-write.queries';

const VOTING_WRITE_SCOPE = { id: 'voting-writes' } as const;

export const votingKeys = {
  all: ['voting'] as const,
  board: (setlistId: string) => [...votingKeys.all, 'board', setlistId] as const,
  proposal: (setlistId: string) => [...votingKeys.all, 'proposal', setlistId] as const,
};

async function throwOnFailure(response: Response, label: string) {
  if (response.ok) return;
  const failureBody: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, `${label} ${String(response.status)}`, failureBody);
}

const BOARD_REFRESH_MS = 15_000;

// @FollowsBlueprint query-polling
export function useVoteBoard(setlistId: string) {
  return useQuery({
    queryKey: votingKeys.board(setlistId),
    refetchInterval: BOARD_REFRESH_MS,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<VoteBoard> => {
      const response = await api.api.setlists[':id'].votes.$get({ param: { id: setlistId } });
      await throwOnFailure(response, 'vote-board');
      const body = await response.json();
      if (!('status' in body)) throw new ApiError(response.status, 'vote-board shape', body);
      return body;
    },
  });
}

export interface ScoreVariables {
  readonly songId: string;
  readonly points: number;
}

// @FollowsBlueprint query-optimistic-mutation
export function useScoreSong(setlistId: string, memberId: string) {
  const queryClient = useQueryClient();
  const boardKey = votingKeys.board(setlistId);
  return useMutation({
    scope: VOTING_WRITE_SCOPE,
    mutationFn: async (variables: ScoreVariables) => {
      const response = await api.api.setlists[':id'].votes[':songId'].$put({
        param: { id: setlistId, songId: variables.songId },
        json: { points: variables.points },
      });
      await throwOnFailure(response, 'score');
      return await response.json();
    },
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: boardKey });
      const snapshot = queryClient.getQueryData<VoteBoard>(boardKey);
      if (snapshot !== undefined) {
        writeKeepingStaleness<VoteBoard>(
          queryClient,
          boardKey,
          applyScoreToBoard(snapshot, memberId, variables.songId, variables.points),
        );
      }
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      if (context?.snapshot !== undefined) {
        writeKeepingStaleness<VoteBoard>(queryClient, boardKey, context.snapshot);
      }
    },
    onSuccess: (confirmed) => {
      const current = queryClient.getQueryData<VoteBoard>(boardKey);
      if (current === undefined || !('budget' in confirmed)) return;
      writeKeepingStaleness<VoteBoard>(queryClient, boardKey, {
        ...current,
        budget: confirmed.budget,
      });
    },
  });
}

export function useClosingProposal(setlistId: string, isEnabled: boolean) {
  return useQuery({
    queryKey: votingKeys.proposal(setlistId),
    enabled: isEnabled,
    retry: false,
    queryFn: async () => {
      const response = await api.api.setlists[':id']['closing-proposal'].$get({
        param: { id: setlistId },
      });
      await throwOnFailure(response, 'closing-proposal');
      const body = await response.json();
      return 'tallies' in body ? body.tallies : [];
    },
  });
}

interface VoteStatusContext {
  readonly board: VoteBoard | undefined;
}

async function showVoteStatus(
  queryClient: QueryClient,
  setlistId: string,
  change: Partial<Pick<VoteBoard, 'status' | 'targetSongCount'>>,
): Promise<VoteStatusContext> {
  const boardKey = votingKeys.board(setlistId);
  await queryClient.cancelQueries({ queryKey: boardKey });
  const board = queryClient.getQueryData<VoteBoard>(boardKey);
  if (board !== undefined)
    writeKeepingStaleness<VoteBoard>(queryClient, boardKey, { ...board, ...change });
  return { board };
}

function restoreVoteStatus(
  queryClient: QueryClient,
  setlistId: string,
  context: VoteStatusContext | undefined,
): void {
  if (context?.board === undefined) return;
  writeKeepingStaleness<VoteBoard>(queryClient, votingKeys.board(setlistId), context.board);
}

// @FollowsBlueprint query-optimistic-mutation
export function useSetVoteStatus(setlistId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: {
      status: 'voting' | 'locked';
      targetSongCount: number | null;
    }) => {
      const response = await api.api.setlists[':id']['vote-status'].$put({
        param: { id: setlistId },
        json: variables,
      });
      await throwOnFailure(response, 'vote-status');
      return await response.json();
    },
    scope: VOTING_WRITE_SCOPE,
    onMutate: ({ status, targetSongCount }) =>
      showVoteStatus(queryClient, setlistId, {
        status,
        ...(targetSongCount === null ? {} : { targetSongCount }),
      }),
    onError: (_error, _variables, context) => restoreVoteStatus(queryClient, setlistId, context),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: votingKeys.board(setlistId) }),
        queryClient.invalidateQueries({ queryKey: setlistKeys.all }),
      ]);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useCloseVote(setlistId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { songIds: readonly string[] }) => {
      const response = await api.api.setlists[':id'].close.$post({
        param: { id: setlistId },
        json: { songIds: [...variables.songIds] },
      });
      await throwOnFailure(response, 'close');
      return await response.json();
    },
    scope: VOTING_WRITE_SCOPE,
    onMutate: () => showVoteStatus(queryClient, setlistId, { status: 'locked' }),
    onError: (_error, _variables, context) => restoreVoteStatus(queryClient, setlistId, context),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: votingKeys.all }),
        queryClient.invalidateQueries({ queryKey: setlistKeys.all }),
      ]);
    },
  });
}

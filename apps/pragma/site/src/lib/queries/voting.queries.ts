/** @Feature setlist-voting */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '../api.client';
import { setlistKeys } from './setlists.queries';
import { applyScoreToBoard, rankBoard, type VoteBoard } from './voting.utils';
import { writeKeepingStaleness, writeOptimistically } from './cache-write.queries';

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
      const { songId, points } = variables;
      const undoScore = writeOptimistically<VoteBoard>(queryClient, boardKey, (board) =>
        board === undefined ? board : applyScoreToBoard(board, memberId, songId, points),
      );
      const undo = () => {
        undoScore();
        writeKeepingStaleness<VoteBoard>(queryClient, boardKey, (board) =>
          board === undefined ? board : rankBoard(board, memberId, board.tallies),
        );
      };
      return { undo };
    },
    onError: (_error, _variables, context) => context?.undo(),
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
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: votingKeys.board(setlistId) }),
        queryClient.invalidateQueries({ queryKey: setlistKeys.all }),
      ]);
    },
  });
}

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
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: votingKeys.all }),
        queryClient.invalidateQueries({ queryKey: setlistKeys.all }),
      ]);
    },
  });
}

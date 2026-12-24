/** @Feature boards */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { writeBoard } from './board-cache.core';

const boardsRoute = api.api.boards.$get;
const creationRoute = api.api.boards.$post;

type BoardsAnswer = InferResponseType<typeof boardsRoute>;
type BoardBody = InferRequestType<typeof creationRoute>['json'];
export type Board = BoardsAnswer['boards'][number];
export type BoardMember = BoardsAnswer['members'][number];

const boardsKeys = {
  all: ['boards'] as const,
};

// @FollowsBlueprint query-module
export function useBoards() {
  return useQuery({
    queryKey: boardsKeys.all,
    queryFn: async () => {
      const response = await boardsRoute();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCreateBoard(onCreated: (boardId: string) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (body: BoardBody) => {
      const response = await creationRoute({ json: body });
      await refuseUnlessAccepted(response);
      return (await response.json()).board;
    },
    onSuccess: (board) => {
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) => writeBoard(known, board));
      onCreated(board.id);
    },
  });
}

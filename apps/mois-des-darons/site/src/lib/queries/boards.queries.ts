/** @Feature boards */

import type { BoardContent } from '@domain/board.types';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import {
  failUnsaved,
  findDraft,
  forgetUnsaved,
  type UnsavedDraft,
  writeBoard,
  writeDraft,
} from './board-cache.core';

const boardsRoute = api.api.boards.$get;
const creationRoute = api.api.boards.$post;
const savingRoute = api.api.boards[':id'].$put;

type BoardsAnswer = InferResponseType<typeof boardsRoute>;
type BoardBody = InferRequestType<typeof creationRoute>['json'];
export type Board = BoardsAnswer['boards'][number];
export type BoardMember = BoardsAnswer['members'][number];

const boardsKeys = {
  all: ['boards'] as const,
  unsaved: (boardId: string) => ['unsaved board', boardId] as const,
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

export function useUnsavedDraft(boardId: string): UnsavedDraft | null {
  const { data } = useQuery<UnsavedDraft | null>({
    queryKey: boardsKeys.unsaved(boardId),
    queryFn: skipToken,
    gcTime: Infinity,
  });
  return data ?? null;
}

// @FollowsBlueprint query-optimistic-mutation
export function useSaveDraft(boardId: string) {
  const queryClient = useQueryClient();
  const unsavedKey = boardsKeys.unsaved(boardId);
  return useMutation({
    scope: { id: `board ${boardId}` },
    networkMode: 'always',
    mutationFn: async (content: BoardContent) => {
      const response = await savingRoute({ param: { id: boardId }, json: content });
      await refuseUnlessAccepted(response);
      return (await response.json()).board;
    },
    onMutate: async (content) => {
      const attemptId = crypto.randomUUID();
      queryClient.setQueryData<UnsavedDraft>(unsavedKey, { attemptId, content, failure: null });
      await queryClient.cancelQueries({ queryKey: boardsKeys.all });
      const stored = findDraft(queryClient.getQueryData<BoardsAnswer>(boardsKeys.all), boardId);
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        writeDraft(known, boardId, content),
      );
      return { attemptId, stored };
    },
    onSuccess: (board, _content, { attemptId }) => {
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) => writeBoard(known, board));
      queryClient.setQueryData<UnsavedDraft | null>(unsavedKey, (unsaved) =>
        forgetUnsaved(unsaved, attemptId),
      );
    },
    onError: (failure, _content, context) => {
      if (context === undefined) return;
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        writeDraft(known, boardId, context.stored),
      );
      queryClient.setQueryData<UnsavedDraft | null>(unsavedKey, (unsaved) =>
        failUnsaved(unsaved, context.attemptId, failure),
      );
    },
  });
}

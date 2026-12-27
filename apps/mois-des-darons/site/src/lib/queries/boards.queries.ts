/** @Feature boards */

import type { BoardContent } from '@domain/board.types';
import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted, refuseUnlessDeleted } from '../api.client';
import { closeMissing } from '../navigation.store';
import {
  type DraftRequest,
  findDraft,
  removeBoard,
  settleAttempt,
  startAttempt,
  type UnsavedDraft,
  writeBoard,
  writeDraft,
} from './board-cache.core';

const boardsRoute = api.api.boards.$get;
const creationRoute = api.api.boards.$post;
const savingRoute = api.api.boards[':id'].$put;
const deletionRoute = api.api.boards[':id'].$delete;
const proposalRoute = api.api.boards[':id'].versions.$post;
const decisionRoute = api.api['board-versions'][':id'].decision.$post;

type BoardsAnswer = InferResponseType<typeof boardsRoute>;
type BoardBody = InferRequestType<typeof creationRoute>['json'];
export type Board = BoardsAnswer['boards'][number];
export type BoardMember = BoardsAnswer['members'][number];

const ROUTE_BY_REQUEST = { save: savingRoute, propose: proposalRoute } as const;

const boardsKeys = {
  all: ['boards'] as const,
  unsaved: (boardId: string) => ['unsaved board', boardId] as const,
};

// @FollowsBlueprint query-module
export function useBoards() {
  return useQuery({
    queryKey: boardsKeys.all,
    queryFn: async ({ signal }) => {
      const response = await boardsRoute();
      await refuseUnlessAccepted(response);
      const answer = await response.json();
      signal.throwIfAborted();
      closeMissing(
        'boards',
        answer.boards.map(({ id }) => id),
      );
      return answer;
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
    onSuccess: async (board) => {
      await queryClient.cancelQueries({ queryKey: boardsKeys.all });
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

function nameWriteQueue(boardId: string) {
  return { id: `board ${boardId}` };
}

// @FollowsBlueprint query-optimistic-mutation
function useSendDraft(boardId: string, request: DraftRequest) {
  const queryClient = useQueryClient();
  const unsavedKey = boardsKeys.unsaved(boardId);
  return useMutation({
    scope: nameWriteQueue(boardId),
    networkMode: 'always',
    mutationFn: async (content: BoardContent) => {
      const route = ROUTE_BY_REQUEST[request];
      const response = await route({ param: { id: boardId }, json: content });
      await refuseUnlessAccepted(response);
      return (await response.json()).board;
    },
    onMutate: async (content) => {
      const attemptId = crypto.randomUUID();
      const shown = findDraft(queryClient.getQueryData<BoardsAnswer>(boardsKeys.all), boardId);
      queryClient.setQueryData<UnsavedDraft | null>(unsavedKey, (previous) =>
        startAttempt(previous, { attemptId, content, request }, shown),
      );
      await queryClient.cancelQueries({ queryKey: boardsKeys.all });
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        writeDraft(known, boardId, content),
      );
      return { attemptId };
    },
    onSuccess: (board, _content, { attemptId }) => {
      const unsaved = queryClient.getQueryData<UnsavedDraft | null>(unsavedKey);
      const later = settleAttempt(unsaved, attemptId, board.draft);
      queryClient.setQueryData<UnsavedDraft | null>(unsavedKey, later);
      const draft = later?.content ?? board.draft;
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        writeBoard(known, { ...board, draft }),
      );
    },
    onError: (failure, _content, context) => {
      const unsaved = queryClient.getQueryData<UnsavedDraft | null>(unsavedKey);
      if (!unsaved || unsaved.attemptId !== context?.attemptId) return;
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        writeDraft(known, boardId, unsaved.stored),
      );
      const failed: UnsavedDraft = { ...unsaved, failure };
      queryClient.setQueryData<UnsavedDraft | null>(unsavedKey, failed);
    },
  });
}

export function useSaveDraft(boardId: string) {
  return useSendDraft(boardId, 'save');
}

export function useProposeBoard(boardId: string) {
  return useSendDraft(boardId, 'propose');
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeleteBoard(boardId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: nameWriteQueue(boardId),
    networkMode: 'always',
    mutationFn: async () => {
      const response = await deletionRoute({ param: { id: boardId } });
      await refuseUnlessDeleted(response, 'board-not-found');
    },
    onSuccess: async () => {
      await queryClient.cancelQueries({ queryKey: boardsKeys.all });
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        removeBoard(known, boardId),
      );
      queryClient.setQueryData<UnsavedDraft | null>(boardsKeys.unsaved(boardId), null);
    },
    onError: async () => {
      await queryClient.invalidateQueries({ queryKey: boardsKeys.all });
    },
  });
}

interface DecisionRequest {
  readonly versionId: string;
  readonly isAccepted: boolean;
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDecideVersion(boardId: string, onFailure: (failure: unknown) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: 'always',
    mutationFn: async ({ versionId, isAccepted }: DecisionRequest) => {
      const response = await decisionRoute({ param: { id: versionId }, json: { isAccepted } });
      await refuseUnlessAccepted(response);
      return (await response.json()).board;
    },
    onSuccess: async (board) => {
      await queryClient.cancelQueries({ queryKey: boardsKeys.all });
      queryClient.setQueryData<BoardsAnswer>(boardsKeys.all, (known) =>
        board === null ? removeBoard(known, boardId) : writeBoard(known, board),
      );
    },
    onError: async (failure) => {
      onFailure(failure);
      await queryClient.invalidateQueries({ queryKey: boardsKeys.all });
    },
  });
}

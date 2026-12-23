/** @Feature takes */

import {
  type QueryClient,
  type QueryKey,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api, isResponseSuccessful } from '../api.client';
import type { QueuedTake, SignedTakeUpload, TakeCreateBody } from '../take-queue.core';
import type { TakeTransportResult } from '../take-queue.store';
import {
  appendCommentOnce,
  insertTakeNewestFirst,
  removeCommentById,
  removeTakeById,
  shiftCommentCount,
} from './takes.utils';
import { pickChosenId, readChosenId } from './chosen-identifier.store';
import { settleTemporaryEntity } from './optimistic.utils';
import { meKeys, type SignedInMember } from './me.queries';
import { useSignedChartUrl } from './uploads.queries';
import { writeEachKeepingStaleness, writeKeepingStaleness } from './cache-write.queries';

const TAKES_WRITE_SCOPE = { id: 'takes-writes' } as const;

export const takeKeys = {
  all: ['takes'] as const,
  ofSong: (songId: string) => [...takeKeys.all, 'ofSong', songId] as const,
  ofSessions: () => [...takeKeys.all, 'ofSession'] as const,
  ofSession: (sessionId: string) => [...takeKeys.ofSessions(), sessionId] as const,
  commentsOf: (takeId: string) => [...takeKeys.all, 'comments', takeId] as const,
};

type TakesOfSongResponse = InferResponseType<typeof api.api.takes.$get, 200>;
export type ListedTake = TakesOfSongResponse['takes'][number];
type TakeCommentsResponse = InferResponseType<
  (typeof api.api.takes)[':id']['comments']['$get'],
  200
>;
type TakeCommentCreateBody = Parameters<
  (typeof api.api.takes)[':id']['comments']['$post']
>[0]['json'];

// @FollowsBlueprint query-module
export function useTakesOfSong(songId: string, isEnabled = true) {
  return useQuery({
    queryKey: takeKeys.ofSong(songId),
    queryFn: async () => {
      const response = await api.api.takes.$get({ query: { songId } });
      if (!response.ok) throw new ApiError(response.status, `takes ${response.status}`, null);
      return response.json();
    },
    enabled: isEnabled,
  });
}

export function useTakesOfSession(sessionId: string, isEnabled = true) {
  return useQuery({
    queryKey: takeKeys.ofSession(sessionId),
    queryFn: async () => {
      const response = await api.api.takes.$get({ query: { sessionId } });
      if (!response.ok) throw new ApiError(response.status, `takes ${response.status}`, null);
      return response.json();
    },
    enabled: isEnabled,
  });
}

export function useTakePlaybackUrl(objectKey: string | null) {
  return useSignedChartUrl(objectKey);
}

export function useTakeComments(takeId: string | null) {
  return useQuery({
    queryKey: takeKeys.commentsOf(takeId ?? ''),
    queryFn: async () => {
      const response = await api.api.takes[':id'].comments.$get({ param: { id: takeId ?? '' } });
      if (!response.ok) throw new ApiError(response.status, `comments ${response.status}`, null);
      return response.json();
    },
    enabled: takeId !== null,
  });
}

const NETWORK_FAILURE: TakeTransportResult<never> = { kind: 'failed', status: null };

export async function signTakeUpload(
  take: QueuedTake,
): Promise<TakeTransportResult<SignedTakeUpload>> {
  try {
    const response = await api.api.takes.sign.$post({
      json: {
        takeId: take.id,
        songId: take.songId,
        contentType: take.contentType,
        contentLength: take.byteLength,
      },
    });
    if (!response.ok) return { kind: 'failed', status: response.status };
    const body = await response.json();
    if (!('uploadUrl' in body)) return { kind: 'failed', status: response.status };
    return {
      kind: 'ok',
      value: { uploadUrl: body.uploadUrl, objectKey: body.objectKey, expiresAt: body.expiresAt },
    };
  } catch {
    return NETWORK_FAILURE;
  }
}

export async function createTakeRecord(
  body: TakeCreateBody,
): Promise<TakeTransportResult<ListedTake>> {
  try {
    const response = await api.api.takes.$post({ json: body });
    if (!isResponseSuccessful(response)) return { kind: 'failed', status: response.status };
    const created = await response.json();
    return { kind: 'ok', value: created.take };
  } catch {
    return NETWORK_FAILURE;
  }
}

// @FollowsBlueprint query-settled-from-the-write-response
export function writeCreatedTake(queryClient: QueryClient, take: ListedTake): void {
  writeKeepingStaleness<TakesOfSongResponse>(queryClient, takeKeys.ofSong(take.songId), (cache) => {
    if (cache === undefined) return cache;
    return { takes: insertTakeNewestFirst(cache.takes, take) };
  });
  if (take.sessionId === null) return;
  writeKeepingStaleness<TakesOfSongResponse>(
    queryClient,
    takeKeys.ofSession(take.sessionId),
    (cache) => {
      if (cache === undefined) return cache;
      return { takes: insertTakeNewestFirst(cache.takes, take) };
    },
  );
}

function removeTakeFromSessionLists(queryClient: QueryClient, takeId: string): void {
  writeEachKeepingStaleness<TakesOfSongResponse>(queryClient, takeKeys.ofSessions(), (cache) => {
    if (cache === undefined) return cache;
    return { takes: removeTakeById(cache.takes, takeId) };
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteTake() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: TAKES_WRITE_SCOPE,
    mutationKey: takeKeys.all,
    mutationFn: async (variables: { readonly takeId: string; readonly songId: string }) => {
      const response = await api.api.takes[':id'].$delete({ param: { id: variables.takeId } });
      if (!response.ok) throw new ApiError(response.status, `delete ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const listKey = takeKeys.ofSong(variables.songId);
      await queryClient.cancelQueries({ queryKey: listKey });
      const previous = queryClient.getQueryData<TakesOfSongResponse>(listKey);
      writeKeepingStaleness<TakesOfSongResponse>(queryClient, listKey, (cache) => {
        if (cache === undefined) return cache;
        return { takes: removeTakeById(cache.takes, variables.takeId) };
      });
      return { previous };
    },
    onSuccess: (_data, variables) => {
      removeTakeFromSessionLists(queryClient, variables.takeId);
    },
    onError: (_error, variables, context) => {
      if (context?.previous === undefined) return;
      writeKeepingStaleness(queryClient, takeKeys.ofSong(variables.songId), context.previous);
    },
  });
}

function shiftCommentCountInCache(
  queryClient: QueryClient,
  songId: string,
  takeId: string,
  delta: number,
): void {
  writeKeepingStaleness<TakesOfSongResponse>(queryClient, takeKeys.ofSong(songId), (cache) => {
    if (cache === undefined) return cache;
    return { takes: shiftCommentCount(cache.takes, takeId, delta) };
  });
  writeEachKeepingStaleness<TakesOfSongResponse>(queryClient, takeKeys.ofSessions(), (cache) => {
    if (cache === undefined) return cache;
    return { takes: shiftCommentCount(cache.takes, takeId, delta) };
  });
}

interface TakeCommentTarget {
  readonly takeId: string;
  readonly songId: string;
}

function showComment(
  queryClient: QueryClient,
  commentsKey: QueryKey,
  comment: TakeCommentsResponse['comments'][number],
): void {
  writeKeepingStaleness<TakeCommentsResponse>(queryClient, commentsKey, (cache) =>
    cache === undefined ? cache : { comments: appendCommentOnce(cache.comments, comment) },
  );
}

// @FollowsBlueprint query-optimistic-insert
export function useCreateTakeComment() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: TAKES_WRITE_SCOPE,
    mutationKey: takeKeys.all,
    mutationFn: async (variables: TakeCommentTarget & TakeCommentCreateBody) => {
      const { takeId, songId: _songId, ...json } = variables;
      const response = await api.api.takes[':id'].comments.$post({
        param: { id: takeId },
        json: { ...json, ...pickChosenId(variables) },
      });
      if (!isResponseSuccessful(response))
        throw new ApiError(response.status, `comment ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const commentsKey = takeKeys.commentsOf(variables.takeId);
      await queryClient.cancelQueries({ queryKey: commentsKey });
      const author = queryClient.getQueryData<SignedInMember | null>(meKeys.profile());
      const comment: TakeCommentsResponse['comments'][number] = {
        id: readChosenId(variables),
        takeId: variables.takeId,
        memberId: author?.memberId ?? '',
        authorName: author?.firstName ?? null,
        body: variables.body,
        atSeconds: variables.atSeconds ?? null,
        createdAt: new Date().toISOString(),
      };
      showComment(queryClient, commentsKey, comment);
      shiftCommentCountInCache(queryClient, variables.songId, variables.takeId, 1);
    },
    onSuccess: (data, variables) => {
      writeKeepingStaleness<TakeCommentsResponse>(
        queryClient,
        takeKeys.commentsOf(variables.takeId),
        (cache) =>
          cache === undefined
            ? cache
            : {
                comments: settleTemporaryEntity(
                  cache.comments,
                  readChosenId(variables),
                  data.comment,
                ),
              },
      );
    },
    onError: (_error, variables) => {
      writeKeepingStaleness<TakeCommentsResponse>(
        queryClient,
        takeKeys.commentsOf(variables.takeId),
        (cache) =>
          cache === undefined
            ? cache
            : { comments: removeCommentById(cache.comments, readChosenId(variables)) },
      );
      shiftCommentCountInCache(queryClient, variables.songId, variables.takeId, -1);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteTakeComment() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: TAKES_WRITE_SCOPE,
    mutationKey: takeKeys.all,
    mutationFn: async (variables: TakeCommentTarget & { readonly commentId: string }) => {
      const response = await api.api.takes[':id'].comments[':commentId'].$delete({
        param: { id: variables.takeId, commentId: variables.commentId },
      });
      if (!response.ok) throw new ApiError(response.status, `uncomment ${response.status}`, null);
      return response.json();
    },
    onMutate: async (variables) => {
      const commentsKey = takeKeys.commentsOf(variables.takeId);
      await queryClient.cancelQueries({ queryKey: commentsKey });
      const previous = queryClient.getQueryData<TakeCommentsResponse>(commentsKey);
      writeKeepingStaleness<TakeCommentsResponse>(queryClient, commentsKey, (cache) => {
        if (cache === undefined) return cache;
        return { comments: removeCommentById(cache.comments, variables.commentId) };
      });
      shiftCommentCountInCache(queryClient, variables.songId, variables.takeId, -1);
      return { previous };
    },
    onError: (_error, variables, context) => {
      if (context?.previous === undefined) return;
      writeKeepingStaleness(queryClient, takeKeys.commentsOf(variables.takeId), context.previous);
      shiftCommentCountInCache(queryClient, variables.songId, variables.takeId, 1);
    },
  });
}

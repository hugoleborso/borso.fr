/** @Feature takes */

import { eq, useLiveQuery } from '@tanstack/react-db';
import { useMemo } from 'react';
import { api, isResponseSuccessful } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import type { BandRow } from '../band/band-lists.setup';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, keepAnsweredRows, readBand } from '../band/band.setup';
import type { QueuedTake, SignedTakeUpload, TakeCreateBody } from '../take-queue.core';
import type { TakeTransportResult } from '../take-queue.store';
import type { Identified } from './repeated-creation.core';
import { compareTakesNewestFirst, countCommentsByTake } from './takes.utils';
import { useSignedChartUrl } from './uploads.queries';

export type ListedTake = BandRow<'takes'>;
type TakeCommentCreateBody = Parameters<
  (typeof api.api.takes)[':id']['comments']['$post']
>[0]['json'];

function useCommentCounts(): ReadonlyMap<string, number> | undefined {
  const { collections } = readBand();
  const { data: comments } = useLiveQuery((query) =>
    query.from({ comment: collections.takeComments }),
  );
  const counts = useMemo(() => countCommentsByTake(comments), [comments]);
  return useBandRead(['takeComments'], counts).data;
}

function useTakesNewestFirst(rows: readonly ListedTake[], ownerId: string) {
  const commentCounts = useCommentCounts();
  return useBandRead(
    ['takes'],
    useMemo(() => {
      const takes = [...rows].sort(compareTakesNewestFirst);
      if (commentCounts === undefined) return { takes };
      return {
        takes: takes.map((take) => ({ ...take, commentCount: commentCounts.get(take.id) ?? 0 })),
      };
    }, [rows, commentCounts]),
    ownerId,
  );
}

// @FollowsBlueprint query-band-read
export function useTakesOfSong(songId: string) {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query.from({ take: collections.takes }).where(({ take }) => eq(take.songId, songId)),
  );
  return useTakesNewestFirst(rows, songId);
}

// @FollowsBlueprint query-band-read
export function useTakesOfSession(sessionId: string) {
  const { collections } = readBand();
  const { data: rows } = useLiveQuery((query) =>
    query.from({ take: collections.takes }).where(({ take }) => eq(take.sessionId, sessionId)),
  );
  return useTakesNewestFirst(rows, sessionId);
}

export function useTakePlaybackUrl(objectKey: string | null) {
  return useSignedChartUrl(objectKey);
}

// @FollowsBlueprint query-band-read
export function useTakeComments(takeId: string) {
  const { collections } = readBand();
  const { data: comments } = useLiveQuery((query) =>
    query
      .from({ comment: collections.takeComments })
      .where(({ comment }) => eq(comment.takeId, takeId))
      .orderBy(({ comment }) => comment.createdAt)
      .orderBy(({ comment }) => comment.id),
  );
  return useBandRead(
    ['takeComments'],
    useMemo(() => ({ comments }), [comments]),
    takeId,
  );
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
export function writeCreatedTake(take: ListedTake): void {
  void keepAnsweredRows('takes', [take]);
}

// @FollowsBlueprint query-band-change
export function useDeleteTake() {
  const { takes, takeComments } = readBand().collections;
  return useBandChange(({ takeId }: { readonly takeId: string }) =>
    changeBand('deleteTake', () => {
      const isListed = takes.has(takeId);
      if (!isListed) return;
      takes.delete(takeId);
      const comments = takeComments.toArray.filter((comment) => comment.takeId === takeId);
      for (const { id } of comments) takeComments.delete(id);
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useCreateTakeComment() {
  const { collections, memberId } = readBand();
  return useBandChange((comment: Identified<TakeCommentCreateBody> & { readonly takeId: string }) =>
    changeBand('createTakeComment', () => {
      collections.takeComments.insert({
        atSeconds: null,
        ...comment,
        memberId,
        authorName: collections.members.get(memberId)?.firstName ?? null,
        createdAt: new Date().toISOString(),
      });
    }),
  );
}

// @FollowsBlueprint query-band-change
export function useDeleteTakeComment() {
  const { takeComments } = readBand().collections;
  return useBandChange(({ commentId }: { readonly commentId: string }) =>
    changeBand('deleteTakeComment', () => {
      const isListed = takeComments.has(commentId);
      if (isListed) takeComments.delete(commentId);
    }),
  );
}

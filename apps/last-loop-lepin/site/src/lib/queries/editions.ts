import { selectCurrentEdition } from '@domain/edition-selection.core';
import {
  type QueryClient,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, readApiError } from '../api';
import { isOutdatedViewError } from '../api-error.utils';
import { replaceEntityBySlug, rewriteEntityWithSlug } from './optimistic.utils';

const EDITIONS_WRITE_SCOPE = { id: 'editions-writes' } as const;

// @FollowsBlueprint query-module
export const editionKeys = {
  all: ['editions'] as const,
  list: () => [...editionKeys.all, 'list'] as const,
  current: () => [...editionKeys.all, 'current'] as const,
  detail: (slug: string) => [...editionKeys.all, 'detail', slug] as const,
};

type CachedCurrentEdition = InferResponseType<typeof api.api.editions.current.$get>;

function writeTheCurrentEditionDerivedFrom(
  queryClient: QueryClient,
  list: CachedEditionList | undefined,
): void {
  if (list === undefined) return;
  queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), {
    edition: selectCurrentEdition(list.editions),
  });
}

export function rollBackTheEditionCaches(
  queryClient: QueryClient,
  previousList: CachedEditionList | undefined,
  previousCurrent: CachedCurrentEdition | undefined,
): void {
  if (previousList !== undefined) queryClient.setQueryData(editionKeys.list(), previousList);
  if (previousCurrent === undefined) {
    void queryClient.resetQueries({ queryKey: editionKeys.current(), exact: true });
    return;
  }
  queryClient.setQueryData(editionKeys.current(), previousCurrent);
}

interface EditionCachesSnapshot {
  readonly previousList: CachedEditionList | undefined;
  readonly previousCurrent: CachedCurrentEdition | undefined;
}

function settleARefusedEditionWrite(
  queryClient: QueryClient,
  error: unknown,
  snapshot: EditionCachesSnapshot | undefined,
): void {
  const isViewOutdated = isOutdatedViewError(error);
  if (isViewOutdated) {
    void queryClient.resetQueries({ queryKey: editionKeys.current(), exact: true });
    void queryClient.resetQueries({ queryKey: editionKeys.list(), exact: true });
    return;
  }
  rollBackTheEditionCaches(queryClient, snapshot?.previousList, snapshot?.previousCurrent);
}

function writeTheStatusIntoTheCurrentEdition(
  queryClient: QueryClient,
  variables: TransitionEditionStatusVariables,
): void {
  const cached = queryClient.getQueryData<CachedCurrentEdition>(editionKeys.current());
  if (cached === undefined) return;
  queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), {
    edition: rewriteEntityWithSlug(cached.edition, variables.slug, (edition) => ({
      ...edition,
      status: variables.status,
    })),
  });
}

function writeTheStatusIntoTheCaches(
  queryClient: QueryClient,
  variables: TransitionEditionStatusVariables,
): void {
  const cachedList = queryClient.getQueryData<CachedEditionList>(editionKeys.list());
  const nextList = cachedList && {
    editions: replaceEntityBySlug(cachedList.editions, variables.slug, (edition) => ({
      ...edition,
      status: variables.status,
    })),
  };
  if (nextList !== undefined) queryClient.setQueryData(editionKeys.list(), nextList);
  writeTheStatusIntoTheCurrentEdition(queryClient, variables);
  if (variables.status !== 'finished') return;
  const isEditionListed = nextList?.editions.some((edition) => edition.slug === variables.slug);
  if (isEditionListed) writeTheCurrentEditionDerivedFrom(queryClient, nextList);
}

function writeTheSavedEditionIntoTheCaches(
  queryClient: QueryClient,
  saved: CachedEditionList['editions'][number],
): void {
  queryClient.setQueryData<CachedEditionList>(
    editionKeys.list(),
    (cached) =>
      cached && { editions: replaceEntityBySlug(cached.editions, saved.slug, () => saved) },
  );
  queryClient.setQueryData<CachedCurrentEdition>(
    editionKeys.current(),
    (cached) =>
      cached && { edition: rewriteEntityWithSlug(cached.edition, saved.slug, () => saved) },
  );
}

async function snapshotTheEditionCaches(queryClient: QueryClient) {
  await queryClient.cancelQueries({ queryKey: editionKeys.all });
  return {
    previousList: queryClient.getQueryData<CachedEditionList>(editionKeys.list()),
    previousCurrent: queryClient.getQueryData<CachedCurrentEdition>(editionKeys.current()),
  };
}

export function useIsEditionBeingWritten(): boolean {
  return useIsMutating({ mutationKey: editionKeys.all }) > 0;
}

export type CreateEditionVariables = Parameters<typeof api.api.admin.editions.$post>[0]['json'];

export type ReplaceEditionVariables = { readonly slug: string } & Parameters<
  (typeof api.api.admin.editions)[':slug']['$put']
>[0]['json'];

export type TransitionEditionStatusVariables = { readonly slug: string } & Parameters<
  (typeof api.api.admin.editions)[':slug']['status']['$put']
>[0]['json'];

type CachedEditionList = InferResponseType<typeof api.api.editions.$get>;

export function useCurrentEdition() {
  return useQuery({
    queryKey: editionKeys.current(),
    queryFn: async () => {
      const response = await api.api.editions.current.$get();
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}

export function useEdition(slug: string) {
  return useQuery({
    queryKey: editionKeys.detail(slug),
    queryFn: async () => {
      const response = await api.api.editions[':slug'].$get({ param: { slug } });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    enabled: slug !== '',
  });
}

export function useEditionList() {
  return useQuery({
    queryKey: editionKeys.list(),
    queryFn: async () => {
      const response = await api.api.editions.$get();
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useCreateEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: CreateEditionVariables) => {
      const response = await api.api.admin.editions.$post({ json: variables });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useReplaceEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: ReplaceEditionVariables) => {
      const { slug, ...body } = variables;
      const response = await api.api.admin.editions[':slug'].$put({ param: { slug }, json: body });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: ({ edition }) => {
      writeTheSavedEditionIntoTheCaches(queryClient, edition);
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteEdition(onFailure: (error: unknown) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: EDITIONS_WRITE_SCOPE,
    mutationKey: editionKeys.all,
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.admin.editions[':slug'].$delete({
        param: { slug: variables.slug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onMutate: async (variables) => {
      const snapshot = await snapshotTheEditionCaches(queryClient);
      const nextList =
        snapshot.previousList === undefined
          ? undefined
          : {
              editions: snapshot.previousList.editions.filter(
                (edition) => edition.slug !== variables.slug,
              ),
            };
      if (nextList !== undefined) queryClient.setQueryData(editionKeys.list(), nextList);
      writeTheCurrentEditionDerivedFrom(queryClient, nextList);
      return snapshot;
    },
    onSuccess: ({ currentEdition }) => {
      if (queryClient.isMutating({ mutationKey: editionKeys.all }) > 1) return;
      queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), {
        edition: currentEdition,
      });
    },
    onError: (error, _variables, context) => {
      settleARefusedEditionWrite(queryClient, error, context);
      onFailure(error);
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useTransitionEditionStatus(onFailure: (error: unknown) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    scope: EDITIONS_WRITE_SCOPE,
    mutationKey: editionKeys.all,
    mutationFn: async (variables: TransitionEditionStatusVariables) => {
      const response = await api.api.admin.editions[':slug'].status.$put({
        param: { slug: variables.slug },
        json: { status: variables.status },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onMutate: async (variables) => {
      const snapshot = await snapshotTheEditionCaches(queryClient);
      if (snapshot.previousCurrent?.edition?.status === 'setup') return snapshot;
      writeTheStatusIntoTheCaches(queryClient, variables);
      return snapshot;
    },
    onSuccess: (_answer, variables) => {
      writeTheStatusIntoTheCaches(queryClient, variables);
    },
    onError: (error, _variables, context) => {
      settleARefusedEditionWrite(queryClient, error, context);
      onFailure(error);
    },
  });
}

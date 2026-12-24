import { selectCurrentEdition } from '@domain/edition-selection.core';
import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { ApiError, api } from '../api';
import {
  writeKeepingStaleness,
  writeOptimistically,
} from '@borso/shared/query-cache/optimistic-write';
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

function deriveTheCurrentEdition(
  queryClient: QueryClient,
  cached: CachedCurrentEdition | undefined,
): CachedCurrentEdition | undefined {
  const list = queryClient.getQueryData<CachedEditionList>(editionKeys.list());
  return list === undefined ? cached : { edition: selectCurrentEdition(list.editions) };
}

export async function writeTheEditionsOptimistically(
  queryClient: QueryClient,
  rewrite: (editions: CachedEditionList['editions']) => CachedEditionList['editions'],
): Promise<() => void> {
  await queryClient.cancelQueries({ queryKey: editionKeys.all });
  const currentKey = editionKeys.current();
  const undoList = writeOptimistically<CachedEditionList>(queryClient, editionKeys.list(), (old) =>
    old === undefined ? old : { editions: rewrite(old.editions) },
  );
  const undoCurrent = writeOptimistically<CachedCurrentEdition>(queryClient, currentKey, (cached) =>
    deriveTheCurrentEdition(queryClient, cached),
  );
  return () => {
    undoList();
    undoCurrent();
    writeKeepingStaleness<CachedCurrentEdition>(queryClient, currentKey, (cached) =>
      cached === undefined ? cached : deriveTheCurrentEdition(queryClient, cached),
    );
  };
}

function writeTheStatusIntoTheCurrentEdition(
  queryClient: QueryClient,
  variables: TransitionEditionStatusVariables,
): () => void {
  return writeOptimistically<CachedCurrentEdition>(queryClient, editionKeys.current(), (cached) =>
    cached === undefined
      ? cached
      : {
          edition: rewriteEntityWithSlug(cached.edition, variables.slug, (edition) => ({
            ...edition,
            status: variables.status,
          })),
        },
  );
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
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
  });
}

export function useEdition(slug: string) {
  return useQuery({
    queryKey: editionKeys.detail(slug),
    queryFn: async () => {
      const response = await api.api.editions[':slug'].$get({ param: { slug } });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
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
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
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
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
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
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDeleteEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: EDITIONS_WRITE_SCOPE,
    mutationKey: editionKeys.all,
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.admin.editions[':slug'].$delete({
        param: { slug: variables.slug },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onMutate: async (variables) => ({
      undo: await writeTheEditionsOptimistically(queryClient, (editions) =>
        editions.filter((edition) => edition.slug !== variables.slug),
      ),
    }),
    onError: (_error, _variables, context) => context?.undo(),
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useTransitionEditionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: EDITIONS_WRITE_SCOPE,
    mutationKey: editionKeys.all,
    mutationFn: async (variables: TransitionEditionStatusVariables) => {
      const response = await api.api.admin.editions[':slug'].status.$put({
        param: { slug: variables.slug },
        json: { status: variables.status },
      });
      if (!response.ok)
        throw new ApiError(response.status, await response.json().catch(() => null));
      return response.json();
    },
    onMutate: async (variables) => {
      const undoEditions = await writeTheEditionsOptimistically(queryClient, (editions) =>
        replaceEntityBySlug(editions, variables.slug, (edition) => ({
          ...edition,
          status: variables.status,
        })),
      );
      const undoStatus = writeTheStatusIntoTheCurrentEdition(queryClient, variables);
      return {
        undo: () => {
          undoStatus();
          undoEditions();
        },
      };
    },
    onError: (_error, _variables, context) => context?.undo(),
  });
}

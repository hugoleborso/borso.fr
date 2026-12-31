// eslint-disable-next-line no-restricted-imports -- one race at a time, and its buttons exclude each other
import { type QueryClient, useIsMutating, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { api, readApiError } from '../api';

// @FollowsBlueprint query-module
export const editionKeys = {
  all: ['editions'] as const,
  list: () => [...editionKeys.all, 'list'] as const,
  current: () => [...editionKeys.all, 'current'] as const,
  details: () => [...editionKeys.all, 'detail'] as const,
  detail: (slug: string) => [...editionKeys.details(), slug] as const,
};

type CurrentEditionAnswer = InferResponseType<typeof api.api.editions.current.$get>;

async function showTheCurrentEditionAnswered(
  queryClient: QueryClient,
  edition: CurrentEditionAnswer['edition'],
): Promise<void> {
  await queryClient.cancelQueries({ queryKey: editionKeys.all });
  queryClient.setQueryData<CurrentEditionAnswer>(editionKeys.current(), { edition });
  void queryClient.invalidateQueries({ queryKey: editionKeys.list() });
  void queryClient.invalidateQueries({ queryKey: editionKeys.details() });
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
    onSuccess: async ({ currentEdition }) => {
      await showTheCurrentEditionAnswered(queryClient, currentEdition);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useReplaceEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    content: ['displayName', 'startsAt', 'endsAt'],
    mutationFn: async (variables: ReplaceEditionVariables) => {
      const { slug, ...body } = variables;
      const response = await api.api.admin.editions[':slug'].$put({ param: { slug }, json: body });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async ({ currentEdition }) => {
      await showTheCurrentEditionAnswered(queryClient, currentEdition);
    },
    onError: () => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeleteEdition(onFailure: (error: unknown) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: editionKeys.all,
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.admin.editions[':slug'].$delete({
        param: { slug: variables.slug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async ({ currentEdition }) => {
      await showTheCurrentEditionAnswered(queryClient, currentEdition);
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
      onFailure(error);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useTransitionEditionStatus(onFailure: (error: unknown) => void) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: editionKeys.all,
    mutationFn: async (variables: TransitionEditionStatusVariables) => {
      const response = await api.api.admin.editions[':slug'].status.$put({
        param: { slug: variables.slug },
        json: { status: variables.status },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async ({ currentEdition }) => {
      await showTheCurrentEditionAnswered(queryClient, currentEdition);
    },
    onError: (error) => {
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
      onFailure(error);
    },
  });
}

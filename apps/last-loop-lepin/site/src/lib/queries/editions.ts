import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { api, readApiError } from '../api';
import { readAgainAfterRefusal } from '../change-conflict.utils';

// @FollowsBlueprint query-module
export const editionKeys = {
  all: ['editions'] as const,
  list: () => [...editionKeys.all, 'list'] as const,
  current: () => [...editionKeys.all, 'current'] as const,
  detail: (slug: string) => [...editionKeys.all, 'detail', slug] as const,
};

type CachedCurrentEdition = InferResponseType<typeof api.api.editions.current.$get>;

type CachedEditionList = InferResponseType<typeof api.api.editions.$get>;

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

async function fetchEdition(slug: string) {
  const response = await api.api.editions[':slug'].$get({ param: { slug } });
  if (!response.ok) throw await readApiError(response);
  return response.json();
}

export function useEdition(slug: string) {
  return useQuery({
    queryKey: editionKeys.detail(slug),
    queryFn: async () => fetchEdition(slug),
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
      if (response.ok) return { stored: (await response.json()).edition, refusal: null };
      return await readAgainAfterRefusal(
        await readApiError(response),
        async () => (await fetchEdition(slug)).edition,
      );
    },
    onSuccess: ({ stored }) => {
      queryClient.setQueryData<CachedEditionList>(editionKeys.list(), (cached) =>
        cached === undefined
          ? cached
          : {
              editions: cached.editions.map((edition) =>
                edition.slug === stored.slug ? stored : edition,
              ),
            },
      );
      queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), (cached) => {
        if (cached?.edition?.slug !== stored.slug) return cached;
        return { edition: stored };
      });
      queryClient.setQueryData(editionKeys.detail(stored.slug), { edition: stored });
      void queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeleteEdition() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.admin.editions[':slug'].$delete({
        param: { slug: variables.slug },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async ({ slug, edition: editionLeft }) => {
      queryClient.setQueryData<CachedEditionList>(editionKeys.list(), (cached) =>
        cached === undefined
          ? cached
          : { editions: cached.editions.filter((edition) => edition.slug !== slug) },
      );
      queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), (cached) => {
        if (cached?.edition?.slug !== slug) return cached;
        return { edition: editionLeft };
      });
      await queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useTransitionEditionStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (variables: TransitionEditionStatusVariables) => {
      const response = await api.api.admin.editions[':slug'].status.$put({
        param: { slug: variables.slug },
        json: { status: variables.status },
      });
      if (!response.ok) throw await readApiError(response);
      return response.json();
    },
    onSuccess: async ({ slug, status }) => {
      queryClient.setQueryData<CachedEditionList>(editionKeys.list(), (cached) =>
        cached === undefined
          ? cached
          : {
              editions: cached.editions.map((edition) => {
                if (edition.slug !== slug) return edition;
                return { ...edition, status };
              }),
            },
      );
      queryClient.setQueryData<CachedCurrentEdition>(editionKeys.current(), (cached) => {
        if (cached?.edition?.slug !== slug) return cached;
        return { edition: { ...cached.edition, status } };
      });
      await queryClient.invalidateQueries({ queryKey: editionKeys.all });
    },
  });
}

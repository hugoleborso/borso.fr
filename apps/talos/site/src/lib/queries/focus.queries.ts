import { writeKeepingStaleness } from '@borso/shared/query-cache/optimistic-write';
import type { FocusItem } from '@domain/focus.core';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api, readFailureBody } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import { FOCUS_SAVED_TOAST } from './mutation-toasts.core';
import { nameFocus } from './named-texts.core';

export const focusKeys = {
  all: ['focus'] as const,
  current: () => [...focusKeys.all, 'current'] as const,
  candidates: () => [...focusKeys.all, 'candidates'] as const,
};

async function fetchFocus() {
  const response = await api.api.focus.$get();
  if (!response.ok) {
    throw new ApiError(response.status, `focus ${response.status}`, null);
  }
  return await response.json();
}

// @FollowsBlueprint query-module
export function useFocus() {
  return useQuery({ queryKey: focusKeys.current(), select: nameFocus, queryFn: fetchFocus });
}

export function useStoredFocus() {
  return useQuery({ queryKey: focusKeys.current(), queryFn: fetchFocus });
}

// @FollowsBlueprint query-module
export function useFocusCandidates() {
  return useQuery({
    queryKey: focusKeys.candidates(),
    queryFn: async () => {
      const response = await api.api.focus.candidates.$get();
      if (!response.ok) {
        throw new ApiError(response.status, `focus candidates ${response.status}`, null);
      }
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useReplaceFocus() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    mutationFn: async (variables: { items: FocusItem[] }) => {
      const response = await api.api.focus.$put({ json: variables });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `focus ${response.status}`,
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onSuccess: (savedFocus) => {
      writeKeepingStaleness(queryClient, focusKeys.current(), savedFocus);
      toasts.confirm(FOCUS_SAVED_TOAST);
    },
    onError: (failure) => {
      toasts.fail(failure, 'focus.choice.error');
    },
  });
}

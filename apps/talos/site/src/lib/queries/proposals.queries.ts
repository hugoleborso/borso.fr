import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { InferResponseType } from 'hono/client';
import { PENDING_PROPOSAL_STATUS } from '@domain/proposal.core';
import { ApiError, api, readFailureBody } from '../api.client';
import { useMutationToasts } from '../toast.hook';
import { replaceBySlug, selectPendingCountKey, setStatusBySlug } from './cache-updates.core';
import {
  writeKeepingStaleness,
  writeOptimistically,
} from '@borso/shared/query-cache/optimistic-write';
import { DECISION_CANCELLED_TOAST, selectDecisionToast } from './mutation-toasts.core';
import { routineKeys } from './routine.queries';
import { shiftTodayCount, todayKeys } from './today.queries';
import { nameProposal, nameProposals } from './named-texts.core';

const PROPOSALS_WRITE_SCOPE = { id: 'proposals-writes' } as const;

export const proposalKeys = {
  all: ['proposals'] as const,
  list: () => [...proposalKeys.all, 'list'] as const,
};

type ProposalsResponse = InferResponseType<typeof api.api.proposals.$get, 200>;
type DecisionBody = Parameters<(typeof api.api.proposals)[':slug']['decision']['$post']>[0]['json'];

// @FollowsBlueprint query-module
export function useProposals() {
  return useQuery({
    queryKey: proposalKeys.list(),
    select: nameProposals,
    queryFn: async () => {
      const response = await api.api.proposals.$get({ query: {} });
      if (!response.ok) throw new ApiError(response.status, `proposals ${response.status}`, null);
      return await response.json();
    },
  });
}

async function overlayProposalStatus(
  queryClient: QueryClient,
  change: { slug: string; status: string; pendingCountDelta: number },
) {
  const listKey = proposalKeys.list();
  await queryClient.cancelQueries({ queryKey: listKey });
  const countKey = selectPendingCountKey(
    queryClient.getQueryData<ProposalsResponse>(listKey),
    change.slug,
  );
  const undoStatus = writeOptimistically<ProposalsResponse>(queryClient, listKey, (old) => {
    if (old === undefined) return old;
    return setStatusBySlug(old, change.slug, change.status);
  });
  const undoCount = await shiftTodayCount(queryClient, countKey, change.pendingCountDelta);
  return { undos: [undoStatus, undoCount] };
}

function storeSavedProposal(queryClient: QueryClient, saved: ProposalsResponse[number]): void {
  writeKeepingStaleness<ProposalsResponse>(queryClient, proposalKeys.list(), (old) => {
    if (old === undefined) return old;
    return replaceBySlug(old, saved);
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useDecideProposal() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  const cancelDecision = useCancelProposalDecision();
  return useMutation({
    scope: PROPOSALS_WRITE_SCOPE,
    mutationKey: todayKeys.all,
    mutationFn: async (variables: { slug: string } & DecisionBody) => {
      const { slug, ...body } = variables;
      const response = await api.api.proposals[':slug'].decision.$post({
        param: { slug },
        json: body,
      });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `decision ${response.status}`,
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onMutate: async (variables) =>
      await overlayProposalStatus(queryClient, {
        slug: variables.slug,
        status: variables.decision,
        pendingCountDelta: -1,
      }),
    onSuccess: (savedProposal, variables) => {
      toasts.confirm(selectDecisionToast(variables.decision, nameProposal(savedProposal).title), {
        labelKey: 'toast.undo',
        onAction: () => cancelDecision.mutate({ slug: variables.slug }),
      });
      storeSavedProposal(queryClient, savedProposal);
      void queryClient.invalidateQueries({ queryKey: routineKeys.runs() });
    },
    onError: (failure, _variables, context) => {
      toasts.fail(failure, 'proposals.error');
      for (const undo of context?.undos ?? []) undo();
    },
  });
}

// @FollowsBlueprint query-optimistic-mutation
export function useCancelProposalDecision() {
  const queryClient = useQueryClient();
  const toasts = useMutationToasts();
  return useMutation({
    scope: PROPOSALS_WRITE_SCOPE,
    mutationKey: todayKeys.all,
    mutationFn: async (variables: { slug: string }) => {
      const response = await api.api.proposals[':slug'].decision.$delete({
        param: { slug: variables.slug },
      });
      if (!response.ok) {
        throw new ApiError(
          response.status,
          `decision cancellation ${response.status}`,
          await readFailureBody(response),
        );
      }
      return await response.json();
    },
    onMutate: async (variables) =>
      await overlayProposalStatus(queryClient, {
        slug: variables.slug,
        status: PENDING_PROPOSAL_STATUS,
        pendingCountDelta: 1,
      }),
    onSuccess: (reopenedProposal) => {
      toasts.confirm(DECISION_CANCELLED_TOAST);
      storeSavedProposal(queryClient, reopenedProposal);
    },
    onError: (failure, _variables, context) => {
      toasts.fail(failure, 'proposals.cancel-error');
      for (const undo of context?.undos ?? []) undo();
    },
  });
}

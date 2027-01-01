/** @Feature successes */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { uploadPhoto } from './photos.queries';
import { standingsKeys } from './standings.queries';

const successesRoute = api.api.successes.$get;
const declareRoute = api.api.successes.$post;
const refusalRoute = api.api.successes[':id'].refusal.$post;

type Feed = InferResponseType<typeof successesRoute>;
export type Success = Feed['successes'][number];

export interface Declaration {
  readonly taskId: string;
  readonly photo: File | null;
  readonly isProofAdminsOnly: boolean;
}

interface Refusal {
  readonly successId: string;
  readonly reason: string;
}

export const successesKeys = {
  all: ['successes'] as const,
};

// @FollowsBlueprint query-module
export function useSuccesses() {
  return useQuery({
    queryKey: successesKeys.all,
    queryFn: async () => {
      const response = await successesRoute();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}

function useWriteFeed() {
  const queryClient = useQueryClient();
  return async (rewrite: (successes: Feed['successes']) => Feed['successes']) => {
    queryClient.setQueryData<Feed>(successesKeys.all, (known) =>
      known === undefined ? undefined : { successes: rewrite(known.successes) },
    );
    await queryClient.invalidateQueries({ queryKey: standingsKeys.all });
  };
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDeclareSuccess() {
  const writeFeed = useWriteFeed();
  return useMutation({
    mutationFn: async ({ taskId, photo, isProofAdminsOnly }: Declaration) => {
      const proof =
        photo === null
          ? {}
          : { proofKey: (await uploadPhoto({ file: photo, purpose: 'proof' })).objectKey };
      const response = await declareRoute({ json: { taskId, isProofAdminsOnly, ...proof } });
      await refuseUnlessAccepted(response);
      return (await response.json()).success;
    },
    onSuccess: async (declared) => {
      await writeFeed((successes) => [declared, ...successes]);
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useRefuseSuccess() {
  const writeFeed = useWriteFeed();
  return useMutation({
    content: ['reason'],
    mutationFn: async ({ successId, reason }: Refusal) => {
      const response = await refusalRoute({ param: { id: successId }, json: { reason } });
      await refuseUnlessAccepted(response);
      return (await response.json()).success;
    },
    onSuccess: async (refused) => {
      await writeFeed((successes) =>
        successes.map((success) => (success.id === refused.id ? refused : success)),
      );
    },
  });
}

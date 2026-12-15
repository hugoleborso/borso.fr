import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { pickThrottledRetryDelay, shouldRetryThrottledClick } from '../throttled-click.utils';
import {
  forgetUnclaimedRequest,
  isClaimRefusedForGood,
  type ClaimOutcome,
  readUnclaimedRequests,
  replaceUnclaimedRequests,
  selectClaimAnswer,
  type UnclaimedRequestDto,
} from '../unclaimed-request.utils';
import { ApiError, api } from '../api';
import { registrationKeys } from './registration.queries';
import { LIVE_STATUS_POLL_INTERVAL_MS } from './standings';

// @FollowsBlueprint query-module
async function lookUpLiveClicks(editionSlug: string): Promise<readonly UnclaimedRequestDto[]> {
  const stored = readUnclaimedRequests(deviceStorage, editionSlug, Date.now());
  if (stored.length === 0) return [];
  const response = await api.api['shotgun-requests'].lookup.$post({
    json: {
      editionSlug,
      clicks: stored.map(({ requestId, claimToken }) => ({ requestId, claimToken })),
    },
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  const { unclaimedRequests } = await response.json();
  replaceUnclaimedRequests(deviceStorage, editionSlug, unclaimedRequests, Date.now());
  return unclaimedRequests;
}

function hasLiveClicks(unclaimedRequests: readonly UnclaimedRequestDto[] | undefined): boolean {
  return (unclaimedRequests?.length ?? 0) > 0;
}

export function useUnclaimedRequests(editionSlug: string) {
  return useQuery({
    queryKey: registrationKeys.unclaimed(editionSlug),
    queryFn: async () => lookUpLiveClicks(editionSlug),
    enabled: editionSlug !== '',
    refetchInterval: (query) =>
      hasLiveClicks(query.state.data) ? LIVE_STATUS_POLL_INTERVAL_MS : false,
  });
}

async function claimOneClick(unclaimedRequest: UnclaimedRequestDto) {
  const response = await api.api['shotgun-requests'][':id'].claim.$post({
    param: { id: unclaimedRequest.requestId },
    json: { claimToken: unclaimedRequest.claimToken },
  });
  if (!response.ok) throw new ApiError(response.status, await response.json().catch(() => null));
  forgetUnclaimedRequest(deviceStorage, unclaimedRequest.requestId, Date.now());
  return response.json();
}

async function claimOneClickOutcome(
  unclaimedRequest: UnclaimedRequestDto,
): Promise<ClaimOutcome<Awaited<ReturnType<typeof claimOneClick>>>> {
  try {
    return { answer: await claimOneClick(unclaimedRequest), refusal: null };
  } catch (error) {
    if (!isClaimRefusedForGood(error)) throw error;
    forgetUnclaimedRequest(deviceStorage, unclaimedRequest.requestId, Date.now());
    return { answer: null, refusal: error };
  }
}

export interface ClaimVariables {
  readonly editionSlug: string;
  readonly unclaimedRequests: readonly UnclaimedRequestDto[];
}

// @FollowsBlueprint query-pessimistic-mutation
export function useClaimShotgunRequests() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ unclaimedRequests }: ClaimVariables) => {
      const outcomes = [];
      for (const unclaimedRequest of unclaimedRequests) {
        outcomes.push(await claimOneClickOutcome(unclaimedRequest));
      }
      return selectClaimAnswer(outcomes);
    },
    retry: shouldRetryThrottledClick,
    retryDelay: () => pickThrottledRetryDelay(Math.random),
    onSuccess: async (answer, { editionSlug }) => {
      const mine = registrationKeys.mine(editionSlug);
      await queryClient.cancelQueries({ queryKey: mine });
      queryClient.setQueryData(mine, answer);
      queryClient.setQueryData(registrationKeys.unclaimed(editionSlug), []);
    },
    onError: (error, { editionSlug }) => {
      const isRefusedForGood = isClaimRefusedForGood(error);
      if (isRefusedForGood) {
        void queryClient.invalidateQueries({ queryKey: registrationKeys.unclaimed(editionSlug) });
      }
    },
  });
}

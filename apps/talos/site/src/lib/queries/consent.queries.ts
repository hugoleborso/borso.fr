import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api, readFailureBody } from '../api.client';
import { startPasskeyLogin } from '../passkey.adapter';

type AuthorizationQuery = Readonly<Record<string, string>>;

export const consentKeys = {
  all: ['consent'] as const,
  options: (authorization: AuthorizationQuery) =>
    [...consentKeys.all, 'options', authorization] as const,
};

// @FollowsBlueprint query-module
export function useConsentOptions(authorization: AuthorizationQuery, isEnabled: boolean) {
  return useQuery({
    enabled: isEnabled,
    queryKey: consentKeys.options(authorization),
    queryFn: async () => {
      const response = await api.oauth.authorize.options.$post({ json: { authorization } });
      if (!response.ok) {
        throw new ApiError(response.status, 'consent-options', await readFailureBody(response));
      }
      return await response.json();
    },
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: 0,
    retry: false,
  });
}

interface ConsentApproval {
  readonly authorization: AuthorizationQuery;
  readonly options: unknown;
}

async function approveWithPasskey(approval: ConsentApproval) {
  const assertion = await startPasskeyLogin(approval.options);
  const response = await api.oauth.authorize.approval.$post({
    json: { authorization: approval.authorization, response: assertion },
  });
  if (!response.ok) {
    throw new ApiError(response.status, 'consent-approval', await readFailureBody(response));
  }
  return await response.json();
}

// @FollowsBlueprint query-pessimistic-mutation
export function useApproveConsent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: approveWithPasskey,
    onError: async (_failure, approval) => {
      await queryClient.refetchQueries({ queryKey: consentKeys.options(approval.authorization) });
    },
  });
}

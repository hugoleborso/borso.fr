/** @Feature assistants */

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferRequestType, InferResponseType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { ApiError } from '@borso/shared/http/api-failure';
import {
  readConsentRequest,
  refuseExpiredRequest,
  selectSignedQuery,
  shouldAskAgain,
} from '../consent-request.core';
import { leavePageFor } from '../page-location.adapter';

const grantsRoute = api.api['assistant-grants'].$get;
const disconnectRoute = api.api['assistant-grants'][':id'].$delete;
const consentRoute = api.api.oauth.consent;

type GrantsAnswer = InferResponseType<typeof grantsRoute>;
export type ConsentDecision = InferRequestType<typeof consentRoute.$post>['json']['decision'];

export const assistantGrantsKeys = {
  all: ['assistant-grants'] as const,
  consent: (query: string) => ['assistant-consent', query] as const,
};

// @FollowsBlueprint query-module
export function useAssistantGrants() {
  return useQuery({
    queryKey: assistantGrantsKeys.all,
    queryFn: async () => {
      const response = await grantsRoute();
      await refuseUnlessAccepted(response);
      return await response.json();
    },
  });
}

// @FollowsBlueprint query-pessimistic-mutation
export function useDisconnectAssistant() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (grantId: string) => {
      await refuseUnlessAccepted(await disconnectRoute({ param: { id: grantId } }));
      return grantId;
    },
    onSuccess: async (grantId) => {
      await queryClient.cancelQueries({ queryKey: assistantGrantsKeys.all });
      queryClient.setQueryData<GrantsAnswer>(assistantGrantsKeys.all, (known) =>
        known === undefined
          ? undefined
          : { grants: known.grants.filter((grant) => grant.id !== grantId) },
      );
    },
    onError: async (failure) => {
      if (!(failure instanceof ApiError)) return;
      await queryClient.invalidateQueries({ queryKey: assistantGrantsKeys.all });
    },
  });
}

// @FollowsBlueprint query-module
export function useConsentRequest(query: string) {
  return useQuery({
    queryKey: assistantGrantsKeys.consent(query),
    queryFn: async () => {
      const request = readConsentRequest(query);
      refuseExpiredRequest(request, new Date());
      const response = await consentRoute.$get({ query: { client_id: request.clientId } });
      await refuseUnlessAccepted(response);
      return await response.json();
    },
    staleTime: Infinity,
    retry: shouldAskAgain,
  });
}

// @FollowsBlueprint query-uncached-mutation
export function useAnswerConsent(query: string) {
  return useMutation({
    mutationFn: async (decision: ConsentDecision) => {
      const response = await consentRoute.$post({
        json: { decision, oauthQuery: selectSignedQuery(query) },
      });
      await refuseUnlessAccepted(response);
      return (await response.json()).redirectTo;
    },
    onSuccess: (redirectTo) => {
      leavePageFor(redirectTo);
    },
  });
}

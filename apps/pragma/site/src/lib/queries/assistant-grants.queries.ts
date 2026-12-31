/** @Feature auth */

import { useLiveQuery } from '@tanstack/react-db';
import { useQuery } from '@tanstack/react-query';
import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferRequestType } from 'hono/client';
import { ApiError, api } from '../api.client';
import { useBandChange } from '../band/band-change.hook';
import { useBandRead } from '../band/band-read.hook';
import { changeBand, readBand } from '../band/band.setup';
import { leavePageFor } from '../page-location.adapter';

export const assistantGrantKeys = {
  all: ['assistant-grants'] as const,
  consent: (authorizationSearch: string) =>
    [...assistantGrantKeys.all, 'consent', authorizationSearch] as const,
};

export type AuthorizationQuery = InferRequestType<typeof api.api.oauth.consent.$get>['query'];

export type ConsentDecision = InferRequestType<
  typeof api.api.oauth.consent.$post
>['json']['decision'];

async function throwOnFailure(response: Response, label: string): Promise<void> {
  if (response.ok) return;
  const failureBody: unknown = await response.json().catch(() => null);
  throw new ApiError(response.status, `${label} ${String(response.status)}`, failureBody);
}

// @FollowsBlueprint query-band-read
export function useAssistantGrants() {
  const { collections } = readBand();
  const { data: grants } = useLiveQuery((query) =>
    query
      .from({ grant: collections.assistantGrants })
      .orderBy(({ grant }) => grant.createdAt, 'desc')
      .orderBy(({ grant }) => grant.id),
  );
  return useBandRead(['assistantGrants'], grants);
}

// @FollowsBlueprint query-band-change
export function useRevokeAssistantGrant() {
  const { assistantGrants } = readBand().collections;
  return useBandChange(({ grantId }: { readonly grantId: string }) =>
    changeBand('revokeAssistantGrant', () => {
      const isListed = assistantGrants.has(grantId);
      if (isListed) assistantGrants.delete(grantId);
    }),
  );
}

// @FollowsBlueprint query-module
export function useConsentDescription(query: AuthorizationQuery, authorizationSearch: string) {
  return useQuery({
    queryKey: assistantGrantKeys.consent(authorizationSearch),
    queryFn: async () => {
      const response = await api.api.oauth.consent.$get({ query });
      await throwOnFailure(response, 'consent');
      const body = await response.json();
      if (!('clientName' in body)) throw new ApiError(response.status, 'consent', body);
      return body;
    },
    retry: false,
  });
}

export function useDecideConsent() {
  return useMutation({
    content: ['oauthQuery'],
    mutationFn: async (variables: { oauthQuery: string; decision: ConsentDecision }) => {
      const response = await api.api.oauth.consent.$post({
        json: { oauthQuery: variables.oauthQuery, decision: variables.decision },
      });
      await throwOnFailure(response, 'consent-decision');
      const body = await response.json();
      if (!('redirectTo' in body)) throw new ApiError(response.status, 'consent-decision', body);
      return body.redirectTo;
    },
    onSuccess: (redirectTo) => leavePageFor(redirectTo),
  });
}

/** @Feature auth */

import { ApiError } from '../../lib/api.client';
import { type ReadOutcome, type ScreenRead, selectReadOutcome } from '../../lib/read-outcome.utils';

const AUTHORIZATION_PARAMETER_NAMES = [
  'response_type',
  'client_id',
  'redirect_uri',
  'code_challenge',
  'code_challenge_method',
  'state',
  'scope',
  'resource',
] as const;

type AuthorizationParameterName = (typeof AUTHORIZATION_PARAMETER_NAMES)[number];

export type ConsentAuthorizationQuery = Partial<Record<AuthorizationParameterName, string>>;

export function readAuthorizationQuery(search: string): ConsentAuthorizationQuery {
  const parameters = new URLSearchParams(search);
  const query: ConsentAuthorizationQuery = {};
  for (const name of AUTHORIZATION_PARAMETER_NAMES) {
    const value = parameters.get(name);
    if (value !== null) query[name] = value;
  }
  return query;
}

const QUERY_MARK = '?';

export function readSignedOAuthQuery(search: string): string {
  return search.startsWith(QUERY_MARK) ? search.slice(QUERY_MARK.length) : search;
}

const SERVER_FAILURE_STATUS = 500;

export function isRequestInvalid(error: unknown): boolean {
  return error instanceof ApiError && error.status < SERVER_FAILURE_STATUS;
}

export const SAID_WHEN_REQUEST_INVALID = { isSaidByScreen: isRequestInvalid } as const;

export type ConsentView = ReadOutcome | 'invalid';

export interface ConsentRequestState extends ScreenRead {
  readonly error: unknown;
}

// @FollowsBlueprint core-view-intent
export function selectConsentView(request: ConsentRequestState): ConsentView {
  return isRequestInvalid(request.error) ? 'invalid' : selectReadOutcome([request]);
}

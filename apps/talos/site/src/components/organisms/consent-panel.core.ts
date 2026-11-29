import type { ParseKeys } from 'i18next';
import { selectAuthErrorKey } from './auth-panel.core';

export type ConsentView = 'refused' | 'loading' | 'invalid' | 'unreachable' | 'ready' | 'leaving';

export type ApprovalFailure = 'passkey-cancelled' | 'unreachable' | number;

export type AuthorizationQuery = Readonly<Record<string, string>>;

const AUTHORIZATION_PARAMETERS = [
  'response_type',
  'client_id',
  'redirect_uri',
  'code_challenge',
  'code_challenge_method',
  'state',
  'scope',
  'resource',
] as const;

const AUTHORIZATION_ERROR_PARAMETER = 'error';
const FIRST_SERVER_ERROR_STATUS = 500;

const REFUSAL_KEY_BY_ERROR: ReadonlyMap<string, ParseKeys> = new Map([
  ['invalid_client', 'consent.error.invalid-client'],
  ['invalid_redirect_uri', 'consent.error.invalid-redirect-uri'],
]);

export interface ConsentProgress {
  readonly isRefused: boolean;
  readonly isPending: boolean;
  readonly failureStatus: number | null | undefined;
  readonly isApproved: boolean;
}

// @FollowsBlueprint core-view-intent
export function readAuthorizationQuery(search: string): AuthorizationQuery {
  const parameters = new URLSearchParams(search);
  return Object.fromEntries(
    AUTHORIZATION_PARAMETERS.flatMap((name) => {
      const value = parameters.get(name);
      return value === null ? [] : [[name, value]];
    }),
  );
}

export function selectRefusalKey(search: string): ParseKeys | null {
  const error = new URLSearchParams(search).get(AUTHORIZATION_ERROR_PARAMETER);
  if (error === null) return null;
  return REFUSAL_KEY_BY_ERROR.get(error) ?? 'consent.invalid';
}

function isUnreachable(status: number | null): boolean {
  return status === null || status >= FIRST_SERVER_ERROR_STATUS;
}

export function selectConsentView(progress: ConsentProgress): ConsentView {
  if (progress.isRefused) return 'refused';
  if (progress.isApproved) return 'leaving';
  if (progress.isPending) return 'loading';
  if (progress.failureStatus === undefined) return 'ready';
  return isUnreachable(progress.failureStatus) ? 'unreachable' : 'invalid';
}

export function selectApprovalErrorKey(failure: ApprovalFailure): ParseKeys {
  if (failure === 'passkey-cancelled') return selectAuthErrorKey(null);
  if (failure === 'unreachable' || failure >= FIRST_SERVER_ERROR_STATUS)
    return 'consent.unreachable';
  return selectAuthErrorKey(failure);
}

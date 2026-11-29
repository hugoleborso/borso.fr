export type ConsentView = 'loading' | 'invalid' | 'ready' | 'leaving';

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

export interface ConsentProgress {
  readonly isPending: boolean;
  readonly isError: boolean;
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

export function selectConsentView(progress: ConsentProgress): ConsentView {
  if (progress.isApproved) return 'leaving';
  if (progress.isPending) return 'loading';
  return progress.isError ? 'invalid' : 'ready';
}

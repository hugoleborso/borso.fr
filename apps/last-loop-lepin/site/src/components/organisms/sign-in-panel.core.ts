import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';

export type SignInAction = 'google' | 'test' | 'password';

interface SignInSend {
  readonly error: Error | null;
  readonly isPending: boolean;
}

export interface SignInPanelFacts {
  readonly configuration: QueryRead<{
    readonly googleClientId: string | null;
    readonly testSignIn: boolean;
  }>;
  readonly google: SignInSend;
  readonly test: SignInSend;
  readonly latestAction: SignInAction;
}

export interface SignInPanelView {
  readonly googleClientId: string | null;
  readonly isTestSignInOpen: boolean;
  readonly isMissingGoogleNoted: boolean;
  readonly isSigningIn: boolean;
  readonly failure: Error | null;
}

// @FollowsBlueprint core-view-projection
export function describeSignInPanel(facts: SignInPanelFacts): SignInPanelView {
  const googleClientId = facts.configuration.data?.googleClientId ?? null;
  const isTestSignInOpen = facts.configuration.data?.testSignIn ?? false;
  return {
    googleClientId,
    isTestSignInOpen,
    isMissingGoogleNoted:
      hasRead(facts.configuration) && googleClientId === null && !isTestSignInOpen,
    isSigningIn: facts.google.isPending || facts.test.isPending,
    failure: { google: facts.google.error, test: facts.test.error, password: null }[
      facts.latestAction
    ],
  };
}

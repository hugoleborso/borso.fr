import type { QueryRead } from '@borso/shared/query-cache/query-read';
import type { PlayerColour } from '@domain/game-settings.types';

export type AccountPanel = 'sign-in' | 'sign-up' | 'forgot';

export type AccountView = 'loading' | 'unreachable' | 'new-password' | 'profile' | AccountPanel;

export type AccountArrival = 'signed-in' | 'signed-up';

export type SignInWay = 'quick' | 'form';

export interface AccountViewInput {
  readonly resetToken: string | null;
  readonly player: QueryRead<{ readonly isGuest: boolean } | null> & {
    readonly isLoadingError: boolean;
  };
  readonly panel: AccountPanel;
}

// @FollowsBlueprint core-view-projection
export function readResetToken(search: string): string | null {
  const token = new URLSearchParams(search).get('reset');
  return token === '' ? null : token;
}

export function selectAccountView(input: AccountViewInput): AccountView {
  if (input.resetToken !== null) return 'new-password';
  if (input.player.isLoadingError) return 'unreachable';
  if (input.player.data === undefined) return 'loading';
  if (input.player.data?.isGuest === false) return 'profile';
  return input.panel;
}

export function readTextField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

export interface ProfileFacts {
  readonly signInMethods: readonly string[];
}

export interface ProfileChoices {
  readonly canAddPasskey: boolean;
}

export function selectProfileChoices(
  facts: ProfileFacts,
  isPasskeySupported: boolean,
): ProfileChoices {
  return {
    canAddPasskey: isPasskeySupported && !facts.signInMethods.includes('passkey'),
  };
}

export const COLOUR_LABEL_KEY = {
  red: 'colours.red',
  blue: 'colours.blue',
  orange: 'colours.orange',
  white: 'colours.white',
  green: 'colours.green',
  purple: 'colours.purple',
} as const satisfies Record<PlayerColour, string>;

export const METHOD_LABEL_KEY = {
  google: 'methods.google',
  passkey: 'methods.passkey',
  password: 'methods.password',
} as const;

interface SignInAttempt {
  readonly isIdle: boolean;
  readonly error: Error | null;
}

export interface QuickSignInFacts {
  readonly isLatestTried: boolean;
  readonly google: SignInAttempt;
  readonly passkey: SignInAttempt;
}

export interface QuickSignInView {
  readonly failure: Error | null;
  readonly isLoadFailureTold: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeQuickSignIn(facts: QuickSignInFacts): QuickSignInView {
  const { isLatestTried, google, passkey } = facts;
  return {
    failure: isLatestTried ? (google.error ?? passkey.error) : null,
    isLoadFailureTold: isLatestTried && google.isIdle && passkey.isIdle,
  };
}

export function isGoogleFailureShown(hasFailedToLoad: boolean, isNoticeShown: boolean): boolean {
  return hasFailedToLoad && isNoticeShown;
}

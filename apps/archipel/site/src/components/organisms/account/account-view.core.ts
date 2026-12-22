import type { PlayerColour } from '@domain/game-settings.types';

export type AccountLinkKind = 'verify' | 'reset';

export interface AccountLink {
  readonly kind: AccountLinkKind;
  readonly token: string;
}

export type AccountPanel = 'sign-in' | 'sign-up' | 'forgot';

export type AccountView =
  | 'loading'
  | 'unreachable'
  | 'confirm-email'
  | 'new-password'
  | 'profile'
  | AccountPanel;

export type ReadStatus = 'pending' | 'error' | 'success';

export type AccountArrival = 'signed-in' | 'signed-up';

export interface AccountViewInput {
  readonly link: AccountLink | null;
  readonly readStatus: ReadStatus;
  readonly isGuest: boolean | null;
  readonly panel: AccountPanel;
}

const LINK_KINDS: readonly AccountLinkKind[] = ['verify', 'reset'];

const VIEW_BY_LINK_KIND: Readonly<Record<AccountLinkKind, AccountView>> = {
  verify: 'confirm-email',
  reset: 'new-password',
};

// @FollowsBlueprint core-view-projection
export function readAccountLink(search: string): AccountLink | null {
  const parameters = new URLSearchParams(search);
  for (const kind of LINK_KINDS) {
    const token = parameters.get(kind);
    if (token !== null && token.length > 0) return { kind, token };
  }
  return null;
}

export function selectAccountView(input: AccountViewInput): AccountView {
  if (input.link !== null) return VIEW_BY_LINK_KIND[input.link.kind];
  if (input.readStatus === 'pending') return 'loading';
  if (input.readStatus === 'error') return 'unreachable';
  if (input.isGuest === false) return 'profile';
  return input.panel;
}

export function readTextField(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
}

export interface ProfileFacts {
  readonly signInMethods: readonly string[];
  readonly email: string | null;
  readonly isEmailVerified: boolean;
}

export interface ProfileChoices {
  readonly canAddPasskey: boolean;
  readonly needsEmailConfirmation: boolean;
}

export function selectProfileChoices(
  facts: ProfileFacts,
  isPasskeySupported: boolean,
): ProfileChoices {
  return {
    canAddPasskey: isPasskeySupported && !facts.signInMethods.includes('passkey'),
    needsEmailConfirmation: facts.email !== null && !facts.isEmailVerified,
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

export function isEmailRefused(emailDelivery: string | undefined): boolean {
  return emailDelivery === 'refused';
}

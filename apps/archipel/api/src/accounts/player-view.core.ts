import type { PlayerColour } from '@domain/game-settings.types';

export const SIGN_IN_METHODS = ['google', 'passkey', 'password'] as const;
export type SignInMethod = (typeof SIGN_IN_METHODS)[number];

const METHOD_BY_PROVIDER: ReadonlyMap<string, SignInMethod> = new Map<string, SignInMethod>([
  ['google', 'google'],
  ['credential', 'password'],
]);

export interface StoredPlayer {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly isAnonymous: boolean;
  readonly colour: PlayerColour | null;
}

export interface PlayerView {
  readonly id: string;
  readonly nickname: string;
  readonly colour: PlayerColour | null;
  readonly isGuest: boolean;
  readonly email: string | null;
  readonly isEmailVerified: boolean;
  readonly signInMethods: readonly SignInMethod[];
}

export interface PlayerCredentials {
  readonly providers: readonly string[];
  readonly passkeyCount: number;
}

function listSignInMethods(credentials: PlayerCredentials): readonly SignInMethod[] {
  const methods = new Set(
    credentials.providers.map((provider) => METHOD_BY_PROVIDER.get(provider)),
  );
  if (credentials.passkeyCount > 0) methods.add('passkey');
  return SIGN_IN_METHODS.filter((method) => methods.has(method));
}

// @FollowsBlueprint core-projection
export function describePlayer(
  player: StoredPlayer,
  credentials: PlayerCredentials,
  guestEmailDomain: string,
): PlayerView {
  const isPlaceholderEmail = player.email.endsWith(`@${guestEmailDomain}`);
  return {
    id: player.id,
    nickname: player.name,
    colour: player.colour,
    isGuest: player.isAnonymous,
    email: isPlaceholderEmail ? null : player.email,
    isEmailVerified: !isPlaceholderEmail && player.emailVerified,
    signInMethods: listSignInMethods(credentials),
  };
}

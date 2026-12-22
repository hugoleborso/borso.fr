/**
 * @DependsOnExternal webauthn
 */

import { MAXIMUM_PASSWORD_LENGTH, MINIMUM_PASSWORD_LENGTH } from '@domain/account.types';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import {
  type AccountHandling,
  type AccountHandlingOptions,
  type AnonymousPlugin,
  buildAnonymousPlugin,
  buildPasskeyPlugin,
  createAccountHandling,
  type PasskeyPlugin,
} from '@borso/shared/account-handling/account-handling';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import {
  type AuthenticationResponse,
  readSignedInPlayerId,
  requireDiscoverableCredential,
} from './account-answer.core';
import { sendingAccountEmailFrom } from './account-email.setup';
import { isCookieSecure, readGoogleClientId, readRelyingParty } from './accounts.environment';
import { lendAccountHandlingDatabase, movePlayerRecords } from './accounts.repository';
import { authUserTable } from './accounts.schema';

export const SESSION_COOKIE_NAME = 'archipel_session';
export const GUEST_EMAIL_DOMAIN = 'guest.archipel.invalid';
const SESSION_LIFETIME_DAYS = 400;
const SECONDS_PER_DAY = 86_400;

const PLAYER_FIELDS = {
  colour: { type: 'string', required: false, input: false },
} as const;

type ArchipelPlugins = [AnonymousPlugin, PasskeyPlugin];
type ArchipelAccountHandling = AccountHandling<ArchipelPlugins, typeof PLAYER_FIELDS>;

export interface CeremonyAnswer<Body> {
  readonly body: Body;
  readonly cookies: readonly string[];
}

export interface SignedInPlayer {
  readonly playerId: string;
}

export interface PasswordSignUp {
  readonly email: string;
  readonly password: string;
  readonly name: string;
}

let loadInstance: (() => Promise<ArchipelAccountHandling>) | null = null;

function buildGoogle(): Pick<AccountHandlingOptions<ArchipelPlugins>, 'socialProviders'> {
  const clientId = readGoogleClientId();
  return clientId === null ? {} : { socialProviders: { google: { clientId } } };
}

function buildSettings(): AccountHandlingOptions<ArchipelPlugins, typeof PLAYER_FIELDS> {
  const relyingParty = readRelyingParty();
  return {
    appName: relyingParty.name,
    baseUrl: relyingParty.origin,
    trustedOrigins: [relyingParty.origin],
    database: lendAccountHandlingDatabase(),
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'email',
    session: {
      cookieName: SESSION_COOKIE_NAME,
      lifetimeSeconds: SESSION_LIFETIME_DAYS * SECONDS_PER_DAY,
      sameSite: 'lax',
      secure: isCookieSecure(),
    },
    passwordHashing: {
      hash: hashPassword,
      verify: verifyPassword,
      minLength: MINIMUM_PASSWORD_LENGTH,
      maxLength: MAXIMUM_PASSWORD_LENGTH,
    },
    allowsPasswordSignUp: true,
    sendAccountEmail: sendingAccountEmailFrom(relyingParty.origin),
    ...buildGoogle(),
    userAdditionalFields: PLAYER_FIELDS,
    plugins: [
      buildAnonymousPlugin({
        placeholderEmailDomain: GUEST_EMAIL_DOMAIN,
        onLink: movePlayerRecords,
      }),
      buildPasskeyPlugin({
        relyingPartyId: relyingParty.id,
        origins: [relyingParty.origin],
        userVerification: 'preferred',
        registration: { kind: 'session' },
      }),
    ],
  };
}

async function loadAccountHandling(): Promise<ArchipelAccountHandling> {
  loadInstance ??= createAccountHandling(buildSettings());
  return await loadInstance();
}

function signedIn(answer: {
  readonly headers: Headers;
  readonly response: { readonly user: { readonly id: string } };
}): CeremonyAnswer<SignedInPlayer> {
  return { body: { playerId: answer.response.user.id }, cookies: answer.headers.getSetCookie() };
}

// @FollowsBlueprint adapter-external-service
export async function startGuestSession(
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInPlayer>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.signInAnonymous({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return signedIn({ headers: answer.headers, response: answer.response });
}

export async function signUpWithPassword(
  signUp: PasswordSignUp,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInPlayer>> {
  const accountHandling = await loadAccountHandling();
  return signedIn(
    await accountHandling.api.signUpEmail({
      body: { email: signUp.email, password: signUp.password, name: signUp.name },
      headers: requestHeaders,
      returnHeaders: true,
    }),
  );
}

export async function signInWithPassword(
  email: string,
  password: string,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInPlayer>> {
  const accountHandling = await loadAccountHandling();
  return signedIn(
    await accountHandling.api.signInEmail({
      body: { email, password, rememberMe: true },
      headers: requestHeaders,
      returnHeaders: true,
    }),
  );
}

export async function signInWithGoogle(
  idToken: string,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInPlayer>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.signInSocial({
    body: { provider: 'google', idToken: { token: idToken } },
    headers: requestHeaders,
    returnHeaders: true,
  });
  const playerId = readSignedInPlayerId(answer.response);
  if (playerId === null) throw new Error('Google sign-in opened no session');
  return { body: { playerId }, cookies: answer.headers.getSetCookie() };
}

export async function startPasskeyRegistration(
  requestHeaders: Headers,
): Promise<CeremonyAnswer<Record<string, unknown>>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.generatePasskeyRegistrationOptions({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return {
    body: { ...requireDiscoverableCredential(answer.response) },
    cookies: answer.headers.getSetCookie(),
  };
}

export async function finishPasskeyRegistration(
  response: unknown,
  requestHeaders: Headers,
): Promise<SignedInPlayer> {
  const accountHandling = await loadAccountHandling();
  const passkey = await accountHandling.api.verifyPasskeyRegistration({
    body: { response },
    headers: requestHeaders,
  });
  return { playerId: passkey.userId };
}

export async function startPasskeySignIn(
  requestHeaders: Headers,
): Promise<CeremonyAnswer<Record<string, unknown>>> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.generatePasskeyAuthenticationOptions({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return { body: { ...answer.response }, cookies: answer.headers.getSetCookie() };
}

export async function finishPasskeySignIn(
  response: AuthenticationResponse,
  requestHeaders: Headers,
): Promise<CeremonyAnswer<SignedInPlayer>> {
  const accountHandling = await loadAccountHandling();
  return signedIn(
    await accountHandling.api.verifyPasskeyAuthentication({
      body: { response },
      headers: requestHeaders,
      returnHeaders: true,
    }),
  );
}

export async function askPasswordReset(email: string): Promise<void> {
  const accountHandling = await loadAccountHandling();
  await accountHandling.api.requestPasswordReset({ body: { email } });
}

export async function resetPassword(token: string, password: string): Promise<void> {
  const accountHandling = await loadAccountHandling();
  await accountHandling.api.resetPassword({ body: { token, newPassword: password } });
}

export async function verifyEmail(token: string): Promise<void> {
  const accountHandling = await loadAccountHandling();
  await accountHandling.api.verifyEmail({ query: { token } });
}

export async function sendVerificationAgain(email: string): Promise<void> {
  const accountHandling = await loadAccountHandling();
  await accountHandling.api.sendVerificationEmail({ body: { email } });
}

export async function readSessionPlayerId(requestHeaders: Headers): Promise<string | null> {
  const accountHandling = await loadAccountHandling();
  const session = await accountHandling.api.getSession({ headers: requestHeaders });
  return session?.user.id ?? null;
}

export async function endSession(requestHeaders: Headers): Promise<readonly string[]> {
  const accountHandling = await loadAccountHandling();
  const answer = await accountHandling.api.signOut({
    headers: requestHeaders,
    returnHeaders: true,
  });
  return answer.headers.getSetCookie();
}

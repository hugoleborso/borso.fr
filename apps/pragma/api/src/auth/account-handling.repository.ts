import { createAccountHandling } from '@borso/shared/account-handling/account-handling';
import {
  readAccountHandlingErrorCode,
  readOAuthRefusalCode,
} from '@borso/shared/account-handling/account-handling-error';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { answerOAuthRequest as answerBetterAuthOAuthRequest } from '@borso/shared/oauth/oauth-request';
import { AUTHORIZATION_CODE_LIFETIME_MS } from '../oauth/oauth-server.core';
import { ensureOAuthResource } from './oauth-resource.repository';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { getDatabase } from '../database/client';
import {
  buildAccountHandlingSettings,
  PROTECTED_RESOURCE_NAME,
  type PragmaAccountHandling,
  readAccountHandlingEnvironment,
  selectProtectedResourceIdentifier,
} from './account-handling.adapter';
import { readCodelessRefusalCode } from './account-handling-error.core';
import { authUserTable } from './credentials.schema';
import { readPasskeyAuthenticationResponse } from './passkey.core';

const JSON_MEDIA_TYPE = 'application/json';

interface InstanceSlots {
  accountHandling: (() => Promise<PragmaAccountHandling>) | null;
  ensuredResource: Promise<void> | null;
}

const slots: InstanceSlots = { accountHandling: null, ensuredResource: null };

async function getAccountHandling(): Promise<PragmaAccountHandling> {
  slots.accountHandling ??= createAccountHandling({
    ...buildAccountHandlingSettings(readAccountHandlingEnvironment()),
    recordFailure: addWideEventFields,
    database: getDatabase(),
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
  });
  return await slots.accountHandling();
}

async function ensureResourceOfThisStage(): Promise<void> {
  slots.ensuredResource ??= ensureOAuthResource(
    getDatabase(),
    selectProtectedResourceIdentifier(readAccountHandlingEnvironment().issuer),
    PROTECTED_RESOURCE_NAME,
  ).catch((error: unknown) => {
    slots.ensuredResource = null;
    throw error;
  });
  await slots.ensuredResource;
}

export interface Refused {
  readonly kind: 'refused';
  readonly code: string;
}

function readRefusalCode(error: unknown): string | null {
  return (
    readAccountHandlingErrorCode(error) ??
    readOAuthRefusalCode(error) ??
    readCodelessRefusalCode(error)
  );
}

async function answeringRefusal<Answer>(call: () => Promise<Answer>): Promise<Answer | Refused> {
  try {
    return await call();
  } catch (error) {
    const code = readRefusalCode(error);
    if (code === null) throw error;
    return { kind: 'refused', code };
  }
}

// @FollowsBlueprint repository-query
export async function readSessionUserId(headers: Headers): Promise<string | null> {
  const auth = await getAccountHandling();
  const session = await auth.api.getSession({ headers });
  return session?.user.id ?? null;
}

export interface SignedIn {
  readonly kind: 'signed-in';
  readonly userId: string;
  readonly setCookies: readonly string[];
}

export async function signInWithUsername(input: {
  readonly username: string;
  readonly password: string;
  readonly headers: Headers;
}): Promise<SignedIn | Refused> {
  const auth = await getAccountHandling();
  return await answeringRefusal(async () => {
    const answer = await auth.api.signInUsername({
      body: { username: input.username, password: input.password },
      headers: input.headers,
      returnHeaders: true,
    });
    return {
      kind: 'signed-in',
      userId: answer.response.user.id,
      setCookies: answer.headers.getSetCookie(),
    };
  });
}

export interface PasswordVerified {
  readonly kind: 'verified';
}

export async function verifyAccountPassword(input: {
  readonly password: string;
  readonly headers: Headers;
}): Promise<PasswordVerified | Refused> {
  const auth = await getAccountHandling();
  return await answeringRefusal(async () => {
    await auth.api.verifyPassword({ body: { password: input.password }, headers: input.headers });
    return { kind: 'verified' };
  });
}

export interface PasswordChanged {
  readonly kind: 'changed';
  readonly setCookies: readonly string[];
}

export async function changeAccountPassword(input: {
  readonly currentPassword: string;
  readonly newPassword: string;
  readonly headers: Headers;
}): Promise<PasswordChanged | Refused> {
  const auth = await getAccountHandling();
  return await answeringRefusal(async () => {
    const answer = await auth.api.changePassword({
      body: {
        currentPassword: input.currentPassword,
        newPassword: input.newPassword,
        revokeOtherSessions: true,
      },
      headers: input.headers,
      returnHeaders: true,
    });
    return { kind: 'changed', setCookies: answer.headers.getSetCookie() };
  });
}

export interface CeremonyStarted {
  readonly kind: 'started';
  readonly options: Record<string, unknown>;
  readonly setCookies: readonly string[];
}

export async function startPasskeyRegistrationCeremony(input: {
  readonly username: string;
  readonly headers: Headers;
}): Promise<CeremonyStarted | Refused> {
  const auth = await getAccountHandling();
  return await answeringRefusal(async () => {
    const answer = await auth.api.generatePasskeyRegistrationOptions({
      query: { name: input.username },
      headers: input.headers,
      returnHeaders: true,
    });
    return {
      kind: 'started',
      options: { ...answer.response },
      setCookies: answer.headers.getSetCookie(),
    };
  });
}

export interface RegisteredPasskey {
  readonly kind: 'registered';
  readonly id: string;
}

export async function finishPasskeyRegistrationCeremony(input: {
  readonly label: string;
  readonly response: unknown;
  readonly headers: Headers;
}): Promise<RegisteredPasskey | Refused> {
  const auth = await getAccountHandling();
  return await answeringRefusal(async () => {
    const passkey = await auth.api.verifyPasskeyRegistration({
      body: { response: input.response, name: input.label },
      headers: input.headers,
    });
    return { kind: 'registered', id: passkey.id };
  });
}

export async function startPasskeySignInCeremony(headers: Headers): Promise<CeremonyStarted> {
  const auth = await getAccountHandling();
  const answer = await auth.api.generatePasskeyAuthenticationOptions({
    headers,
    returnHeaders: true,
  });
  return {
    kind: 'started',
    options: { ...answer.response },
    setCookies: answer.headers.getSetCookie(),
  };
}

const UNREADABLE_ANSWER: Refused = { kind: 'refused', code: 'VALIDATION_ERROR' };

export async function finishPasskeySignInCeremony(input: {
  readonly response: unknown;
  readonly headers: Headers;
}): Promise<SignedIn | Refused> {
  const auth = await getAccountHandling();
  const response = readPasskeyAuthenticationResponse(input.response);
  if (response === null) return UNREADABLE_ANSWER;
  return await answeringRefusal(async () => {
    const answer = await auth.api.verifyPasskeyAuthentication({
      body: { response },
      headers: input.headers,
      returnHeaders: true,
    });
    return {
      kind: 'signed-in',
      userId: answer.response.user.id,
      setCookies: answer.headers.getSetCookie(),
    };
  });
}

export interface ConsentDecided {
  readonly kind: 'decided';
  readonly redirectTo: string;
}

export async function decideAssistantConsent(input: {
  readonly isAccepted: boolean;
  readonly oauthQuery: string;
  readonly headers: Headers;
}): Promise<ConsentDecided | Refused> {
  const auth = await getAccountHandling();
  const headers = new Headers(input.headers);
  headers.set('accept', JSON_MEDIA_TYPE);
  return await answeringRefusal(async () => {
    const answer = await auth.api.oauth2Consent({
      body: { accept: input.isAccepted, oauth_query: input.oauthQuery },
      headers,
    });
    return { kind: 'decided', redirectTo: answer.url };
  });
}

export async function answerOAuthRequest(request: Request): Promise<Response> {
  const auth = await getAccountHandling();
  await ensureResourceOfThisStage();
  return await answerBetterAuthOAuthRequest(auth, request, AUTHORIZATION_CODE_LIFETIME_MS);
}

export interface IssuedSessionToken {
  readonly token: string;
  readonly secret: string;
}

export async function createSessionToken(userId: string): Promise<IssuedSessionToken> {
  const context = await (await getAccountHandling()).$context;
  const session = await context.internalAdapter.createSession(userId);
  return { token: session.token, secret: context.secret };
}

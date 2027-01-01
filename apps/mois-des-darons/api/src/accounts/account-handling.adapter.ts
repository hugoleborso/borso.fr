import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { randomUUID } from 'node:crypto';
import { hashPassword, verifyPassword } from 'better-auth/crypto';
import {
  type AccountHandling,
  type AccountHandlingOptions,
  buildUsernamePlugin,
  createAccountHandling,
  type UsernamePlugin,
} from '@borso/shared/account-handling/account-handling';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { answerOAuthRequest as answerBetterAuthOAuthRequest } from '@borso/shared/oauth/oauth-request';
import { buildOAuthServerPlugin, type OAuthServerPlugin } from '../oauth/oauth-server.adapter';
import { AUTHORIZATION_CODE_LIFETIME_MS } from '../oauth/oauth-server.core';
import { isCookieSecure, readAccountOrigins } from './accounts.environment';
import { lendAccountHandlingDatabase } from './accounts.repository';
import { authUserTable, type SignInInput, type SignUpInput } from './accounts.schema';
import { isPseudoAllowed } from '@domain/pseudo.core';

export const SESSION_COOKIE_NAME = 'mois_des_darons_session';
const APPLICATION_NAME = 'Mois des darons';
const PLACEHOLDER_EMAIL_DOMAIN = 'member.mois-des-darons.invalid';
const SESSION_LIFETIME_DAYS = 90;
const SECONDS_PER_DAY = 86_400;
const CONSENT_PATH = '/';
const JSON_MEDIA_TYPE = 'application/json';

const MEMBER_FIELDS = {
  goalPoints: { type: 'number', required: false, input: false },
  isAdmin: { type: 'boolean', required: false, defaultValue: false, input: false },
  photoKey: { type: 'string', required: false, input: false },
} as const;

type MoisDesDaronsPlugins = [UsernamePlugin, OAuthServerPlugin];
type MoisDesDaronsAccountHandling = AccountHandling<MoisDesDaronsPlugins, typeof MEMBER_FIELDS>;

export interface OpenedSession {
  readonly memberId: string;
  readonly cookies: readonly string[];
}

export interface AssistantConsent {
  readonly isAccepted: boolean;
  readonly oauthQuery: string;
}

let loadInstance: (() => Promise<MoisDesDaronsAccountHandling>) | null = null;

function buildSettings(): AccountHandlingOptions<MoisDesDaronsPlugins, typeof MEMBER_FIELDS> {
  const { issuer, siteOrigin } = readAccountOrigins();
  return {
    appName: APPLICATION_NAME,
    baseUrl: issuer,
    trustedOrigins: [...new Set([siteOrigin, issuer])],
    recordFailure: addWideEventFields,
    database: lendAccountHandlingDatabase(),
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'email',
    session: {
      cookieName: SESSION_COOKIE_NAME,
      lifetimeSeconds: SESSION_LIFETIME_DAYS * SECONDS_PER_DAY,
      sameSite: 'strict',
      secure: isCookieSecure(),
    },
    passwordHashing: {
      hash: hashPassword,
      verify: verifyPassword,
      minLength: INPUT_BOUNDS.passwordLength.minimum,
      maxLength: INPUT_BOUNDS.passwordLength.maximum,
    },
    allowsPasswordSignUp: true,
    userAdditionalFields: MEMBER_FIELDS,
    plugins: [
      buildUsernamePlugin({
        isValidUsername: isPseudoAllowed,
        minLength: INPUT_BOUNDS.pseudoLength.minimum,
        maxLength: INPUT_BOUNDS.pseudoLength.maximum,
      }),
      buildOAuthServerPlugin(`${siteOrigin}${CONSENT_PATH}`),
    ],
  };
}

async function loadAccountHandling(): Promise<MoisDesDaronsAccountHandling> {
  loadInstance ??= createAccountHandling(buildSettings());
  return await loadInstance();
}

function openedSession(answer: {
  readonly headers: Headers;
  readonly response: { readonly user: { readonly id: string } };
}): OpenedSession {
  return { memberId: answer.response.user.id, cookies: answer.headers.getSetCookie() };
}

// @FollowsBlueprint adapter-external-service
export async function signUpWithPseudo(
  signUp: SignUpInput,
  requestHeaders: Headers,
): Promise<OpenedSession> {
  const accountHandling = await loadAccountHandling();
  const body = {
    email: `${randomUUID()}@${PLACEHOLDER_EMAIL_DOMAIN}`,
    name: signUp.pseudo,
    username: signUp.pseudo,
    password: signUp.password,
  };
  return openedSession(
    await accountHandling.api.signUpEmail({ body, headers: requestHeaders, returnHeaders: true }),
  );
}

export async function signInWithPseudo(
  signIn: SignInInput,
  requestHeaders: Headers,
): Promise<OpenedSession> {
  const accountHandling = await loadAccountHandling();
  return openedSession(
    await accountHandling.api.signInUsername({
      body: { username: signIn.pseudo, password: signIn.password, rememberMe: true },
      headers: requestHeaders,
      returnHeaders: true,
    }),
  );
}

export async function findSessionMemberId(requestHeaders: Headers): Promise<string | null> {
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

export async function answerOAuthRequest(request: Request): Promise<Response> {
  return await answerBetterAuthOAuthRequest(
    await loadAccountHandling(),
    request,
    AUTHORIZATION_CODE_LIFETIME_MS,
  );
}

export async function decideAssistantConsent(
  consent: AssistantConsent,
  requestHeaders: Headers,
): Promise<string> {
  const accountHandling = await loadAccountHandling();
  const headers = new Headers(requestHeaders);
  headers.set('accept', JSON_MEDIA_TYPE);
  const answer = await accountHandling.api.oauth2Consent({
    body: { accept: consent.isAccepted, oauth_query: consent.oauthQuery },
    headers,
  });
  return answer.url;
}

export async function hashNewPassword(password: string): Promise<string> {
  return await hashPassword(password);
}

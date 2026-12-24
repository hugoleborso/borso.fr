import { serializeSigned } from 'hono/utils/cookie';
import { z } from 'zod';
import {
  type AccountHandling,
  createAccountHandling,
} from '@borso/shared/account-handling/account-handling';
import { sharedAccountHandlingTables } from '@borso/shared/account-handling/account-handling-schema';
import { readAccountHandlingErrorCode } from '@borso/shared/account-handling/account-handling-error';
import { MAXIMUM_PASSWORD_LENGTH, MINIMUM_PASSWORD_LENGTH } from '@domain/account-limits.core';
import type { Database } from '../database/client';
import { readAccountDatabase } from './auth.repository';
import { sendingAccountEmailFrom } from './account-email.setup';
import { denialReasonForAccountHandlingCode } from './account-handling-error.core';
import {
  type AuthDenialReason,
  parseAllowedOrigins,
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
} from './auth.core';
import { isCookieSecure, readAllowedOrigin, readGoogleClientId } from './auth.environment';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { authUserTable } from './auth.schema';
import { hashWithFreshSalt, isPasswordMatchingHash } from './password-hash.utils';

const APP_NAME = 'Last Loop Lépin';
const BASE_URL_WITHOUT_ALLOWED_ORIGIN = 'http://localhost';
const SESSION_COOKIE_PATH = '/';
const CODE_OF_AN_ERROR_WITHOUT_ONE = '';

const ACCOUNT_FIELDS = {
  mustChoosePassword: { type: 'boolean', input: false, required: false, defaultValue: false },
} as const;

type LastLoopAccountHandling = AccountHandling<[], typeof ACCOUNT_FIELDS>;

interface AccountHandlingSettings {
  readonly googleClientId: string | undefined;
  readonly allowedOrigins: readonly string[];
  readonly secure: boolean;
}

function readAccountHandlingSettings(): AccountHandlingSettings {
  return {
    googleClientId: readGoogleClientId(),
    allowedOrigins: parseAllowedOrigins(readAllowedOrigin()) ?? [],
    secure: isCookieSecure(),
  };
}

function buildAccountHandling(database: Database, settings: AccountHandlingSettings) {
  const siteOrigin = settings.allowedOrigins[0] ?? BASE_URL_WITHOUT_ALLOWED_ORIGIN;
  return createAccountHandling<[], typeof ACCOUNT_FIELDS>({
    appName: APP_NAME,
    baseUrl: siteOrigin,
    trustedOrigins: settings.allowedOrigins,
    database,
    tables: { user: authUserTable, ...sharedAccountHandlingTables },
    emailField: 'email',
    session: {
      cookieName: SESSION_COOKIE_NAME,
      lifetimeSeconds: SESSION_TTL_SECONDS,
      sameSite: 'lax',
      secure: settings.secure,
    },
    passwordHashing: {
      hash: hashWithFreshSalt,
      verify: async ({ hash, password }) => await isPasswordMatchingHash(password, hash),
      minLength: MINIMUM_PASSWORD_LENGTH,
      maxLength: MAXIMUM_PASSWORD_LENGTH,
    },
    sendAccountEmail: sendingAccountEmailFrom(siteOrigin),
    recordFailure: addWideEventFields,
    ...(settings.googleClientId === undefined
      ? {}
      : { socialProviders: { google: { clientId: settings.googleClientId } } }),
    userAdditionalFields: ACCOUNT_FIELDS,
    plugins: [],
  });
}

type ReadAccountHandling = () => Promise<LastLoopAccountHandling>;

const readersByDatabase = new WeakMap<Database, Map<string, ReadAccountHandling>>();

function readerFor(database: Database, settings: AccountHandlingSettings): ReadAccountHandling {
  const settingsKey = JSON.stringify(settings);
  const readers = readersByDatabase.get(database) ?? new Map<string, ReadAccountHandling>();
  readersByDatabase.set(database, readers);
  const reader = readers.get(settingsKey) ?? buildAccountHandling(database, settings);
  readers.set(settingsKey, reader);
  return reader;
}

async function getAccountHandling(): Promise<LastLoopAccountHandling> {
  return await readerFor(readAccountDatabase(), readAccountHandlingSettings())();
}

export interface OpenedSession {
  readonly token: string;
  readonly setCookieHeaders: readonly string[];
}

export type SessionOpening =
  | { readonly outcome: 'opened'; readonly session: OpenedSession }
  | { readonly outcome: 'refused'; readonly reason: AuthDenialReason };

interface SignedInAnswer {
  readonly headers: Headers;
  readonly response: unknown;
}

const openedSessionAnswerSchema = z.object({ token: z.string() });

function readOpenedSession(answer: SignedInAnswer): OpenedSession {
  const { token } = openedSessionAnswerSchema.parse(answer.response);
  return { token, setCookieHeaders: answer.headers.getSetCookie() };
}

async function openRefusingKnownCodes(
  signIn: () => Promise<SignedInAnswer>,
): Promise<SessionOpening> {
  try {
    return { outcome: 'opened', session: readOpenedSession(await signIn()) };
  } catch (error) {
    const reason = denialReasonForAccountHandlingCode(
      readAccountHandlingErrorCode(error) ?? CODE_OF_AN_ERROR_WITHOUT_ONE,
    );
    if (reason === null) throw error;
    return { outcome: 'refused', reason };
  }
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export async function openPasswordSession(
  email: string,
  password: string,
): Promise<SessionOpening> {
  const accountHandling = await getAccountHandling();
  return await openRefusingKnownCodes(
    async () =>
      await accountHandling.api.signInEmail({
        body: { email, password, rememberMe: true },
        returnHeaders: true,
      }),
  );
}

export async function openGoogleSession(idToken: string): Promise<SessionOpening> {
  const accountHandling = await getAccountHandling();
  return await openRefusingKnownCodes(
    async () =>
      await accountHandling.api.signInSocial({
        body: { provider: 'google', idToken: { token: idToken } },
        returnHeaders: true,
      }),
  );
}

export async function openSessionWithoutCredential(accountId: string): Promise<OpenedSession> {
  const context = await (await getAccountHandling()).$context;
  const session = await context.internalAdapter.createSession(accountId);
  const setCookieHeader = await serializeSigned(
    SESSION_COOKIE_NAME,
    session.token,
    context.secret,
    {
      httpOnly: true,
      secure: isCookieSecure(),
      sameSite: 'Lax',
      path: SESSION_COOKIE_PATH,
      maxAge: SESSION_TTL_SECONDS,
    },
  );
  return { token: session.token, setCookieHeaders: [setCookieHeader] };
}

export async function sendPasswordResetEmail(email: string): Promise<void> {
  const accountHandling = await getAccountHandling();
  await accountHandling.api.requestPasswordReset({ body: { email } });
}

export async function readSessionAccountId(cookieHeader: string): Promise<string | null> {
  const accountHandling = await getAccountHandling();
  const signedIn = await accountHandling.api.getSession({
    headers: new Headers({ cookie: cookieHeader }),
  });
  return signedIn?.user.id ?? null;
}

export async function closeSession(cookieHeader: string): Promise<void> {
  const accountHandling = await getAccountHandling();
  await accountHandling.api.signOut({ headers: new Headers({ cookie: cookieHeader }) });
}

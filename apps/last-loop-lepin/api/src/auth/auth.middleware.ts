import type { Context, Next } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { isRequestOriginRejected, SESSION_TTL_SECONDS } from './auth.core';
import { isCookieSecure, readAllowedOrigin } from './auth.environment';
import { findSignedInAccount, type SignedInAccount, type SignInResult } from './auth.service';

export const SESSION_COOKIE_NAME = 'lastloop_session';

export interface AccountEnvironment {
  readonly Variables: {
    readonly account: SignedInAccount;
    readonly accountId: string;
  };
}

type AccountAccess = 'any-account' | 'organiser';

function isOriginRejected(context: Context): boolean {
  return isRequestOriginRejected(
    context.req.method,
    context.req.header('origin'),
    readAllowedOrigin(),
  );
}

export const rejectForeignOrigin = createMiddleware(async (context, next) => {
  if (isOriginRejected(context)) return context.json({ error: 'origin rejected' }, 403);
  await next();
});

export async function readSessionAccount(context: Context): Promise<SignedInAccount | null> {
  const sessionId = getCookie(context, SESSION_COOKIE_NAME);
  if (sessionId === undefined) return null;
  const account = await findSignedInAccount(sessionId, new Date());
  if (account === null) deleteCookie(context, SESSION_COOKIE_NAME, { path: '/' });
  return account;
}

function guardAccount(access: AccountAccess) {
  return createMiddleware<AccountEnvironment>(async (context, next: Next) => {
    if (isOriginRejected(context)) return context.json({ error: 'origin rejected' }, 403);
    const account = await readSessionAccount(context);
    if (account === null) return context.json({ error: 'sign-in required' }, 401);
    addWideEventFields({ 'account.id': account.id });
    if (access === 'organiser' && !account.isOrganiser) {
      return context.json({ error: 'organiser required' }, 403);
    }
    context.set('account', account);
    context.set('accountId', account.id);
    await next();
  });
}

export const requireAccount = guardAccount('any-account');

export const requireOrganiser = guardAccount('organiser');

export function answerSignedIn(context: Context, signIn: SignInResult) {
  setCookie(context, SESSION_COOKIE_NAME, signIn.sessionId, {
    httpOnly: true,
    secure: isCookieSecure(),
    sameSite: 'Lax',
    maxAge: SESSION_TTL_SECONDS,
    path: '/',
  });
  return context.json({ account: signIn.account, expiresAt: signIn.expiresAt.toISOString() });
}

export function forgetSessionCookie(context: Context): string | undefined {
  const sessionId = getCookie(context, SESSION_COOKIE_NAME);
  deleteCookie(context, SESSION_COOKIE_NAME, { path: '/' });
  return sessionId;
}

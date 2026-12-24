import type { Context, Next } from 'hono';
import { deleteCookie, getCookie } from 'hono/cookie';
import { createMiddleware } from 'hono/factory';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { isRequestOriginRejected, SESSION_COOKIE_NAME } from './auth.core';
import { readAllowedOrigin } from './auth.environment';
import { findSignedInAccount, type SignedInAccount, type SignInResult } from './auth.service';

export { SESSION_COOKIE_NAME } from './auth.core';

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
  if (isOriginRejected(context)) return context.json({ error: 'origin-rejected' }, 403);
  await next();
});

export async function readSessionAccount(context: Context): Promise<SignedInAccount | null> {
  if (getCookie(context, SESSION_COOKIE_NAME) === undefined) return null;
  const account = await findSignedInAccount(context.req.header('cookie') ?? '');
  if (account === null) deleteCookie(context, SESSION_COOKIE_NAME, { path: '/' });
  return account;
}

function guardAccount(access: AccountAccess) {
  return createMiddleware<AccountEnvironment>(async (context, next: Next) => {
    if (isOriginRejected(context)) return context.json({ error: 'origin-rejected' }, 403);
    const account = await readSessionAccount(context);
    if (account === null) return context.json({ error: 'sign-in-required' }, 401);
    addWideEventFields({ 'auth.is_organiser': account.isOrganiser });
    if (access === 'organiser' && !account.isOrganiser) {
      return context.json({ error: 'organiser-required' }, 403);
    }
    context.set('account', account);
    context.set('accountId', account.id);
    await next();
  });
}

export const requireAccount = guardAccount('any-account');

export const requireOrganiser = guardAccount('organiser');

export function answerSignedIn(context: Context, signIn: SignInResult) {
  for (const setCookieHeader of signIn.setCookieHeaders) {
    context.header('set-cookie', setCookieHeader, { append: true });
  }
  return context.json({ account: signIn.account, expiresAt: signIn.expiresAt.toISOString() });
}

export function forgetSessionCookie(context: Context): string | undefined {
  const cookieHeader = context.req.header('cookie');
  deleteCookie(context, SESSION_COOKIE_NAME, { path: '/' });
  return cookieHeader;
}

import type { Context, MiddlewareHandler } from 'hono';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { readSessionAccount } from './accounts.service';

const ACCOUNT_ID_KEY = 'accountId';
const SET_COOKIE_HEADER = 'set-cookie';

// @FollowsBlueprint middleware-session-gate
export const readOptionalSession: MiddlewareHandler = async (context, next) => {
  const accountId = await readSessionAccount(context.req.raw.headers);
  context.set(ACCOUNT_ID_KEY, accountId);
  if (accountId !== null) addWideEventFields({ 'account.id': accountId });
  await next();
};

export function readAccountId(context: Context): string | null {
  const accountId: unknown = context.get(ACCOUNT_ID_KEY);
  return typeof accountId === 'string' ? accountId : null;
}

export function readVisit(context: Context): {
  readonly accountId: string | null;
  readonly now: Date;
} {
  return { accountId: readAccountId(context), now: new Date() };
}

export function writeCookies(context: Context, cookies: readonly string[]): void {
  for (const cookie of cookies) context.header(SET_COOKIE_HEADER, cookie, { append: true });
}

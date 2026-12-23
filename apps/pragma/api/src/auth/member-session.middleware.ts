import type { Context, MiddlewareHandler } from 'hono';
import { getCookie } from 'hono/cookie';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { SESSION_COOKIE_NAME } from './account-handling.adapter';
import { getAppConfig } from './auth.service';
import { readSessionMemberId } from './credentials.service';

const MEMBER_ID_KEY = 'memberId';
const UNKNOWN_SESSION_REASON = 'unknown-session';

async function refuseRequest(context: Context, hasCookie: boolean): Promise<Response> {
  const config = await getAppConfig();
  if (config === null) return context.json({ error: 'auth-not-bootstrapped' }, 503);
  if (!hasCookie) return context.json({ error: 'session-required' }, 401);
  return context.json({ error: 'session-invalid', reason: UNKNOWN_SESSION_REASON }, 401);
}

/**
 * @Blueprint middleware-session-gate
 * @BlueprintName Middleware Session Gate
 * @BlueprintUsage Use for the gate a router applies to every route it carries.
 * @BlueprintDescription Typed as `MiddlewareHandler`, and every failure answers with a response instead of calling `next`: a server that was never bootstrapped returns 503, which only a refused request has to look up, since no session exists before the bootstrap, a missing cookie returns 401 `session-required`, and a cookie Better Auth finds no live session for returns 401 `session-invalid`. The session lives in `auth_session`, so a password change or a recovery, which delete the member's other sessions, ends it on the next request. `next` is awaited on the success path only, after the resolved member is written to the context. A member an earlier middleware of the same request resolved from the same cookie is not looked up again.
 */
export const requireMemberSession: MiddlewareHandler = async (context, next) => {
  if (findRememberedMemberId(context) !== null) {
    await next();
    return;
  }
  const cookie = getCookie(context, SESSION_COOKIE_NAME);
  const memberId = cookie === undefined ? null : await readSessionMemberId(context.req.raw.headers);
  if (memberId === null) return await refuseRequest(context, cookie !== undefined);
  rememberMemberId(context, memberId);
  await next();
  return;
};

export function rememberMemberId(context: Context, memberId: string): void {
  context.set(MEMBER_ID_KEY, memberId);
  addWideEventFields({ 'member.id': memberId });
}

function findRememberedMemberId(context: Context): string | null {
  const memberId: unknown = context.get(MEMBER_ID_KEY);
  return typeof memberId === 'string' ? memberId : null;
}

export function readMemberId(context: Context): string {
  const memberId = findRememberedMemberId(context);
  if (memberId === null) throw new TypeError('member session was not resolved');
  return memberId;
}

import type { MiddlewareHandler } from 'hono';
import { rememberMemberId } from '../accounts/member-session.middleware';
import { describeBearerChallenge, findBearerMemberId } from './oauth.service';

const AUTHORIZATION_HEADER = 'authorization';
const CHALLENGE_HEADER = 'WWW-Authenticate';
const UNAUTHORIZED = 401;

// @FollowsBlueprint middleware-session-gate
export const requireBearer: MiddlewareHandler = async (context, next) => {
  const memberId = await findBearerMemberId(context.req.header(AUTHORIZATION_HEADER), new Date());
  if (memberId === null) {
    return context.json({ error: 'invalid_token' }, UNAUTHORIZED, {
      [CHALLENGE_HEADER]: describeBearerChallenge(),
    });
  }
  rememberMemberId(context, memberId);
  await next();
  return;
};

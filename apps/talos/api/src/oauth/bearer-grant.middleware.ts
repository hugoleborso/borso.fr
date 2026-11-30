import type { MiddlewareHandler } from 'hono';
import { authenticateAccessToken } from './oauth.service';

const AUTHORIZATION_HEADER = 'authorization';
const CHALLENGE_HEADER = 'WWW-Authenticate';
const INVALID_TOKEN_ERROR = 'invalid_token';
const UNAUTHORIZED_STATUS = 401;

// @FollowsBlueprint middleware-session-gate
export function requireAssistantGrant(clock: () => Date): MiddlewareHandler {
  return async (context, next) => {
    const verdict = await authenticateAccessToken(
      context.req.header(AUTHORIZATION_HEADER),
      clock(),
    );
    if (verdict.kind === 'refused') {
      return context.json({ error: INVALID_TOKEN_ERROR }, UNAUTHORIZED_STATUS, {
        [CHALLENGE_HEADER]: verdict.challenge,
      });
    }
    await next();
    return;
  };
}

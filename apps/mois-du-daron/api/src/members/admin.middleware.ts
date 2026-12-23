import type { MiddlewareHandler } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { assertIsAdmin } from './members.service';

// @FollowsBlueprint middleware-session-gate
export const requireAdmin: MiddlewareHandler = async (context, next) => {
  await requireMember(context, async () => {
    await assertIsAdmin(getMemberId(context));
    await next();
  });
};

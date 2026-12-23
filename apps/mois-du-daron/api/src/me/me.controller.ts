import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  findMemberId,
  getMemberId,
  readOptionalSession,
  requireMember,
} from '../accounts/member-session.middleware';
import { goalChangeSchema } from './me.schema';
import { changeGoal, readMe, readRequestNow, refuseInvalidInput } from './me.service';

// @FollowsBlueprint controller-guarded-router
export function buildMeRouter() {
  return new Hono()
    .get('/', readOptionalSession, async (context) =>
      context.json(await readMe(findMemberId(context), readRequestNow(context))),
    )
    .use('*', requireMember)
    .put('/goal', zValidator('json', goalChangeSchema, refuseInvalidInput), async (context) => {
      const member = await changeGoal(
        getMemberId(context),
        context.req.valid('json').goalPoints,
        readRequestNow(context),
      );
      return context.json({ member });
    });
}

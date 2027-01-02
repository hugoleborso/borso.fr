import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  findMemberId,
  getMemberId,
  readOptionalSession,
  requireMember,
} from '../accounts/member-session.middleware';
import { goalChangeSchema, portraitChangeSchema } from './me.schema';
import {
  changeGoal,
  changePortrait,
  readMe,
  readRequestNow,
  refuseInvalidInput,
} from './me.service';

// @FollowsBlueprint controller-guarded-router
export function buildMeRouter() {
  return new Hono()
    .get('/', readOptionalSession, async (context) =>
      context.json(await readMe(findMemberId(context), readRequestNow(context))),
    )
    .use('*', requireMember)
    .put(
      '/goal',
      // eslint-disable-next-line borso/edit-names-what-was-seen -- a member writes only their own goal
      zValidator('json', goalChangeSchema, refuseInvalidInput),
      async (context) => {
        const member = await changeGoal(
          getMemberId(context),
          context.req.valid('json').goalPoints,
          readRequestNow(context),
        );
        return context.json({ member });
      },
    )
    .put(
      '/photo',
      // eslint-disable-next-line borso/edit-names-what-was-seen -- a member writes only their own portrait
      zValidator('json', portraitChangeSchema, refuseInvalidInput),
      async (context) => {
        const member = await changePortrait(
          getMemberId(context),
          context.req.valid('json').objectKey,
          readRequestNow(context),
        );
        return context.json({ member });
      },
    );
}

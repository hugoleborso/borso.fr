import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId } from '../accounts/member-session.middleware';
import { requireAdmin } from '../members/admin.middleware';
import { taskIdParamSchema, taskLimitChangeSchema, voteSchema } from './tasks.schema';
import { castVote, changeTaskLimit, readRequestNow, refuseInvalidInput } from './votes.service';

// @FollowsBlueprint controller-guarded-router
export function buildTaskAdminRouter() {
  return new Hono()
    .use('/:id/*', requireAdmin)
    .put(
      '/:id/vote',
      zValidator('param', taskIdParamSchema, refuseInvalidInput),
      // eslint-disable-next-line borso/edit-names-what-was-seen -- an admin writes only their own vote
      zValidator('json', voteSchema, refuseInvalidInput),
      async (context) => {
        const task = await castVote(context.req.valid('param').id, context.req.valid('json'), {
          viewerId: getMemberId(context),
          now: readRequestNow(context),
        });
        return context.json({ task });
      },
    )
    .patch(
      '/:id/limit',
      zValidator('param', taskIdParamSchema, refuseInvalidInput),
      zValidator('json', taskLimitChangeSchema, refuseInvalidInput),
      async (context) => {
        const change = context.req.valid('json');
        const task = await changeTaskLimit(context.req.valid('param').id, change, {
          viewerId: getMemberId(context),
          now: readRequestNow(context),
        });
        return context.json({ task });
      },
    );
}

import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { taskProposalSchema } from './tasks.schema';
import { listTasks, proposeTask, readRequestNow, refuseInvalidInput } from './tasks.service';

const CREATED = 201;

// @FollowsBlueprint controller-dispatch
export function buildTasksRouter() {
  return new Hono()
    .get('/', requireMember, async (context) => {
      const tasks = await listTasks({
        viewerId: getMemberId(context),
        now: readRequestNow(context),
      });
      return context.json({ tasks });
    })
    .post(
      '/',
      requireMember,
      zValidator('json', taskProposalSchema, refuseInvalidInput),
      async (context) => {
        const task = await proposeTask(context.req.valid('json'), {
          viewerId: getMemberId(context),
          now: readRequestNow(context),
        });
        return context.json({ task }, CREATED);
      },
    );
}

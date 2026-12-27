import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { taskIdParamSchema, taskProposalSchema } from './tasks.schema';
import {
  deleteTask,
  listTasks,
  proposeTask,
  readRequestNow,
  refuseInvalidInput,
} from './tasks.service';

const CREATED = 201;
const NO_CONTENT = 204;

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
    )
    .delete(
      '/:id',
      requireMember,
      zValidator('param', taskIdParamSchema, refuseInvalidInput),
      async (context) => {
        await deleteTask(context.req.valid('param').id, {
          viewerId: getMemberId(context),
          now: readRequestNow(context),
        });
        return context.body(null, NO_CONTENT);
      },
    );
}

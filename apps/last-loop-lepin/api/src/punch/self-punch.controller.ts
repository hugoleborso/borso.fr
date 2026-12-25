import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireAccount } from '../auth/auth.middleware';
import { selfPunchInputSchema } from './punch.schema';
import {
  answerInvalidInput,
  EditionNotFoundError,
  PunchConflictError,
  PunchRejectedError,
} from './punch.service';
import { registerAccountSelfPunch, SelfPunchRefusedError } from './self-punch.service';

const USER_AGENT_HEADER = 'user-agent';

// @FollowsBlueprint controller-guarded-router
const selfPunchRouter = new Hono()
  .use('/self-punches', requireAccount)
  .post(
    '/self-punches',
    zValidator('json', selfPunchInputSchema, answerInvalidInput),
    async (context) => {
      const input = context.req.valid('json');
      const userAgent = context.req.header(USER_AGENT_HEADER) ?? null;
      try {
        const punch = await registerAccountSelfPunch(
          input,
          context.get('account'),
          userAgent,
          new Date(),
        );
        return context.json({ punch }, 201);
      } catch (error) {
        if (error instanceof SelfPunchRefusedError) {
          return context.json({ error: error.reason }, 403);
        }
        if (error instanceof PunchConflictError) {
          return context.json({ error: 'already-punched-this-loop', punch: error.existing }, 409);
        }
        if (error instanceof EditionNotFoundError) {
          return context.json({ error: error.message }, 404);
        }
        if (error instanceof PunchRejectedError) {
          return context.json({ error: error.reason }, 400);
        }
        throw error;
      }
    },
  );

export { selfPunchRouter };

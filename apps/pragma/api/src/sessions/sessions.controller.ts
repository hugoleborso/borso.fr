import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readMemberId, requireMemberSession } from '../auth/member-session.middleware';
import { sessionCreateSchema, sessionIdParamSchema, sessionUpdateSchema } from './sessions.schema';
import {
  createSession,
  findSessionById,
  getSessions,
  patchSession,
  removeSession,
} from './sessions.service';

// @FollowsBlueprint controller-dispatch
export function buildSessionsRouter() {
  return new Hono()
    .use('*', requireMemberSession)
    .get('/', async (context) => {
      const sessions = await getSessions(new Date());
      return context.json({ sessions });
    })
    .get('/:id', zValidator('param', sessionIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const session = await findSessionById(id);
      if (session === null) return context.json({ error: 'not-found' }, 404);
      return context.json({ session });
    })
    .post('/', zValidator('json', sessionCreateSchema), async (context) => {
      const input = context.req.valid('json');
      const created = await createSession(input, {
        memberId: readMemberId(context),
        now: new Date(),
      });
      if (created.kind === 'session-not-found')
        return context.json({ error: 'session-not-found' }, 400);
      return context.json({ session: created.session }, 201);
    })
    .put(
      '/:id',
      zValidator('param', sessionIdParamSchema),
      zValidator('json', sessionUpdateSchema),
      async (context) => {
        const { id } = context.req.valid('param');
        const input = context.req.valid('json');
        const updatedSession = await patchSession(id, input, {
          memberId: readMemberId(context),
          now: new Date(),
        });
        if (updatedSession.kind === 'empty') return context.json({ error: 'empty-update' }, 400);
        if (updatedSession.kind === 'session-not-found')
          return context.json({ error: 'session-not-found' }, 400);
        if (updatedSession.kind === 'not-found') return context.json({ error: 'not-found' }, 404);
        return context.json({ session: updatedSession.session });
      },
    )
    .delete('/:id', zValidator('param', sessionIdParamSchema), async (context) => {
      const { id } = context.req.valid('param');
      const outcome = await removeSession(id);
      if (outcome === 'not-found') return context.json({ error: 'not-found' }, 404);
      return context.json({ id, deleted: true });
    });
}

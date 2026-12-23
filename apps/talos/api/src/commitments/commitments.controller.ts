import { Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import { pagePathValidator } from '../pages/pages.schema';
import { deleteCommitment, listNamedCommitments } from './commitments.service';

// @FollowsBlueprint controller-guarded-router
export function buildCommitmentsRouter() {
  return new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json({ items: await listNamedCommitments(new Date()) }))
    .delete('/:path{.+}', pagePathValidator, async (context) => {
      await deleteCommitment(context.req.valid('param').path, new Date());
      return context.json({ ok: true });
    });
}

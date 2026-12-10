import { Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import { readTopics } from './topics.service';

// @FollowsBlueprint controller-guarded-router
export function buildTopicsRouter() {
  return new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json(await readTopics()));
}

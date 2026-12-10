import { Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import { readWeekLoad } from './week-load.service';

// @FollowsBlueprint controller-guarded-router
export function buildWeekLoadRouter() {
  return new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json(await readWeekLoad(new Date())));
}

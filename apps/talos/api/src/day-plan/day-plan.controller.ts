import { Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import { readDayPlan } from './day-plan.service';

// @FollowsBlueprint controller-guarded-router
export function buildDayPlanRouter() {
  return new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json(await readDayPlan(new Date())));
}

import { Hono } from 'hono';
import { requireSession } from '../auth/session.middleware';
import { readBirthdays } from './birthdays.service';

// @FollowsBlueprint controller-guarded-router
export function buildBirthdaysRouter() {
  return new Hono()
    .use('*', requireSession)
    .get('/', async (context) => context.json(await readBirthdays(new Date())));
}

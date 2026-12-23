import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { deleteCookie, setCookie } from 'hono/cookie';
import { testClockSchema } from './test-clock.schema';
import { CLOCK_COOKIE_NAME, moveClock, refuseInvalidInput } from './test-clock.service';

const NO_CONTENT = 204;

// @FollowsBlueprint controller-public-router
export function buildTestClockRouter() {
  return new Hono()
    .put('/', zValidator('json', testClockSchema, refuseInvalidInput), (context) => {
      const moved = moveClock(context.req.valid('json').now, new Date());
      setCookie(context, CLOCK_COOKIE_NAME, moved.cookieValue, {
        path: '/',
        httpOnly: true,
        sameSite: 'Strict',
      });
      return context.json({ now: moved.now });
    })
    .delete('/', (context) => {
      deleteCookie(context, CLOCK_COOKIE_NAME, { path: '/' });
      return context.body(null, NO_CONTENT);
    });
}

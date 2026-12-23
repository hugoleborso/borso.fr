import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { testSeedSchema } from './test-seed.schema';
import { readRequestNow, refuseInvalidInput, seedMonth } from './test-seed.service';

// @FollowsBlueprint controller-public-router
export function buildTestSeedRouter() {
  return new Hono().post(
    '/',
    zValidator('json', testSeedSchema, refuseInvalidInput),
    async (context) => {
      const { now } = context.req.valid('json');
      const summary = await seedMonth(now === undefined ? readRequestNow(context) : new Date(now));
      return context.json(summary);
    },
  );
}

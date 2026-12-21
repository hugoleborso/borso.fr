import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readOptionalSession, readPlayerId } from '../accounts/player-session.middleware';
import { historyQuerySchema, statisticsParamSchema } from './history.schema';
import { readHistory, readStatistics, refuseInvalidInput } from './history.service';

// @FollowsBlueprint controller-dispatch
export function buildHistoryRouter() {
  return new Hono().get(
    '/history',
    readOptionalSession,
    zValidator('query', historyQuerySchema, refuseInvalidInput),
    async (context) => {
      const { cursor } = context.req.valid('query');
      return context.json(await readHistory(readPlayerId(context), cursor));
    },
  );
}

export function buildStatisticsRouter() {
  return new Hono().get(
    '/:code/statistics',
    readOptionalSession,
    zValidator('param', statisticsParamSchema, refuseInvalidInput),
    async (context) => {
      const { code } = context.req.valid('param');
      return context.json(await readStatistics(code, readPlayerId(context)));
    },
  );
}

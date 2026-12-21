import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readOptionalSession, requirePlayerId } from '../accounts/player-session.middleware';
import { historyQuerySchema, statisticsParamSchema } from './history.schema';
import { readHistory, readStatistics, refuseInvalidInput } from './history.service';

// @FollowsBlueprint controller-dispatch
export function buildHistoryRouter() {
  return new Hono().get(
    '/history',
    readOptionalSession,
    zValidator('query', historyQuerySchema, refuseInvalidInput),
    async (context) => {
      const playerId = requirePlayerId(context);
      const { cursor } = context.req.valid('query');
      return context.json(await readHistory(playerId, cursor));
    },
  );
}

export function buildStatisticsRouter() {
  return new Hono().get(
    '/:code/statistics',
    zValidator('param', statisticsParamSchema, refuseInvalidInput),
    async (context) => {
      const { code } = context.req.valid('param');
      return context.json(await readStatistics(code));
    },
  );
}

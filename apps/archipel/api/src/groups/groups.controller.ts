import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  readOptionalSession,
  requirePlayerId,
  writeCookies,
} from '../accounts/player-session.middleware';
import { createGroupSchema, groupParamSchema } from './groups.schema';
import {
  createGroup,
  leaveGroup,
  listMyGroups,
  readGroup,
  readLeaderboard,
  startGroupGame,
  refuseInvalidInput,
} from './groups.service';

const CREATED = 201;

// @FollowsBlueprint controller-guarded-router
export function buildGroupsRouter() {
  return new Hono()
    .use('*', readOptionalSession)
    .get('/', async (context) => {
      const playerId = requirePlayerId(context);
      return context.json({ groups: await listMyGroups(playerId) });
    })
    .post('/', zValidator('json', createGroupSchema, refuseInvalidInput), async (context) => {
      const playerId = requirePlayerId(context);
      const group = await createGroup(playerId, context.req.valid('json'), new Date());
      return context.json({ group }, CREATED);
    })
    .get('/:id', zValidator('param', groupParamSchema, refuseInvalidInput), async (context) => {
      const playerId = requirePlayerId(context);
      const { id } = context.req.valid('param');
      return context.json({ group: await readGroup(id, playerId) });
    })
    .get(
      '/:id/leaderboard',
      zValidator('param', groupParamSchema, refuseInvalidInput),
      async (context) => {
        const playerId = requirePlayerId(context);
        const { id } = context.req.valid('param');
        return context.json(await readLeaderboard(id, playerId));
      },
    )
    .post(
      '/:id/games',
      zValidator('param', groupParamSchema, refuseInvalidInput),
      async (context) => {
        const playerId = requirePlayerId(context);
        const { id } = context.req.valid('param');
        const started = await startGroupGame(id, playerId, context.req.raw.headers, new Date());
        writeCookies(context, started.cookies);
        return context.json(started.answer, CREATED);
      },
    )
    .delete(
      '/:id/members/me',
      zValidator('param', groupParamSchema, refuseInvalidInput),
      async (context) => {
        const playerId = requirePlayerId(context);
        const { id } = context.req.valid('param');
        await leaveGroup(id, playerId);
        return context.json({ hasLeft: true });
      },
    );
}

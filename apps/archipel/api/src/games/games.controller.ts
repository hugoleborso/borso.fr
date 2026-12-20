import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  changeLobbySchema,
  createGameSchema,
  joinCodeParamSchema,
  joinGameSchema,
  replayQuerySchema,
} from './games.schema';
import { readGame, readReplay, refuseInvalidInput } from './games.service';
import { changeLobby, createGame, joinGame } from './lobby.service';
import { readPlayerToken, requirePlayerToken } from './player-token.middleware';

const CREATED = 201;

// @FollowsBlueprint controller-dispatch
export function buildGamesRouter() {
  return new Hono()
    .post('/', zValidator('json', createGameSchema, refuseInvalidInput), async (context) => {
      const seated = await createGame(context.req.valid('json'), new Date());
      return context.json(seated, CREATED);
    })
    .get(
      '/:code',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        return context.json(await readGame(code, readPlayerToken(context)));
      },
    )
    .post(
      '/:code/seats',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('json', joinGameSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const seated = await joinGame(code, context.req.valid('json'), new Date());
        return context.json(seated, CREATED);
      },
    )
    .patch(
      '/:code/lobby',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('json', changeLobbySchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const answer = await changeLobby(
          code,
          requirePlayerToken(context),
          context.req.valid('json'),
          new Date(),
        );
        return context.json(answer);
      },
    )
    .get(
      '/:code/replay',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('query', replayQuerySchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const { revision } = context.req.valid('query');
        return context.json(await readReplay(code, revision));
      },
    );
}

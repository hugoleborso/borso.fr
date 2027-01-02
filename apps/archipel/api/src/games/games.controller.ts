import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import {
  readOptionalSession,
  readPlayerId,
  writeCookies,
} from '../accounts/player-session.middleware';
import {
  changeLobbySchema,
  createGameSchema,
  joinCodeParamSchema,
  joinGameSchema,
  replayQuerySchema,
} from './games.schema';
import { identifySeatHolder, readGame, readReplay, refuseInvalidInput } from './games.service';
import { changeLobby, createGame, leaveLobby } from './lobby.service';
import { joinGame, openOwnSeat } from './seat-claim.service';
import { startRematch } from './rematch.service';
import { readPlayerToken, requirePlayerToken } from './player-token.middleware';

const CREATED = 201;
const NO_CONTENT = 204;

// @FollowsBlueprint controller-dispatch
export function buildGamesRouter() {
  return new Hono()
    .post(
      '/',
      readOptionalSession,
      zValidator('json', createGameSchema, refuseInvalidInput),
      async (context) => {
        const input = context.req.valid('json');
        const now = new Date();
        const holder = await identifySeatHolder(
          readPlayerId(context),
          context.req.raw.headers,
          input.nickname,
          now,
        );
        writeCookies(context, holder.cookies);
        return context.json(await createGame(input, now, holder), CREATED);
      },
    )
    .get(
      '/:code',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        return context.json(await readGame(code, readPlayerToken(context), new Date()));
      },
    )
    .post(
      '/:code/seats',
      readOptionalSession,
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('json', joinGameSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const input = context.req.valid('json');
        const now = new Date();
        const holder = await identifySeatHolder(
          readPlayerId(context),
          context.req.raw.headers,
          input.nickname,
          now,
        );
        writeCookies(context, holder.cookies);
        return context.json(await joinGame(code, input, now, holder), CREATED);
      },
    )
    .post(
      '/:code/seats/me',
      readOptionalSession,
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        return context.json(await openOwnSeat(code, readPlayerId(context), new Date()));
      },
    )
    .delete(
      '/:code/seats/me',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        await leaveLobby(code, requirePlayerToken(context), new Date());
        return context.body(null, NO_CONTENT);
      },
    )
    .patch(
      '/:code/lobby',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      // eslint-disable-next-line borso/edit-names-what-was-seen -- only the host changes the settings and the bots, and a player changes only their own seat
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
    .post(
      '/:code/rematch',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const rematch = await startRematch(code, requirePlayerToken(context), new Date());
        return context.json(rematch, CREATED);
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

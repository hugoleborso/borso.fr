import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readPlayerToken, requirePlayerToken } from '../games/player-token.middleware';
import { advanceSchema, joinCodeParamSchema, playActionSchema } from './play.schema';
import {
  advanceGame,
  playAction,
  refuseInvalidInput,
  selectAnswerStatus,
  startGame,
} from './play.service';

// @FollowsBlueprint controller-dispatch
export function buildPlayRouter() {
  return new Hono()
    .post(
      '/:code/start',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const answer = await startGame(code, requirePlayerToken(context), new Date());
        return context.json(answer, selectAnswerStatus(answer));
      },
    )
    .post(
      '/:code/actions',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('json', playActionSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const { action, revisionSeen } = context.req.valid('json');
        const answer = await playAction(
          code,
          requirePlayerToken(context),
          action,
          revisionSeen,
          new Date(),
        );
        return context.json(answer, selectAnswerStatus(answer));
      },
    )
    .post(
      '/:code/advance',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('json', advanceSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const { revisionSeen } = context.req.valid('json');
        const answer = await advanceGame(code, readPlayerToken(context), revisionSeen, new Date());
        return context.json(answer);
      },
    );
}

import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readBearerToken } from '@borso/shared/http/bearer-token';
import { requirePlayerToken } from '../games/player-token.middleware';
import {
  advanceSchema,
  joinCodeParamSchema,
  playActionSchema,
  reactionSchema,
} from './play.schema';
import {
  advanceGame,
  playAction,
  refuseInvalidInput,
  resumeSeat,
  selectAnswerStatus,
  startGame,
} from './play.service';
import { sendReaction } from './reaction.service';

const NO_CONTENT = 204;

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
        const answer = await advanceGame(
          code,
          readBearerToken(context.req.header('authorization')),
          revisionSeen,
          new Date(),
        );
        return context.json(answer);
      },
    )
    .post(
      '/:code/resume',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        const answer = await resumeSeat(code, requirePlayerToken(context), new Date());
        return context.json(answer, selectAnswerStatus(answer));
      },
    )
    .post(
      '/:code/reactions',
      zValidator('param', joinCodeParamSchema, refuseInvalidInput),
      zValidator('json', reactionSchema, refuseInvalidInput),
      async (context) => {
        const { code } = context.req.valid('param');
        await sendReaction(
          code,
          readBearerToken(context.req.header('authorization')),
          context.req.valid('json'),
          new Date(),
        );
        return context.body(null, NO_CONTENT);
      },
    );
}

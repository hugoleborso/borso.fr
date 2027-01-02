import { zValidator } from '@hono/zod-validator';
import { type Context, Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { requireAdmin } from '../members/admin.middleware';
import {
  boardContentSchema,
  boardDecisionSchema,
  boardIdParamSchema,
  boardProposalSchema,
} from './boards.schema';
import {
  type BoardActor,
  createBoard,
  decideVersion,
  deleteBoard,
  getBoardList,
  proposeBoard,
  readRequestNow,
  refuseInvalidInput,
  saveDraft,
} from './boards.service';

const CREATED = 201;
const NO_CONTENT = 204;

function readActor(context: Context): BoardActor {
  return { memberId: getMemberId(context), now: readRequestNow(context) };
}

// @FollowsBlueprint controller-split-routers
export function buildBoardRouters() {
  const memberRouter = new Hono()
    .use('*', requireMember)
    .get('/', async (context) => context.json(await getBoardList(getMemberId(context))))
    .post('/', zValidator('json', boardContentSchema, refuseInvalidInput), async (context) => {
      const board = await createBoard(context.req.valid('json'), readActor(context));
      return context.json({ board }, CREATED);
    })
    .put(
      '/:id',
      zValidator('param', boardIdParamSchema, refuseInvalidInput),
      // eslint-disable-next-line borso/edit-names-what-was-seen -- only the author of a board saves its draft
      zValidator('json', boardContentSchema, refuseInvalidInput),
      async (context) => {
        const { id } = context.req.valid('param');
        const board = await saveDraft(id, context.req.valid('json'), readActor(context));
        return context.json({ board });
      },
    )
    .delete(
      '/:id',
      zValidator('param', boardIdParamSchema, refuseInvalidInput),
      async (context) => {
        await deleteBoard(context.req.valid('param').id, readActor(context));
        return context.body(null, NO_CONTENT);
      },
    )
    .post(
      '/:id/versions',
      zValidator('param', boardIdParamSchema, refuseInvalidInput),
      zValidator('json', boardProposalSchema, refuseInvalidInput),
      async (context) => {
        const { id } = context.req.valid('param');
        const board = await proposeBoard(id, context.req.valid('json'), readActor(context));
        return context.json({ board }, CREATED);
      },
    );

  const adminRouter = new Hono()
    .use('*', requireAdmin)
    .post(
      '/:id/decision',
      zValidator('param', boardIdParamSchema, refuseInvalidInput),
      zValidator('json', boardDecisionSchema, refuseInvalidInput),
      async (context) => {
        const { isAccepted } = context.req.valid('json');
        const versionId = context.req.valid('param').id;
        const board = await decideVersion(versionId, isAccepted, readActor(context));
        return context.json({ board });
      },
    );

  return { memberRouter, adminRouter };
}

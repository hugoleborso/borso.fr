import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { requireAdmin } from '../members/admin.middleware';
import {
  successDeclarationSchema,
  successIdParamSchema,
  successRefusalSchema,
} from './successes.schema';
import {
  declareSuccess,
  listSuccesses,
  mintProofAddress,
  readRequestNow,
  refuseInvalidInput,
  refuseSuccess,
} from './successes.service';

const CREATED = 201;
const FOUND = 302;
const PROOF_CACHE_CONTROL = 'private, no-store';

// @FollowsBlueprint controller-split-routers
export function buildSuccessRouters() {
  const memberRouter = new Hono()
    .use('*', requireMember)
    .get('/', async (context) => {
      const successes = await listSuccesses({
        viewerId: getMemberId(context),
        now: readRequestNow(context),
      });
      return context.json({ successes });
    })
    .post(
      '/',
      zValidator('json', successDeclarationSchema, refuseInvalidInput),
      async (context) => {
        const success = await declareSuccess(context.req.valid('json'), {
          viewerId: getMemberId(context),
          now: readRequestNow(context),
        });
        return context.json({ success }, CREATED);
      },
    )
    .get(
      '/:id/proof',
      zValidator('param', successIdParamSchema, refuseInvalidInput),
      async (context) => {
        const address = await mintProofAddress(context.req.valid('param').id, getMemberId(context));
        context.header('cache-control', PROOF_CACHE_CONTROL);
        return context.redirect(address, FOUND);
      },
    );

  const adminRouter = new Hono().post(
    '/:id/refusal',
    requireAdmin,
    zValidator('param', successIdParamSchema, refuseInvalidInput),
    zValidator('json', successRefusalSchema, refuseInvalidInput),
    async (context) => {
      const { reason } = context.req.valid('json');
      const success = await refuseSuccess(context.req.valid('param').id, reason, {
        viewerId: getMemberId(context),
        now: readRequestNow(context),
      });
      return context.json({ success });
    },
  );

  return { memberRouter, adminRouter };
}

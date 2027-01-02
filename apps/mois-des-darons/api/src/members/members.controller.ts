import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId } from '../accounts/member-session.middleware';
import { requireAdmin } from './admin.middleware';
import { givePassword } from './member-password.service';
import { adminChangeSchema } from './members.schema';
import { changeAdminRight, listTeam, readRequestNow, refuseInvalidInput } from './members.service';

const PASSWORD_CACHE_CONTROL = 'private, no-store';

// @FollowsBlueprint controller-guarded-router
export function buildMembersRouter() {
  return new Hono()
    .use('*', requireAdmin)
    .get('/', async (context) => context.json({ members: await listTeam() }))
    .put(
      '/:id/admin',
      // eslint-disable-next-line borso/edit-names-what-was-seen -- a switch, so the value written says which one was seen
      zValidator('json', adminChangeSchema, refuseInvalidInput),
      async (context) => {
        const member = await changeAdminRight({
          actorId: getMemberId(context),
          memberId: context.req.param('id'),
          isAdmin: context.req.valid('json').isAdmin,
          now: readRequestNow(context),
        });
        return context.json({ member });
      },
    )
    .post('/:id/password', async (context) => {
      const password = await givePassword(context.req.param('id'), readRequestNow(context));
      context.header('cache-control', PASSWORD_CACHE_CONTROL);
      return context.json({ password });
    });
}

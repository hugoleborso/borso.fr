import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { getMemberId, requireMember } from '../accounts/member-session.middleware';
import { requireAdmin } from '../members/admin.middleware';
import { pushSubscriptionInputSchema, pushSubscriptionRemovalSchema } from './notifications.schema';
import {
  readRequestNow,
  readVapidPublicKey,
  refuseInvalidInput,
  subscribeDevice,
  unsubscribeDevice,
} from './notifications.service';

const NO_CONTENT = 204;

// @FollowsBlueprint controller-split-routers
export function buildNotificationRouters() {
  const memberRouter = new Hono().delete(
    '/subscription',
    requireMember,
    zValidator('json', pushSubscriptionRemovalSchema, refuseInvalidInput),
    async (context) => {
      await unsubscribeDevice(context.req.valid('json').endpoint, getMemberId(context));
      return context.body(null, NO_CONTENT);
    },
  );

  const adminRouter = new Hono()
    .use('*', requireAdmin)
    .get('/public-key', async (context) => context.json({ publicKey: await readVapidPublicKey() }))
    .put(
      '/subscription',
      // eslint-disable-next-line borso/edit-names-what-was-seen -- only the device itself writes its subscription
      zValidator('json', pushSubscriptionInputSchema, refuseInvalidInput),
      async (context) => {
        await subscribeDevice(context.req.valid('json'), {
          memberId: getMemberId(context),
          now: readRequestNow(context),
        });
        return context.body(null, NO_CONTENT);
      },
    );

  return { memberRouter, adminRouter };
}

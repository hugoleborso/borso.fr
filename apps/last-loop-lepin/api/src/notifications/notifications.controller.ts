import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { readSessionAccount, rejectForeignOrigin } from '../auth/auth.middleware';
import {
  deviceIdParamSchema,
  deviceQuerySchema,
  followedEditionParamSchema,
  followParamSchema,
  pushSubscriptionInputSchema,
} from './notifications.schema';
import {
  answerInvalidInput,
  followRunner,
  findDeviceSubscription,
  listFollowedRunners,
  readVapidPublicKey,
  subscribeDevice,
  unfollowRunner,
  unsubscribeDevice,
} from './notifications.service';

// @FollowsBlueprint controller-public-router
const notificationsRouter = new Hono()
  .get('/push/public-key', async (context) => {
    const publicKey = await readVapidPublicKey();
    return context.json({ publicKey });
  })
  .get(
    '/push/subscriptions/:deviceId',
    zValidator('param', deviceIdParamSchema, answerInvalidInput),
    async (context) => {
      const subscription = await findDeviceSubscription(context.req.valid('param').deviceId);
      return context.json({ subscription });
    },
  )
  .put(
    '/push/subscriptions/:deviceId',
    rejectForeignOrigin,
    zValidator('param', deviceIdParamSchema, answerInvalidInput),
    // eslint-disable-next-line borso/edit-names-what-was-seen -- only the device itself writes its subscription
    zValidator('json', pushSubscriptionInputSchema, answerInvalidInput),
    async (context) => {
      const account = await readSessionAccount(context);
      const subscription = await subscribeDevice(
        context.req.valid('param').deviceId,
        context.req.valid('json'),
        { accountId: account?.id ?? null, now: new Date() },
      );
      return context.json({ subscription });
    },
  )
  .delete(
    '/push/subscriptions/:deviceId',
    rejectForeignOrigin,
    zValidator('param', deviceIdParamSchema, answerInvalidInput),
    async (context) => {
      await unsubscribeDevice(context.req.valid('param').deviceId);
      return context.json({ subscription: null });
    },
  )
  .get(
    '/follows/:edition',
    zValidator('param', followedEditionParamSchema, answerInvalidInput),
    zValidator('query', deviceQuerySchema, answerInvalidInput),
    async (context) => {
      const runnerSlugs = await listFollowedRunners(
        context.req.valid('param').edition,
        context.req.valid('query').deviceId,
      );
      return context.json({ runnerSlugs });
    },
  )
  .put(
    '/follows/:edition/:runner',
    rejectForeignOrigin,
    zValidator('param', followParamSchema, answerInvalidInput),
    zValidator('query', deviceQuerySchema, answerInvalidInput),
    async (context) => {
      const { edition, runner } = context.req.valid('param');
      const runnerSlugs = await followRunner(
        { editionSlug: edition, runnerSlug: runner, deviceId: context.req.valid('query').deviceId },
        new Date(),
      );
      return context.json({ runnerSlugs });
    },
  )
  .delete(
    '/follows/:edition/:runner',
    rejectForeignOrigin,
    zValidator('param', followParamSchema, answerInvalidInput),
    zValidator('query', deviceQuerySchema, answerInvalidInput),
    async (context) => {
      const { edition, runner } = context.req.valid('param');
      const runnerSlugs = await unfollowRunner({
        editionSlug: edition,
        runnerSlug: runner,
        deviceId: context.req.valid('query').deviceId,
      });
      return context.json({ runnerSlugs });
    },
  );

export { notificationsRouter };

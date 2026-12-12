import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import { editionSlugInputSchema, requestIdParamSchema } from './registration.schema';
import {
  answerInvalidInput,
  answerRegistrationError,
  listRegistrations,
  markRegistrationPaid,
  markRegistrationRefunded,
  markRegistrationWithdrawn,
} from './admin-registration.service';

// @FollowsBlueprint controller-guarded-router
const adminRegistrationRouter = new Hono()
  .use('*', requireOrganiser)
  .get('/', zValidator('query', editionSlugInputSchema, answerInvalidInput), async (context) => {
    const registrations = await listRegistrations(
      context.req.valid('query').editionSlug,
      new Date(),
    );
    return context.json({ registrations });
  })
  .post(
    '/:id/paid',
    zValidator('param', requestIdParamSchema, answerInvalidInput),
    async (context) => {
      try {
        const registration = await markRegistrationPaid(
          context.req.valid('param').id,
          context.get('accountId'),
          new Date(),
        );
        return context.json({ registration });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/:id/refunded',
    zValidator('param', requestIdParamSchema, answerInvalidInput),
    async (context) => {
      try {
        const registration = await markRegistrationRefunded(
          context.req.valid('param').id,
          context.get('accountId'),
          new Date(),
        );
        return context.json({ registration });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  )
  .post(
    '/:id/withdrawn',
    zValidator('param', requestIdParamSchema, answerInvalidInput),
    async (context) => {
      try {
        const registration = await markRegistrationWithdrawn(
          context.req.valid('param').id,
          new Date(),
        );
        return context.json({ registration });
      } catch (error) {
        const refusal = answerRegistrationError(error);
        return context.json(refusal.body, refusal.status);
      }
    },
  );

export { adminRegistrationRouter };

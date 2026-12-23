import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from './auth.middleware';
import { passwordResetInputSchema } from './auth.schema';
import { answerInvalidInput } from './auth.service';
import { PasswordAccountNotFoundError, resetPassword } from './password-account.service';

// @FollowsBlueprint controller-guarded-router
const adminPasswordAccountRouter = new Hono()
  .use('*', requireOrganiser)
  .post(
    '/reset',
    zValidator('json', passwordResetInputSchema, answerInvalidInput),
    async (context) => {
      try {
        await resetPassword(context.req.valid('json'));
        return context.json({ ok: true });
      } catch (error) {
        if (error instanceof PasswordAccountNotFoundError) {
          return context.json({ error: 'password-account-not-found' }, 404);
        }
        throw error;
      }
    },
  );

export { adminPasswordAccountRouter };

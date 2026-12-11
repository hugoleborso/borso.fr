import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import { editionSettingsInputSchema } from './edition-settings.schema';
import {
  answerInvalidInput,
  EditionNotFoundError,
  getEditionSettingsOfExistingEdition,
  getPublicRegistrationSettings,
  replaceEditionSettings,
} from './edition-settings.service';

// @FollowsBlueprint controller-public-router
const editionRegistrationRouter = new Hono().get('/:slug/registration', async (context) => {
  try {
    const registration = await getPublicRegistrationSettings(context.req.param('slug'));
    return context.json({ registration });
  } catch (error) {
    if (error instanceof EditionNotFoundError) return context.json({ error: error.message }, 404);
    throw error;
  }
});

// @FollowsBlueprint controller-guarded-router
const adminEditionSettingsRouter = new Hono()
  .use('*', requireOrganiser)
  .get('/:slug/settings', async (context) => {
    try {
      const settings = await getEditionSettingsOfExistingEdition(context.req.param('slug'));
      return context.json({ settings });
    } catch (error) {
      if (error instanceof EditionNotFoundError) return context.json({ error: error.message }, 404);
      throw error;
    }
  })
  .put(
    '/:slug/settings',
    zValidator('json', editionSettingsInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const settings = await replaceEditionSettings(
          context.req.param('slug'),
          context.req.valid('json'),
          context.get('accountId'),
          new Date(),
        );
        return context.json({ settings });
      } catch (error) {
        if (error instanceof EditionNotFoundError) {
          return context.json({ error: error.message }, 404);
        }
        throw error;
      }
    },
  );

export { adminEditionSettingsRouter, editionRegistrationRouter };

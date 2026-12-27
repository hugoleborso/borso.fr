import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import { updateEditionSettingsInputSchema } from './edition-settings.schema';
import {
  answerInvalidInput,
  EDITION_PART_CHANGED_ERROR,
  EditionNotFoundError,
  getEditionSettingsOfExistingEdition,
  replaceEditionSettings,
  SettingsPartChangedError,
} from './edition-settings.service';

// @FollowsBlueprint controller-guarded-router
const adminEditionSettingsRouter = new Hono()
  .use('*', requireOrganiser)
  .get('/:slug/settings', async (context) => {
    try {
      const settings = await getEditionSettingsOfExistingEdition(context.req.param('slug'));
      return context.json({ settings });
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  })
  .put(
    '/:slug/settings',
    zValidator('json', updateEditionSettingsInputSchema, answerInvalidInput),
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
          return context.json({ error: 'edition-not-found' }, 404);
        }
        if (error instanceof SettingsPartChangedError) {
          return context.json(
            { error: EDITION_PART_CHANGED_ERROR, changed: error.changed, current: error.current },
            409,
          );
        }
        throw error;
      }
    },
  );

export { adminEditionSettingsRouter };

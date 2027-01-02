import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import {
  createEditionInputSchema,
  editionStatusUpdateSchema,
  updateEditionInputSchema,
} from './edition.schema';
import { removeSetupEdition } from './edition-removal.service';
import {
  createEditionFromInput,
  EditionAlreadyExistsError,
  EditionNotFoundError,
  EditionNotInSetupError,
  EditionPartChangedError,
  EditionScheduleInvertedError,
  EDITION_ENDS_BEFORE_START_REASON,
  EDITION_PART_CHANGED_ERROR,
  getAllEditions,
  getCurrentEdition,
  getCurrentEditionOnceWritten,
  getEdition,
  getEditionOrNull,
  GpxParseError,
  replaceEditionFromInput,
  SunCalculationError,
  transitionEditionStatus,
  answerInvalidInput,
} from './edition.service';

// @FollowsBlueprint controller-public-router
const editionRouter = new Hono()
  .get('/', async (context) => {
    const editions = await getAllEditions();
    return context.json({ editions });
  })
  .get('/current', async (context) => {
    const edition = await getCurrentEdition();
    return context.json({ edition });
  })
  .get('/:slug', async (context) => {
    try {
      const edition = await getEdition(context.req.param('slug'));
      return context.json({ edition });
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  })
  .get('/:slug/state', async (context) => {
    const edition = await getEditionOrNull(context.req.param('slug'));
    if (edition === null) return context.json({ error: 'edition-not-found' }, 404);
    return context.json({ edition });
  });

// @FollowsBlueprint controller-guarded-router
const adminEditionRouter = new Hono()
  .use('*', requireOrganiser)
  .post('/', zValidator('json', createEditionInputSchema, answerInvalidInput), async (context) => {
    try {
      const edition = await createEditionFromInput(context.req.valid('json'));
      const currentEdition = await getCurrentEditionOnceWritten(edition.slug, edition);
      return context.json({ edition, currentEdition }, 201);
    } catch (error) {
      if (error instanceof EditionAlreadyExistsError)
        return context.json({ error: 'edition-already-exists' }, 409);
      if (error instanceof EditionScheduleInvertedError)
        return context.json(
          { error: error.message, reason: EDITION_ENDS_BEFORE_START_REASON },
          400,
        );
      if (error instanceof GpxParseError)
        return context.json({ error: 'gpx-unreadable', detail: error.message }, 400);
      if (error instanceof SunCalculationError)
        return context.json({ error: 'sun-calculation-failed', detail: error.message }, 400);
      throw error;
    }
  })
  .put(
    '/:slug',
    zValidator('json', updateEditionInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const slug = context.req.param('slug');
        const edition = await replaceEditionFromInput(slug, context.req.valid('json'));
        const currentEdition = await getCurrentEditionOnceWritten(slug, edition);
        return context.json({ edition, currentEdition });
      } catch (error) {
        if (error instanceof EditionNotFoundError)
          return context.json({ error: 'edition-not-found' }, 404);
        if (error instanceof EditionNotInSetupError)
          return context.json({ error: 'edition-already-started' }, 409);
        if (error instanceof EditionPartChangedError)
          return context.json(
            { error: EDITION_PART_CHANGED_ERROR, parts: error.parts, current: error.current },
            409,
          );
        if (error instanceof EditionScheduleInvertedError)
          return context.json(
            {
              error: error.message,
              reason: EDITION_ENDS_BEFORE_START_REASON,
              current: error.current,
            },
            400,
          );
        if (error instanceof GpxParseError)
          return context.json({ error: 'gpx-unreadable', detail: error.message }, 400);
        if (error instanceof SunCalculationError)
          return context.json({ error: 'sun-calculation-failed', detail: error.message }, 400);
        throw error;
      }
    },
  )
  .delete('/:slug', async (context) => {
    const slug = context.req.param('slug');
    try {
      await removeSetupEdition(slug);
      const currentEdition = await getCurrentEditionOnceWritten(slug, null);
      return context.json({ slug, deleted: true, currentEdition });
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      if (error instanceof EditionNotInSetupError)
        return context.json({ error: 'edition-already-started' }, 409);
      throw error;
    }
  })
  .put(
    '/:slug/status',
    // eslint-disable-next-line borso/edit-names-what-was-seen -- the target status names the one it leaves, which STATUS_BEFORE compares with the stored one
    zValidator('json', editionStatusUpdateSchema, answerInvalidInput),
    async (context) => {
      const slug = context.req.param('slug');
      const { status } = context.req.valid('json');
      try {
        const edition = await transitionEditionStatus(slug, status);
        const currentEdition = await getCurrentEditionOnceWritten(slug, edition);
        return context.json({ slug, status, currentEdition });
      } catch (error) {
        if (error instanceof EditionNotFoundError)
          return context.json({ error: 'edition-not-found' }, 404);
        if (error instanceof EditionPartChangedError)
          return context.json(
            { error: EDITION_PART_CHANGED_ERROR, parts: error.parts, current: error.current },
            409,
          );
        throw error;
      }
    },
  );

export { adminEditionRouter, editionRouter };

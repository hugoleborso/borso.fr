import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import {
  editionPassagesParamSchema,
  passageKeySchema,
  recordPassageInputSchema,
} from './passage.schema';
import {
  answerInvalidInput,
  deletePassage,
  EditionNotFoundError,
  listEditionPassages,
  PassageConflictError,
  PassageNotFoundError,
  PassageRejectedError,
  recordAdminPassage,
} from './passage.service';

// @FollowsBlueprint controller-public-router
const passageRouter = new Hono().get(
  '/editions/:editionSlug/passages',
  zValidator('param', editionPassagesParamSchema, answerInvalidInput),
  async (context) => {
    try {
      const passages = await listEditionPassages(context.req.valid('param').editionSlug);
      return context.json({ passages });
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      throw error;
    }
  },
);

// @FollowsBlueprint controller-guarded-router
const adminPassageRouter = new Hono()
  .use('*', requireOrganiser)
  .post(
    '/passages',
    zValidator('json', recordPassageInputSchema, answerInvalidInput),
    async (context) => {
      try {
        const passage = await recordAdminPassage(
          context.req.valid('json'),
          context.get('accountId'),
          new Date(),
        );
        return context.json({ passage }, 201);
      } catch (error) {
        if (error instanceof PassageRejectedError)
          return context.json({ error: error.reason }, 400);
        if (error instanceof PassageConflictError) {
          return context.json({ error: 'already-passed' }, 409);
        }
        if (error instanceof EditionNotFoundError) {
          return context.json({ error: 'edition-not-found' }, 404);
        }
        throw error;
      }
    },
  )
  .delete(
    '/passages',
    zValidator('json', passageKeySchema, answerInvalidInput),
    async (context) => {
      try {
        await deletePassage(context.req.valid('json'));
        return context.json({ passage: null });
      } catch (error) {
        if (error instanceof PassageNotFoundError) {
          return context.json({ error: 'passage-not-found' }, 404);
        }
        throw error;
      }
    },
  );

export { adminPassageRouter, passageRouter };

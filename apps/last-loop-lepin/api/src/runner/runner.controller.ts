import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { requireOrganiser } from '../auth/auth.middleware';
import { createRunnerInputSchema } from './runner.schema';
import {
  BIB_TAKEN_REASON,
  createRunnerAsDto,
  EditionNotFoundError,
  getRunnerAsDto,
  listPunchesForRunner,
  listRunnersAsDto,
  RunnerAlreadyExistsError,
  RunnerBibTakenError,
  RunnerNotFoundError,
  answerInvalidInput,
} from './runner.service';

// @FollowsBlueprint controller-public-router
const runnerRouter = new Hono()
  .get('/editions/:editionSlug/runners', async (context) => {
    const runners = await listRunnersAsDto(context.req.param('editionSlug'));
    return context.json({ runners });
  })
  .get('/editions/:editionSlug/runners/:runnerSlug', async (context) => {
    try {
      const runner = await getRunnerAsDto(
        context.req.param('editionSlug'),
        context.req.param('runnerSlug'),
      );
      return context.json({ runner });
    } catch (error) {
      if (error instanceof RunnerNotFoundError)
        return context.json({ error: 'runner-not-found' }, 404);
      throw error;
    }
  })
  .get('/editions/:editionSlug/runners/:runnerSlug/punches', async (context) => {
    const punches = await listPunchesForRunner(
      context.req.param('editionSlug'),
      context.req.param('runnerSlug'),
    );
    return context.json({ punches });
  });

// @FollowsBlueprint controller-guarded-router
const adminRunnerRouter = new Hono()
  .use('*', requireOrganiser)
  .post('/', zValidator('json', createRunnerInputSchema, answerInvalidInput), async (context) => {
    try {
      const runner = await createRunnerAsDto(context.req.valid('json'));
      return context.json({ runner }, 201);
    } catch (error) {
      if (error instanceof EditionNotFoundError)
        return context.json({ error: 'edition-not-found' }, 404);
      if (error instanceof RunnerAlreadyExistsError)
        return context.json({ error: error.message, reason: 'slug-taken' }, 409);
      if (error instanceof RunnerBibTakenError)
        return context.json({ error: error.message, reason: BIB_TAKEN_REASON }, 409);
      throw error;
    }
  });

export { adminRunnerRouter, runnerRouter };

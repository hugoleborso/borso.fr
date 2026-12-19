import { zValidator } from '@hono/zod-validator';
import { Hono } from 'hono';
import { answerSignedIn } from '../auth/auth.middleware';
import { applySeedFixture, answerInvalidInput, signInWithoutGoogle } from './test-seed.service';
import { seedFixtureSchema, testSignInInputSchema } from './test-seed.schema';

// @FollowsBlueprint controller-public-router
const testSeedRouter = new Hono()
  .post('/seed', zValidator('query', seedFixtureSchema, answerInvalidInput), async (context) => {
    const { fixture } = context.req.valid('query');
    const seeded = await applySeedFixture(fixture, new Date());
    return context.json({
      fixture: seeded.fixture,
      edition: seeded.editionSlug,
      runners: seeded.runnerCount,
    });
  })
  .post(
    '/sign-in',
    zValidator('json', testSignInInputSchema, answerInvalidInput),
    async (context) => {
      const signIn = await signInWithoutGoogle(context.req.valid('json'), new Date());
      return answerSignedIn(context, signIn);
    },
  );

export { testSeedRouter };

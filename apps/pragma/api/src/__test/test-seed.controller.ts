import { Hono } from 'hono';
import { buildFakeSpotifyRouter } from './fake-spotify.controller';
import {
  answerFixtureFeedRequest,
  isPracticeTodayRequested,
  probeProductionBoundary,
  resetRateLimits,
  seedPreviewFixture,
} from './test-seed.service';
import { seedTodayPractice } from './test-seed-edge-cases.service';

const PLAIN_TEXT_CONTENT_TYPE = 'text/plain; charset=utf-8';

function waitFor(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

// @FollowsBlueprint controller-dispatch
export function buildTestSeedRouter() {
  return new Hono()
    .route('/spotify', buildFakeSpotifyRouter())
    .post('/seed', async (context) => {
      const now = new Date();
      const summary = await seedPreviewFixture(now, new URL(context.req.url).origin);
      const isPracticeToday = isPracticeTodayRequested(context.req.query('practice'));
      if (isPracticeToday) await seedTodayPractice(now);
      return context.json(summary);
    })
    .get('/production-boundary', async (context) => {
      return context.json({ productionBoundary: await probeProductionBoundary() });
    })
    .get('/calendar-feeds/:fileName', async (context) => {
      const answer = answerFixtureFeedRequest(context.req.param('fileName'), new Date());
      await waitFor(answer.delayMs);
      return new Response(answer.body, {
        status: answer.status,
        headers: { 'content-type': PLAIN_TEXT_CONTENT_TYPE },
      });
    })
    .post('/rate-limits/reset', async (context) => {
      await resetRateLimits();
      return context.json({ ok: true });
    });
}

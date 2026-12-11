import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { testSeedRouter } from './__test/test-seed.controller';
import { authRouter } from './auth/auth.controller';
import { adminEditionRouter, editionRouter } from './edition/edition.controller';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { answerUnhandledError } from './helpers/observability/unhandled-error.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';
import { mediaRouter } from './media/media.controller';
import { adminPunchRouter } from './punch/punch.controller';
import { selfPunchRouter } from './punch/self-punch.controller';
import { rankingRouter } from './ranking/ranking.controller';
import { adminRunnerRouter, runnerRouter } from './runner/runner.controller';

const TEST_SEED_FLAG = 'ALLOW_TEST_SEED';
const TEST_SEED_FLAG_ON = '1';

// @FollowsBlueprint api-composition-root
function buildAppRouter() {
  return new Hono()
    .use('*', traceRequests)
    .use('*', recordWideEvents)
    .use('*', cors())
    .onError(answerUnhandledError)
    .get('/api/health', (context) => context.json({ ok: true }))
    .route('/api/editions', editionRouter)
    .route('/api', runnerRouter)
    .route('/api', rankingRouter)
    .route('/api', selfPunchRouter)
    .route('/api/auth', authRouter)
    .route('/api/admin/editions', adminEditionRouter)
    .route('/api/admin/runners', adminRunnerRouter)
    .route('/api/admin', adminPunchRouter)
    .route('/api/admin/media', mediaRouter);
}

export type AppType = ReturnType<typeof buildAppRouter>;

export type TestSeedRouterType = typeof testSeedRouter;

export function createApp(): AppType {
  const app = buildAppRouter();
  const isTestSeedEnabled = process.env[TEST_SEED_FLAG] === TEST_SEED_FLAG_ON;
  if (isTestSeedEnabled) {
    app.route('/api/__test', testSeedRouter);
  }
  return app;
}

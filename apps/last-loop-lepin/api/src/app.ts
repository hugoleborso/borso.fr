import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { testSeedRouter } from './__test/test-seed.controller';
import { authRouter } from './auth/auth.controller';
import { adminPasswordAccountRouter } from './auth/password-account.controller';
import { adminEditionSettingsRouter } from './edition/edition-settings.controller';
import { adminEditionRouter, editionRouter } from './edition/edition.controller';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { answerUnhandledError } from './helpers/observability/unhandled-error.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';
import { mediaRouter } from './media/media.controller';
import { notificationsRouter } from './notifications/notifications.controller';
import { adminPassageRouter, passageRouter } from './passage/passage.controller';
import { adminPunchRouter } from './punch/punch.controller';
import { selfPunchRouter } from './punch/self-punch.controller';
import { rankingRouter } from './ranking/ranking.controller';
import { adminRegistrationRouter } from './registration/admin-registration.controller';
import {
  editionRegistrationRouter,
  registrationRouter,
} from './registration/registration.controller';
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
    .route('/api/editions', editionRegistrationRouter)
    .route('/api', runnerRouter)
    .route('/api', rankingRouter)
    .route('/api', selfPunchRouter)
    .route('/api', registrationRouter)
    .route('/api', notificationsRouter)
    .route('/api', passageRouter)
    .route('/api/auth', authRouter)
    .route('/api/admin/editions', adminEditionRouter)
    .route('/api/admin/editions', adminEditionSettingsRouter)
    .route('/api/admin/registrations', adminRegistrationRouter)
    .route('/api/admin/runners', adminRunnerRouter)
    .route('/api/admin', adminPunchRouter)
    .route('/api/admin', adminPassageRouter)
    .route('/api/admin/media', mediaRouter)
    .route('/api/admin/password-accounts', adminPasswordAccountRouter);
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

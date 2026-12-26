import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { buildTestClockRouter } from './__test/test-clock.controller';
import { buildTestSeedRouter } from './__test/test-seed.controller';
import { buildAccountsRouter } from './accounts/accounts.controller';
import { buildBoardRouters } from './boards/boards.controller';
import { isTestClockAllowed } from './helpers/clock/request-clock.environment';
import { selectErrorResponse, translateUnreadableBody } from './helpers/errors/error-response.core';
import { selectAllowedOrigin } from './helpers/http/allowed-origin.core';
import { readSiteOrigin } from './helpers/http/site-origin.environment';
import { reportUnexpectedFailure } from './helpers/observability/error-reporting.adapter';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';
import { buildMcpRouter } from './mcp/mcp.controller';
import { buildMeRouter } from './me/me.controller';
import { buildMembersRouter } from './members/members.controller';
import { buildNotificationRouters } from './notifications/notifications.controller';
import { buildOAuthRouters } from './oauth/oauth.controller';
import { buildPhotosRouter, buildPortraitsRouter } from './photos/photos.controller';
import { buildStandingsRouter } from './standings/standings.controller';
import { buildSuccessRouters } from './successes/successes.controller';
import { buildTasksRouter } from './tasks/tasks.controller';
import { buildTaskAdminRouter } from './tasks/votes.controller';

// @FollowsBlueprint api-composition-root-with-one-error-translation
function buildAppRouter(readAssistantNow: () => Date) {
  const successRouters = buildSuccessRouters();
  const boardRouters = buildBoardRouters();
  const notificationRouters = buildNotificationRouters();
  const oauthRouters = buildOAuthRouters();
  return new Hono()
    .use('*', traceRequests)
    .use('*', recordWideEvents)
    .use(
      '*',
      cors({
        origin: (requestOrigin) => selectAllowedOrigin(requestOrigin, readSiteOrigin()),
        credentials: true,
      }),
    )
    .onError((thrown, context) => {
      const failure = translateUnreadableBody(thrown);
      reportUnexpectedFailure(failure);
      const answer = selectErrorResponse(failure);
      return context.json(answer.body, answer.status);
    })
    .get('/api/health', (context) => context.json({ ok: true }))
    .route('/api/accounts', buildAccountsRouter())
    .route('/api/me', buildMeRouter())
    .route('/api/photos', buildPhotosRouter())
    .route('/api/members', buildPortraitsRouter())
    .route('/api/members', buildMembersRouter())
    .route('/api/notifications', notificationRouters.memberRouter)
    .route('/api/notifications', notificationRouters.adminRouter)
    .route('/api/tasks', buildTasksRouter())
    .route('/api/tasks', buildTaskAdminRouter())
    .route('/api/successes', successRouters.adminRouter)
    .route('/api/successes', successRouters.memberRouter)
    .route('/api/standings', buildStandingsRouter())
    .route('/api/boards', boardRouters.memberRouter)
    .route('/api/board-versions', boardRouters.adminRouter)
    .route('/api/oauth', oauthRouters.consentRouter)
    .route('/api/assistant-grants', oauthRouters.grantsRouter)
    .route('/mcp', buildMcpRouter(readAssistantNow))
    .route('/oauth', oauthRouters.authorizationRouter)
    .route('/.well-known', oauthRouters.discoveryRouter);
}

export type AppRouter = ReturnType<typeof buildAppRouter>;

export function createApp(readAssistantNow: () => Date = () => new Date()): Hono {
  const app = buildAppRouter(readAssistantNow);
  const hasTestRoutes = isTestClockAllowed();
  if (hasTestRoutes) {
    app.route('/api/__test/clock', buildTestClockRouter());
    app.route('/api/__test/seed', buildTestSeedRouter());
  }
  return app;
}

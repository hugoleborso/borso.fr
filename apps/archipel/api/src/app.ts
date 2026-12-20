import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { buildAccountsRouter } from './accounts/accounts.controller';
import { buildConfigRouter } from './config/config.controller';
import { buildGamesRouter } from './games/games.controller';
import { buildGroupsRouter } from './groups/groups.controller';
import { buildHistoryRouter } from './history/history.controller';
import { selectErrorResponse } from './helpers/errors/error-response.core';
import { reportUnexpectedFailure } from './helpers/observability/error-reporting.adapter';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';
import { buildPlayRouter } from './play/play.controller';

// @FollowsBlueprint api-composition-root-with-one-error-translation
function buildAppRouter() {
  return new Hono()
    .use('*', traceRequests)
    .use('*', recordWideEvents)
    .use('*', cors())
    .onError((failure, context) => {
      reportUnexpectedFailure(failure);
      const answer = selectErrorResponse(failure);
      return context.json(answer.body, answer.status);
    })
    .get('/api/health', (context) => context.json({ ok: true }))
    .route('/api/config', buildConfigRouter())
    .route('/api/games', buildGamesRouter())
    .route('/api/games', buildPlayRouter())
    .route('/api/accounts', buildAccountsRouter())
    .route('/api/me', buildHistoryRouter())
    .route('/api/groups', buildGroupsRouter());
}

export function createApp(): Hono {
  return buildAppRouter();
}

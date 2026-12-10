import { TODO_LISTS } from '@domain/todo-list.core';
import { Hono } from 'hono';
import { buildAgentRouter } from './agent/agent.controller';
import { type BuildAuthRouterOptions, buildAuthRouter } from './auth/auth.controller';
import { buildCommitmentsRouter } from './commitments/commitments.controller';
import { buildDayPlanRouter } from './day-plan/day-plan.controller';
import { buildDraftsRouter } from './drafts/drafts.controller';
import { buildFocusRouter } from './focus/focus.controller';
import { buildFreshnessRouter } from './freshness/freshness.controller';
import { buildGraphRouter } from './graph/graph.controller';
import { isReportableFailure, selectErrorResponse } from './helpers/errors/error-response.core';
import { reportUnhandledError } from './helpers/observability/error-reporting.adapter';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';
import { buildHistoryRouter } from './history/history.controller';
import { type BuildMcpRouterOptions, buildMcpRouter } from './mcp/mcp.controller';
import { buildMessagesRouter } from './messages/messages.controller';
import { buildNotifyRouter } from './notify/notify.controller';
import { type BuildOAuthRoutersOptions, buildOAuthRouters } from './oauth/oauth.controller';
import { buildPagesRouter } from './pages/pages.controller';
import { buildProposalsRouter } from './proposals/proposals.controller';
import { buildPushRouter } from './push/push.controller';
import { buildRecurringTasksRouter } from './recurring-tasks/recurring-tasks.controller';
import { buildBirthdaysRouter } from './birthdays/birthdays.controller';
import { buildRoutineRouter } from './routine/routine.controller';
import { buildSearchRouter } from './search/search.controller';
import { buildTodayRouter } from './today/today.controller';
import { buildTodosRouter } from './todos/todos.controller';
import { buildTopicsRouter } from './topics/topics.controller';
import { buildWeekLoadRouter } from './week-load/week-load.controller';

export interface CreateAppOptions {
  readonly auth?: BuildAuthRouterOptions;
  readonly oauth?: BuildOAuthRoutersOptions;
  readonly mcp?: BuildMcpRouterOptions;
}

// @FollowsBlueprint api-composition-root-with-one-error-translation
function buildAppRouter(options: CreateAppOptions = {}) {
  const { sessionRouter, ceremonyRouter, passkeysRouter } = buildAuthRouter(options.auth);
  const { discoveryRouter, authorizationRouter, consentRouter, grantsRouter } = buildOAuthRouters(
    options.oauth,
  );
  return new Hono()
    .use('*', traceRequests)
    .use('*', recordWideEvents)
    .onError(async (failure, context) => {
      const isWorthReporting = isReportableFailure(failure);
      if (isWorthReporting) await reportUnhandledError(failure);
      const answer = selectErrorResponse(failure);
      return context.json(answer.body, answer.status);
    })
    .get('/api/health', (context) => context.json({ ok: true }))
    .route('/api/session', sessionRouter)
    .route('/api/auth', ceremonyRouter)
    .route('/api/auth/passkeys', passkeysRouter)
    .route('/api/today', buildTodayRouter())
    .route('/api/day-plan', buildDayPlanRouter())
    .route('/api/week-load', buildWeekLoadRouter())
    .route('/api/topics', buildTopicsRouter())
    .route('/api/focus', buildFocusRouter())
    .route('/api/todos', buildTodosRouter(TODO_LISTS.main))
    .route('/api/work-todos', buildTodosRouter(TODO_LISTS.work))
    .route('/api/proposals', buildProposalsRouter())
    .route('/api/commitments', buildCommitmentsRouter())
    .route('/api/birthdays', buildBirthdaysRouter())
    .route('/api/recurring-tasks', buildRecurringTasksRouter())
    .route('/api/freshness', buildFreshnessRouter())
    .route('/api/drafts', buildDraftsRouter())
    .route('/api/history', buildHistoryRouter())
    .route('/api/graph', buildGraphRouter())
    .route('/api/pages', buildPagesRouter())
    .route('/api/search', buildSearchRouter())
    .route('/api/messages', buildMessagesRouter())
    .route('/api/routine', buildRoutineRouter())
    .route('/api/push', buildPushRouter())
    .route('/api/notify', buildNotifyRouter())
    .route('/api/agent', buildAgentRouter())
    .route('/api/oauth/grants', grantsRouter)
    .route('/.well-known', discoveryRouter)
    .route('/oauth', authorizationRouter)
    .route('/oauth/authorize', consentRouter)
    .route('/mcp', buildMcpRouter(options.mcp));
}

export type AppRouter = ReturnType<typeof buildAppRouter>;

export function createApp(options: CreateAppOptions = {}): Hono {
  return buildAppRouter(options);
}

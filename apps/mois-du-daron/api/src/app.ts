import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { selectErrorResponse } from './helpers/errors/error-response.core';
import { selectAllowedOrigin } from './helpers/http/allowed-origin.core';
import { readSiteOrigin } from './helpers/http/site-origin.environment';
import { reportUnexpectedFailure } from './helpers/observability/error-reporting.adapter';
import { traceRequests } from './helpers/observability/request-tracing.middleware';
import { recordWideEvents } from './helpers/observability/wide-event.middleware';

// @FollowsBlueprint api-composition-root-with-one-error-translation
function buildAppRouter() {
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
    .onError((failure, context) => {
      reportUnexpectedFailure(failure);
      const answer = selectErrorResponse(failure);
      return context.json(answer.body, answer.status);
    })
    .get('/api/health', (context) => context.json({ ok: true }));
}

export function createApp(): Hono {
  return buildAppRouter();
}

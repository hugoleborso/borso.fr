import { selectErrorReportingSettings } from './helpers/observability/error-reporting.core';
import {
  reportHandlerFailures,
  startErrorReporting,
} from './helpers/observability/error-reporting.adapter';
import { readErrorReportingInputs } from './helpers/observability/error-reporting.environment';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { runInWideEvent } from './helpers/observability/wide-event.setup';
import { selectRequestOutcome } from '@borso/shared/observability/wide-event-outcome';
import { buildSocketReply, type SocketReply } from './realtime/socket.service';
import type { SocketEvent } from './realtime/socket-route.core';

startErrorReporting(selectErrorReportingSettings(readErrorReportingInputs()));

export async function answerSocketEvent(event: SocketEvent): Promise<SocketReply> {
  return await runInWideEvent(
    { 'event.kind': 'socket', 'socket.route_key': event.requestContext.routeKey },
    async () => {
      const reply = await buildSocketReply(event);
      addWideEventFields({
        'socket.status_code': reply.statusCode,
        outcome: selectRequestOutcome(reply.statusCode),
      });
      return reply;
    },
  );
}

// @FollowsBlueprint api-lambda-entrypoint
export const handler = reportHandlerFailures(answerSocketEvent);

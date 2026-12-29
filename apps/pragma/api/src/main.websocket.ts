import { addWideEventFields } from '@borso/shared/observability/wide-event';
import { runInWideEvent } from './helpers/observability/wide-event.setup';
import { selectRequestOutcome } from '@borso/shared/observability/wide-event-outcome';
import { buildSocketReply, type SocketEvent, type SocketReply } from './realtime/realtime.service';

// @FollowsBlueprint api-lambda-entrypoint
export const handler = async (event: SocketEvent): Promise<SocketReply> =>
  await runInWideEvent(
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

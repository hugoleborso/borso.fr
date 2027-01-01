import { addWideEventFields, type RunInWideEvent } from '../observability/wide-event.adapter';
import { selectRequestOutcome } from '../observability/wide-event.core';

interface RoutedEvent {
  readonly requestContext: { readonly routeKey?: string | undefined };
}

interface StatusReply {
  readonly statusCode: number;
}

export function buildSocketAnswer<Event extends RoutedEvent, Reply extends StatusReply>(
  runInWideEvent: RunInWideEvent,
  buildSocketReply: (event: Event) => Promise<Reply>,
): (event: Event) => Promise<Reply> {
  return async (event) =>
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
}

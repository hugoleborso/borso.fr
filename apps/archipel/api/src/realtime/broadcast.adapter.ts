/**
 * @DependsOnExternal aws-apigateway-management
 */

import { z } from 'zod';
import { GONE_STATUS_CODE } from './socket-route.core';
import { countInWideEvent, measureOutboundCall } from '../helpers/observability/wide-event.adapter';

const BROADCAST_DEPENDENCY = 'broadcast';

export interface DeliveryOutcome {
  readonly isGone: boolean;
}

export interface ConnectionPoster {
  postToConnection(input: { ConnectionId: string; Data: string }): Promise<unknown>;
}

const statusCarrierSchema = z.object({
  $metadata: z.object({ httpStatusCode: z.number() }),
});

function readStatusCode(failure: unknown): number | undefined {
  const carrier = statusCarrierSchema.safeParse(failure);
  return carrier.success ? carrier.data.$metadata.httpStatusCode : undefined;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export async function postToConnection(
  poster: ConnectionPoster,
  connectionId: string,
  payload: unknown,
): Promise<DeliveryOutcome> {
  try {
    await measureOutboundCall(
      BROADCAST_DEPENDENCY,
      async () =>
        await poster.postToConnection({
          ConnectionId: connectionId,
          Data: JSON.stringify(payload),
        }),
    );
    return { isGone: false };
  } catch (error) {
    const isGone = readStatusCode(error) === GONE_STATUS_CODE;
    if (!isGone) throw error;
    countInWideEvent('broadcast.gone', 1);
    return { isGone };
  }
}

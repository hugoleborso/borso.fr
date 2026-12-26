/** @Feature live-invalidation */

import type { InferResponseType } from 'hono/client';
import { api } from '../api.client';
import { isCutByNetwork } from '../needs-network.utils';
import { noteServerSilent } from '../server-silence.store';

export type RealtimeTicketGrant = InferResponseType<typeof api.api.realtime.ticket.$get, 200>;

// @FollowsBlueprint query-module
export async function requestRealtimeTicket(): Promise<RealtimeTicketGrant | null> {
  try {
    const response = await api.api.realtime.ticket.$get();
    if (!response.ok) return null;
    return await response.json();
  } catch (error) {
    const isCut = isCutByNetwork(error);
    if (isCut) noteServerSilent();
    return null;
  }
}

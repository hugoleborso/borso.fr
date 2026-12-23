import { useSyncExternalStore } from 'react';
import { outbox } from '../../lib/api.client';
import type { OutboxSnapshot } from '../../lib/outbox.core';

// @FollowsBlueprint hook-external-store
export function useOutbox(): OutboxSnapshot {
  return useSyncExternalStore(outbox.subscribe, outbox.read, outbox.readOnServer);
}

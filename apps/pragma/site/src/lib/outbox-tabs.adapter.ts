/** @DependsOnExternal browser-broadcast-channel */

import type { OutboxStorage } from './outbox.adapter';

const CHANNEL_NAME = 'pragma-outbox';
const QUEUE_CHANGED = 'queue-changed';

export interface OutboxTabs {
  readonly join: (onQueueChanged: () => void) => void;
  readonly announce: () => void;
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export function createOutboxTabs(): OutboxTabs {
  let channel: BroadcastChannel | null = null;
  return {
    join: (onQueueChanged) => {
      if (typeof BroadcastChannel === 'undefined') return;
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.addEventListener('message', onQueueChanged);
    },
    announce: () => channel?.postMessage(QUEUE_CHANGED),
  };
}

export function announceEachWrite(
  storage: OutboxStorage,
  tabs: Pick<OutboxTabs, 'announce'>,
): OutboxStorage {
  return {
    list: storage.list,
    save: async (change) => {
      const outcome = await storage.save(change);
      const isKept = outcome.kind === 'kept';
      if (isKept) tabs.announce();
      return outcome;
    },
    remove: async (key) => {
      const isRemoved = await storage.remove(key);
      if (isRemoved) tabs.announce();
      return isRemoved;
    },
  };
}

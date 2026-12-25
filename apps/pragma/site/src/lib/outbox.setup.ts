import { outbox, outboxTabs } from './api.client';

// @FollowsBlueprint machine-singleton
export function startOutbox(): void {
  outboxTabs.join(() => void outbox.readAgain());
  void outbox.load();
  window.addEventListener('online', outbox.resume);
  window.addEventListener('offline', outbox.refresh);
}

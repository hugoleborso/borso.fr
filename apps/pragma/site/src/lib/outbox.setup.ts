import { outbox } from './api.client';

// @FollowsBlueprint machine-singleton
export function startOutbox(): void {
  void outbox.load();
  window.addEventListener('online', outbox.resume);
  window.addEventListener('offline', outbox.refresh);
}

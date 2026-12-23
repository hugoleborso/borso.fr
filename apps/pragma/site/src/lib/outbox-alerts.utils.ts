import { createListeners } from './listeners.utils';
import { isOverdue, type KeptChange, type OutboxAlert } from './outbox.core';

export interface OutboxAlerts {
  readonly raise: (alert: OutboxAlert) => void;
  readonly raiseOverdue: (waiting: readonly KeptChange[], now: number) => void;
  readonly deliver: () => void;
  readonly onAlert: (listener: (alert: OutboxAlert) => void) => () => void;
}

// @FollowsBlueprint external-store-module
export function createOutboxAlerts(isOnline: () => boolean): OutboxAlerts {
  const listeners = createListeners<OutboxAlert>();
  const undelivered: OutboxAlert[] = [];
  const overdueKeys = new Set<string>();

  const deliver = (): void => {
    if (!isOnline()) return;
    for (const alert of undelivered.splice(0)) listeners.emit(alert);
  };
  const raise = (alert: OutboxAlert): void => {
    undelivered.push(alert);
    deliver();
  };

  return {
    raise,
    raiseOverdue: (waiting, now) => {
      for (const change of waiting) {
        const isNews = isOverdue(change, now) && !overdueKeys.has(change.key);
        if (!isNews) continue;
        overdueKeys.add(change.key);
        raise({ kind: 'overdue', change });
      }
    },
    deliver,
    onAlert: listeners.add,
  };
}

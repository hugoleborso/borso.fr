import type { DeviceNotes } from './device-notes.utils';
import { createListeners } from './listeners.utils';
import { type AlertCause, describeAlert, type OutboxAlert, readStoredAlerts } from './outbox.core';

export interface OutboxAlerts {
  readonly raise: (cause: AlertCause) => void;
  readonly deliver: () => void;
  readonly onAlert: (listener: (alert: OutboxAlert) => void) => () => void;
}

const UNDELIVERED = 'pragma.outbox-alerts';

// @FollowsBlueprint utils-pure-module
export function createOutboxAlerts(notes: DeviceNotes): OutboxAlerts {
  const listeners = createListeners<OutboxAlert>();
  const list = (): OutboxAlert[] => readStoredAlerts(notes.read(UNDELIVERED));

  return {
    raise: (cause) => {
      const alert = describeAlert(cause);
      const others = list().filter(({ kind, key }) => kind !== alert.kind || key !== alert.key);
      notes.write(UNDELIVERED, [...others, alert]);
    },
    deliver: () => {
      const undelivered = list();
      if (undelivered.length === 0) return;
      notes.write(UNDELIVERED, []);
      for (const alert of undelivered) listeners.emit(alert);
    },
    onAlert: listeners.add,
  };
}

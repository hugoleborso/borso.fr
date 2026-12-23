import { describe, expect, it } from 'vitest';
import { createOutboxAlerts } from './outbox-alerts.utils';
import type { OutboxAlert } from './outbox.core';
import { buildKeptChange } from './outbox.test-utils';

const DAY = 86_400_000;

function createListenedAlerts() {
  const heard: OutboxAlert[] = [];
  const alerts = createOutboxAlerts();
  alerts.onAlert((alert) => heard.push(alert));
  return { heard, alerts };
}

// @FollowsBlueprint test-pure-unit
describe('createOutboxAlerts', () => {
  it('keeps an alert until it can be delivered, then says it once', () => {
    const { heard, alerts } = createListenedAlerts();
    alerts.raise({ kind: 'not-read', error: 'broken' });
    expect(heard).toEqual([]);

    alerts.deliver();
    alerts.deliver();
    expect(heard).toEqual([{ kind: 'not-read', error: 'broken' }]);
  });

  it('says once of each change that it is overdue, and nothing of a younger one', () => {
    const { heard, alerts } = createListenedAlerts();
    const old = buildKeptChange({ key: 'old', madeAt: 0 });
    const young = buildKeptChange({ key: 'young', madeAt: DAY });
    alerts.raiseOverdue([old, young], DAY + 1);
    alerts.raiseOverdue([old, young], DAY + 1);
    alerts.deliver();
    expect(heard).toEqual([{ kind: 'overdue', change: old }]);
  });
});

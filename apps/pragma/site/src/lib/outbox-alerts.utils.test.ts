import { describe, expect, it } from 'vitest';
import { createOutboxAlerts } from './outbox-alerts.utils';
import type { OutboxAlert } from './outbox.core';
import { buildKeptChange } from './outbox.test-utils';

const DAY = 86_400_000;

function createListenedAlerts(isOnline: boolean) {
  const network = { isOnline };
  const heard: OutboxAlert[] = [];
  const alerts = createOutboxAlerts(() => network.isOnline);
  alerts.onAlert((alert) => heard.push(alert));
  return { network, heard, alerts };
}

// @FollowsBlueprint test-pure-unit
describe('createOutboxAlerts', () => {
  it('delivers at once with a network', () => {
    const { heard, alerts } = createListenedAlerts(true);
    alerts.raise({ kind: 'not-read', error: 'broken' });
    expect(heard).toEqual([{ kind: 'not-read', error: 'broken' }]);
  });

  it('keeps an alert raised with no network until the network returns, then says it once', () => {
    const { network, heard, alerts } = createListenedAlerts(false);
    alerts.raise({ kind: 'not-read', error: 'broken' });
    alerts.deliver();
    expect(heard).toEqual([]);

    network.isOnline = true;
    alerts.deliver();
    alerts.deliver();
    expect(heard).toHaveLength(1);
  });

  it('says once of each change that it is overdue, and nothing of a younger one', () => {
    const { heard, alerts } = createListenedAlerts(true);
    const old = buildKeptChange({ key: 'old', madeAt: 0 });
    const young = buildKeptChange({ key: 'young', madeAt: DAY });
    alerts.raiseOverdue([old, young], DAY + 1);
    alerts.raiseOverdue([old, young], DAY + 1);
    expect(heard).toEqual([{ kind: 'overdue', change: old }]);
  });
});

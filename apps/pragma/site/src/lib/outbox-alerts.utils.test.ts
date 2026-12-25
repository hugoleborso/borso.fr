import { describe, expect, it } from 'vitest';
import { createDeviceNotes } from './device-notes.utils';
import { createOutboxAlerts } from './outbox-alerts.utils';
import type { AlertCause } from './outbox.core';
import { buildKeptChange, createFakeNoteStorage, type FakeNoteStorage } from './outbox.test-utils';

function openTab(storage: FakeNoteStorage) {
  const heard: string[] = [];
  const alerts = createOutboxAlerts(createDeviceNotes(storage));
  alerts.onAlert((alert) => heard.push(`${alert.kind} ${alert.key} ${alert.status}`));
  return { heard, alerts };
}

const REFUSED: AlertCause = {
  kind: 'refused',
  change: buildKeptChange({ body: '{"title":"secret"}', path: '/api/tasks/secret' }),
  status: null,
};

// @FollowsBlueprint test-pure-unit
describe('createOutboxAlerts', () => {
  it('keeps an alert until it can be delivered, then says it once, whichever tab says it', () => {
    const storage = createFakeNoteStorage();
    const [first, second] = [openTab(storage), openTab(storage)];
    first.alerts.raise(REFUSED);
    expect(first.heard).toEqual([]);
    expect(storage.getItem('pragma.outbox-alerts')).not.toContain('secret');

    second.alerts.deliver();
    first.alerts.deliver();
    second.alerts.deliver();
    expect(second.heard).toEqual(['refused key-1 null']);
    expect(first.heard).toEqual([]);
    expect(storage.getItem('pragma.outbox-alerts')).toBe('[]');
  });

  it('keeps one alert of a kind for a change, the last one, and the others apart', () => {
    const { heard, alerts } = openTab(createFakeNoteStorage());
    alerts.raise(REFUSED);
    alerts.raise({ kind: 'overdue', change: buildKeptChange() });
    alerts.raise({ kind: 'overdue', change: buildKeptChange({ key: 'other' }) });
    alerts.raise({ ...REFUSED, status: 409 });
    alerts.deliver();
    expect(heard).toEqual(['overdue key-1 null', 'overdue other null', 'refused key-1 409']);
  });

  it('writes nothing when there is nothing to deliver, which is each answer of the server', () => {
    const storage = createFakeNoteStorage();
    openTab(storage).alerts.deliver();
    expect(storage.listNames()).toEqual([]);
  });
});

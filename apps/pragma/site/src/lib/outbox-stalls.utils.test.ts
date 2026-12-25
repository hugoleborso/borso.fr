import { describe, expect, it } from 'vitest';
import { createDeviceNotes } from './device-notes.utils';
import { createStallLog } from './outbox-stalls.utils';
import { createFakeNoteStorage } from './outbox.test-utils';

function openTwoTabs() {
  const storage = createFakeNoteStorage();
  const openTab = (tab: string) => createStallLog(createDeviceNotes(storage), tab);
  return { storage, first: openTab('first'), second: openTab('second') };
}

// @FollowsBlueprint test-pure-unit
describe('createStallLog', () => {
  it('tells a tab that another one failed since it began to wait, never of its own failure', () => {
    const { first, second } = openTwoTabs();
    first.noteStalled('tasks', 100);
    expect(second.hasStalledElsewhere('tasks', 99)).toBe(true);
    expect(second.hasStalledElsewhere('tasks', 100)).toBe(true);
    expect(second.hasStalledElsewhere('tasks', 101)).toBe(false);
    expect(second.hasStalledElsewhere('songs', 99)).toBe(false);
    expect(first.hasStalledElsewhere('tasks', 99)).toBe(false);
  });

  it('forgets the failure once a change goes through, and writes nothing when there was none', () => {
    const { storage, first, second } = openTwoTabs();
    second.forget('songs');
    expect(storage.listNames()).toEqual([]);
    first.noteStalled('tasks', 100);
    second.forget('tasks');
    expect(second.hasStalledElsewhere('tasks', 0)).toBe(false);
    expect(createDeviceNotes(storage).read('pragma.outbox-stalled.tasks')).toEqual([]);
  });

  it('takes a note it cannot read for no failure', () => {
    const { storage, first } = openTwoTabs();
    storage.setItem('pragma.outbox-stalled.tasks', '[{"tab":"second"}]');
    expect(first.hasStalledElsewhere('tasks', 0)).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';
import { createDeviceNotes } from './device-notes.utils';
import { createDepartureLog } from './outbox-departures.utils';
import { buildKeptChange, createFakeNoteStorage } from './outbox.test-utils';

const DAY = 86_400_000;
const ROW = '/api/tasks/11111111-0000-4000-8000-000000000000';
const OTHER_ROW = '/api/tasks/22222222-0000-4000-8000-000000000000';

function createLog() {
  const storage = createFakeNoteStorage();
  const clock = { now: 0 };
  const log = createDepartureLog(createDeviceNotes(storage), () => clock.now);
  return { storage, clock, log, listLeft: () => log.listLeft('tasks').map(({ key }) => key) };
}

// @FollowsBlueprint test-pure-unit
describe('createDepartureLog', () => {
  it('remembers the last change that left for each row, without the words the member typed', () => {
    const { storage, log, listLeft } = createLog();
    log.noteLeft(buildKeptChange({ key: 'a', path: ROW, body: '{"title":"secret"}' }));
    log.noteLeft(buildKeptChange({ key: 'b', path: OTHER_ROW }));
    log.noteLeft(buildKeptChange({ key: 'c', path: ROW, sequence: 2 }));
    expect(listLeft()).toEqual(['b', 'c']);
    expect(storage.getItem('pragma.outbox-left.tasks')).not.toContain('secret');
  });

  it('writes each root apart, because each has its own lock between the tabs', () => {
    const { storage, log, listLeft } = createLog();
    log.noteLeft(buildKeptChange({ key: 'a' }));
    log.noteLeft(buildKeptChange({ key: 'b', root: 'songs' }));
    log.noteGone(buildKeptChange({ key: 'c' }));
    expect(listLeft()).toEqual(['a']);
    expect(storage.listNames()).toEqual([
      'pragma.outbox-left.tasks',
      'pragma.outbox-left.songs',
      'pragma.outbox-gone.tasks',
    ]);
  });

  it('forgets what left more than fourteen days ago', () => {
    const { clock, log, listLeft } = createLog();
    log.noteLeft(buildKeptChange({ key: 'old', path: ROW }));
    clock.now = 14 * DAY + 1;
    log.noteLeft(buildKeptChange({ key: 'new', path: OTHER_ROW, madeAt: 14 * DAY }));
    expect(listLeft()).toEqual(['new']);
  });

  it('forgets the newer changes of one row, so an older one may leave', () => {
    const { log, listLeft } = createLog();
    log.noteLeft(buildKeptChange({ key: 'a', path: ROW, sequence: 2 }));
    log.noteLeft(buildKeptChange({ key: 'b', path: OTHER_ROW, sequence: 3 }));
    log.forgetNewerThan(buildKeptChange({ key: 'old', path: ROW, sequence: 1 }));
    expect(listLeft()).toEqual(['b']);
  });

  it('knows a change that is gone by its key, whatever else is gone', () => {
    const { storage, log } = createLog();
    const [first, second] = ['a', 'b'].map((key) => buildKeptChange({ key, body: '"secret"' }));
    for (const change of [first, second]) if (change !== undefined) log.noteGone(change);
    expect(log.isGone(buildKeptChange({ key: 'a' }))).toBe(true);
    expect(log.isGone(buildKeptChange({ key: 'b' }))).toBe(true);
    expect(log.isGone(buildKeptChange({ key: 'c' }))).toBe(false);
    expect(storage.getItem('pragma.outbox-gone.tasks')).not.toContain('secret');
  });
});

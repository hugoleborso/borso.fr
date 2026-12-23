// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openDepartureLog } from './outbox-departures.adapter';
import { buildKeptChange } from './outbox.test-utils';

const DAY = 86_400_000;
const KEY = 'pragma.outbox-departures';
const ROW = '/api/tasks/11111111-0000-4000-8000-000000000000';
const OTHER_ROW = '/api/tasks/22222222-0000-4000-8000-000000000000';

function listKeys(): string[] {
  return openDepartureLog()
    .list()
    .map((departure) => departure.key);
}

// @FollowsBlueprint test-pure-unit
describe('openDepartureLog', () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 0 });
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('remembers what left after the application closed, without the words the member typed', () => {
    openDepartureLog().add(buildKeptChange({ key: 'a', path: ROW, body: '{"title":"secret"}' }));
    openDepartureLog().add(buildKeptChange({ key: 'b', path: OTHER_ROW }));
    expect(listKeys()).toEqual(['a', 'b']);
    expect(localStorage.getItem(KEY)).not.toContain('secret');
  });

  it('remembers a change sent twice once', () => {
    const log = openDepartureLog();
    log.add(buildKeptChange({ key: 'a' }));
    log.add(buildKeptChange({ key: 'a' }));
    expect(listKeys()).toEqual(['a']);
  });

  it('forgets what left more than fourteen days ago', () => {
    openDepartureLog().add(buildKeptChange({ key: 'old', madeAt: 0 }));
    vi.setSystemTime(14 * DAY + 1);
    openDepartureLog().add(buildKeptChange({ key: 'new', madeAt: 14 * DAY }));
    expect(listKeys()).toEqual(['new']);
  });

  it('forgets the newer changes of one row, so an older one may leave', () => {
    const log = openDepartureLog();
    log.add(buildKeptChange({ key: 'a', path: ROW, sequence: 2 }));
    log.add(buildKeptChange({ key: 'b', path: OTHER_ROW, sequence: 3 }));
    log.forgetNewerThan(buildKeptChange({ key: 'old', path: ROW, sequence: 1 }));
    expect(listKeys()).toEqual(['b']);
  });

  it('still remembers while the tab is open when the browser refuses to write, then writes', () => {
    const refusal = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    const log = openDepartureLog();
    log.add(buildKeptChange({ key: 'a' }));
    expect(log.list().map((departure) => departure.key)).toEqual(['a']);
    expect(listKeys()).toEqual([]);

    refusal.mockRestore();
    log.add(buildKeptChange({ key: 'b' }));
    expect(listKeys()).toEqual(['a', 'b']);
    localStorage.setItem(KEY, '[]');
    expect(log.list()).toEqual([]);
  });

  it.each(['not json', '{"key":"a"}', '[{"key":"a"}]'])('reads nothing from %s', (text) => {
    localStorage.setItem(KEY, text);
    expect(openDepartureLog().list()).toEqual([]);
  });
});

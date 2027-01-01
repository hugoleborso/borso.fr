import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import { openKeptRecords } from './kept-records.adapter';

const SETTINGS = { databaseName: 'records', storeName: 'rows', keyPath: 'key' } as const;
const DONE = { kind: 'done', records: [] } as const;

function openRecords() {
  const database = createFakeRecordDatabase(SETTINGS.keyPath);
  vi.stubGlobal('indexedDB', database);
  return { database, records: openKeptRecords(SETTINGS) };
}

// @FollowsBlueprint test-pure-unit
describe('openKeptRecords', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('writes, lists and removes records', async () => {
    const { records } = openRecords();
    expect(await records.put({ key: 'a' })).toEqual(DONE);
    expect(await records.put({ key: 'b' })).toEqual(DONE);
    expect(await records.remove('a')).toEqual(DONE);
    expect(await records.list()).toEqual({ kind: 'done', records: [{ key: 'b' }] });
  });

  it('writes a record once when the disk takes it', async () => {
    const { database, records } = openRecords();
    const write = vi.spyOn(database.rows, 'set');
    await records.put({ key: 'a' });
    expect(write).toHaveBeenCalledTimes(1);
  });

  it('opens again and writes once more when the connection was closed under it', async () => {
    const { database, records } = openRecords();
    await records.put({ key: 'a' });
    database.closeConnections();
    expect(await records.put({ key: 'b' })).toEqual(DONE);
    expect(database.openings).toHaveLength(2);
    expect([...database.rows.keys()]).toEqual(['a', 'b']);
  });

  it('answers the reason when the disk refuses twice', async () => {
    const { database, records } = openRecords();
    const error = new DOMException('full', 'QuotaExceededError');
    database.fail({ write: error });
    expect(await records.put({ key: 'a' })).toEqual({ kind: 'refused', records: [], error });
  });

  it('gives a disk that never answers two seconds, once', async () => {
    vi.useFakeTimers();
    const { database, records } = openRecords();
    database.goSilent();
    const reading = records.list();
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await reading).toMatchObject({
      kind: 'refused',
      error: { name: 'DeadlineError', message: 'no answer after 2000 ms' },
    });
    expect(database.openings).toHaveLength(1);
  });

  it('never brings back a removed record whose write was refused after two seconds', async () => {
    vi.useFakeTimers();
    const { database, records } = openRecords();
    database.fail({ open: new DOMException('late', 'UnknownError') });
    database.goSilent();
    const writing = records.put({ key: 'a' });
    await vi.advanceTimersByTimeAsync(2_000);
    database.fail({});
    expect(await writing).toMatchObject({ kind: 'refused', error: { name: 'DeadlineError' } });
    const removing = records.remove('a');
    database.answerAgain();
    expect(await removing).toEqual(DONE);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await records.list()).toEqual(DONE);
  });

  it('counts none of the two seconds while the app is off screen', async () => {
    vi.useFakeTimers();
    const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
    vi.stubGlobal('document', page);
    const turn = (visibilityState: string) => {
      page.visibilityState = visibilityState;
      page.dispatchEvent(new Event('visibilitychange'));
    };
    const { database, records } = openRecords();
    database.goSilent();
    const writing = records.put({ key: 'a' });
    turn('hidden');
    await vi.advanceTimersByTimeAsync(60_000);
    database.answerAgain();
    turn('visible');
    expect(await writing).toEqual(DONE);
    turn('visible');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('refuses everything on a browser with no database', async () => {
    const records = openKeptRecords(SETTINGS);
    const refused = { kind: 'refused', records: [], error: new Error('indexeddb-absent') };
    expect(await records.list()).toEqual(refused);
    expect(await records.put({ key: 'a' })).toEqual(refused);
    expect(await records.remove('a')).toEqual(refused);
  });
});

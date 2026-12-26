import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFakeRecordDatabase } from '../fake-record-database.test-utils';
import { openKeptRecords, readBrowserDatabase } from './kept-records.adapter';

const SETTINGS = { databaseName: 'records', storeName: 'rows', keyPath: 'key' } as const;
const DONE = { kind: 'done', records: [] } as const;

function openRecords() {
  const database = createFakeRecordDatabase(SETTINGS.keyPath);
  return { database, records: openKeptRecords(database, SETTINGS) };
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
    expect(await reading).toMatchObject({ kind: 'refused', error: { name: 'DeadlineError' } });
    expect(database.openings).toHaveLength(1);
  });

  it('refuses everything on a browser with no database', async () => {
    const records = openKeptRecords(undefined, SETTINGS);
    const refused = { kind: 'refused', records: [], error: new Error('indexeddb-absent') };
    expect(await records.list()).toEqual(refused);
    expect(await records.put({ key: 'a' })).toEqual(refused);
    expect(await records.remove('a')).toEqual(refused);
  });

  it('reads the database of the browser when it has one', () => {
    expect(readBrowserDatabase()).toBeUndefined();
    const database = createFakeRecordDatabase('key');
    vi.stubGlobal('indexedDB', database);
    expect(readBrowserDatabase()).toBe(database);
  });
});

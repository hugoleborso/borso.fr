import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createFakeRecordDatabase,
  type FakeRecordDatabase,
} from '../fake-record-database.test-utils';
import {
  askToKeepStorage,
  bandRowsStorage,
  onBandRowsSaved,
  openBandRowsStorage,
} from './band-rows.adapter';

afterEach(() => {
  vi.unstubAllGlobals();
});

function openOn(database: FakeRecordDatabase, onSaved?: () => void) {
  vi.stubGlobal('indexedDB', database);
  return openBandRowsStorage(onSaved);
}

// @FollowsBlueprint test-pure-unit
describe('openBandRowsStorage', () => {
  it('gives back the copy it saved, until it is removed', async () => {
    const storage = openOn(createFakeRecordDatabase('key'));
    expect(await storage.getItem('rows')).toBeNull();
    await storage.setItem('rows', 'the band');
    expect(await storage.getItem('rows')).toBe('the band');
    await storage.removeItem('rows');
    expect(await storage.getItem('rows')).toBeNull();
  });

  it('never replaces a copy it could not read, since the screen then holds less than the disk', async () => {
    const database = createFakeRecordDatabase('key');
    const storage = openOn(database);
    await storage.setItem('rows', 'the band');
    database.fail({ read: new DOMException('broken', 'UnknownError') });
    expect(await storage.getItem('rows')).toBeNull();
    database.fail({});
    await storage.setItem('rows', 'almost nothing');
    expect(await storage.getItem('rows')).toBe('the band');
  });

  it('says that a copy is saved once it is on the disk, and nothing when the disk refuses it', async () => {
    const database = createFakeRecordDatabase('key');
    const onSaved = vi.fn();
    const storage = openOn(database, onSaved);
    await storage.setItem('rows', 'the band');
    expect(onSaved).toHaveBeenCalledTimes(1);
    database.fail({ write: new DOMException('full', 'QuotaExceededError') });
    await storage.setItem('rows', 'the band, later');
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it('saves again after a sign-out removed the copy it could not read', async () => {
    const database = createFakeRecordDatabase('key');
    const storage = openOn(database);
    database.fail({ read: new DOMException('broken', 'UnknownError') });
    await storage.getItem('rows');
    database.fail({});
    await storage.removeItem('rows');
    await storage.setItem('rows', 'the next member');
    expect(await storage.getItem('rows')).toBe('the next member');
  });

  it('opens the database of the phone at its first use, and tells who listens of each save', async () => {
    const database = createFakeRecordDatabase('key');
    vi.stubGlobal('indexedDB', database);
    const onSaved = vi.fn();
    const stopListening = onBandRowsSaved(onSaved);
    await bandRowsStorage.setItem('rows', 'the band');
    stopListening();
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(await bandRowsStorage.getItem('rows')).toBe('the band');
    await bandRowsStorage.removeItem('rows');
    expect(database.rows.size).toBe(0);
    expect(new Set(database.openings)).toEqual(new Set(['pragma-band-rows@1']));
  });
});

// @FollowsBlueprint test-pure-unit
describe('askToKeepStorage', () => {
  it('asks the browser not to clear the data by itself', async () => {
    const persist = vi.fn(() => Promise.resolve(true));
    vi.stubGlobal('navigator', { storage: { persist } });
    await askToKeepStorage();
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('goes on when the browser refuses or cannot be asked', async () => {
    await expect(
      askToKeepStorage({ persist: () => Promise.reject(new Error('no')) }),
    ).resolves.toBeUndefined();
    vi.stubGlobal('navigator', {});
    await expect(askToKeepStorage()).resolves.toBeUndefined();
  });
});

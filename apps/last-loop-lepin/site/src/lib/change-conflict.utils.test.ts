import { describe, expect, it, vi } from 'vitest';
import { ApiError } from './api-error';
import {
  ChangedMeanwhileUnreadError,
  listFieldsChangedMeanwhile,
  readAgainAfterRefusal,
} from './change-conflict.utils';

const CONFLICT = new ApiError(409, { error: 'change-conflict', fields: ['displayName'] });
const STARTED = new ApiError(409, { error: 'edition-already-started' });

// @FollowsBlueprint test-pure-unit
describe('listFieldsChangedMeanwhile', () => {
  it('names the fields the server refused, and none for another failure', () => {
    expect(listFieldsChangedMeanwhile(CONFLICT)).toEqual(['displayName']);
    expect(listFieldsChangedMeanwhile(STARTED)).toEqual([]);
    expect(listFieldsChangedMeanwhile(new Error('offline'))).toEqual([]);
    expect(listFieldsChangedMeanwhile({ body: CONFLICT.body })).toEqual([]);
  });
});

async function readStored(): Promise<string> {
  return await Promise.resolve('stored');
}

async function failToRead(): Promise<string> {
  return await Promise.reject(new TypeError('Failed to fetch'));
}

describe('readAgainAfterRefusal', () => {
  it('answers the refusal with the record as it is stored now', async () => {
    expect(await readAgainAfterRefusal(CONFLICT, readStored)).toEqual({
      stored: 'stored',
      refusal: CONFLICT,
    });
  });

  it('reads nothing again for a refusal that no old value caused', async () => {
    const read = vi.fn<() => Promise<string>>();
    await expect(readAgainAfterRefusal(STARTED, read)).rejects.toBe(STARTED);
    expect(read).not.toHaveBeenCalled();
  });

  it('says so when the record cannot be read again', async () => {
    await expect(readAgainAfterRefusal(CONFLICT, failToRead)).rejects.toMatchObject({
      name: 'ChangedMeanwhileUnreadError',
      message: 'the record changed meanwhile and could not be read again',
    });
    await expect(readAgainAfterRefusal(CONFLICT, failToRead)).rejects.toBeInstanceOf(
      ChangedMeanwhileUnreadError,
    );
  });
});

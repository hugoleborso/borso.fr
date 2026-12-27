import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import {
  isEndsBeforeStart,
  isRefusedForOldValues,
  listFieldsChangedMeanwhile,
} from './change-conflict.utils';

const CONFLICT = new ApiError(409, { error: 'change-conflict', fields: ['displayName'] });
const INVERTED = new ApiError(400, { error: 'x', reason: 'ends-before-start' });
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

describe('isRefusedForOldValues', () => {
  it('is true when the record moved under the form, and false for any other refusal', () => {
    expect(isRefusedForOldValues(CONFLICT)).toBe(true);
    expect(isRefusedForOldValues(INVERTED)).toBe(true);
    expect(isRefusedForOldValues(STARTED)).toBe(false);
  });
});

describe('isEndsBeforeStart', () => {
  it('reads the reason the server gives', () => {
    expect(isEndsBeforeStart(INVERTED)).toBe(true);
    expect(isEndsBeforeStart(CONFLICT)).toBe(false);
  });
});

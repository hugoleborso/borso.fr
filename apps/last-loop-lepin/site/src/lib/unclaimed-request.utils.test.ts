import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import type { UnclaimedRequestDto } from './race.types';
import {
  forgetUnclaimedRequest,
  isClaimOpen,
  isClaimRefusedForGood,
  keepUnclaimedRequest,
  selectClaimTimeLeftMs,
  readUnclaimedRequest,
  UNCLAIMED_REQUEST_STORAGE_KEY,
  type UnclaimedRequestStorage,
} from './unclaimed-request.utils';

const CLICK: UnclaimedRequestDto = {
  requestId: '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d',
  editionSlug: 'lepin-2027',
  kind: 'relay',
  status: 'waitlisted',
  rank: 4,
  waitlistPosition: 2,
  claimDeadline: '2027-01-17T11:10:00.000Z',
  claimToken: 'token-of-this-browser',
};

function buildStorage(initial: string | null = null) {
  const written = new Map<string, string>();
  if (initial !== null) written.set(UNCLAIMED_REQUEST_STORAGE_KEY, initial);
  const storage: UnclaimedRequestStorage = {
    getItem: (key) => written.get(key) ?? null,
    setItem: (key, value) => {
      written.set(key, value);
      return true;
    },
    removeItem: (key) => {
      written.delete(key);
    },
  };
  return { storage, written };
}

// @FollowsBlueprint test-pure-unit
describe('unclaimed request storage', () => {
  it('keeps the click of this browser and reads it back for its edition only', () => {
    const { storage, written } = buildStorage();
    keepUnclaimedRequest(storage, CLICK);
    expect(written.has(UNCLAIMED_REQUEST_STORAGE_KEY)).toBe(true);
    expect(readUnclaimedRequest(storage, 'lepin-2027')).toEqual(CLICK);
    expect(readUnclaimedRequest(storage, 'lepin-2028')).toBeNull();
  });

  it('reads nothing on a browser that never clicked, or from a value it cannot parse', () => {
    expect(readUnclaimedRequest(buildStorage().storage, 'lepin-2027')).toBeNull();
    expect(readUnclaimedRequest(buildStorage('{"requestId":1}').storage, 'lepin-2027')).toBeNull();
  });

  it('forgets the click once it is claimed or lost', () => {
    const { storage } = buildStorage(JSON.stringify(CLICK));
    forgetUnclaimedRequest(storage);
    expect(readUnclaimedRequest(storage, 'lepin-2027')).toBeNull();
  });
});

describe('isClaimOpen', () => {
  const deadlineMs = new Date('2027-01-17T11:10:00.000Z').getTime();

  it('keeps a click claimable until its deadline, and not at it', () => {
    expect(isClaimOpen(CLICK, deadlineMs - 1)).toBe(true);
    expect(isClaimOpen(CLICK, deadlineMs)).toBe(false);
  });

  it('counts the time left to claim down to zero, never below', () => {
    expect(selectClaimTimeLeftMs(CLICK, deadlineMs - 61_000)).toBe(61_000);
    expect(selectClaimTimeLeftMs(CLICK, deadlineMs + 1)).toBe(0);
  });
});

describe('isClaimRefusedForGood', () => {
  it('drops the click on a refusal the server will repeat, and keeps it on a network or server error', () => {
    expect(isClaimRefusedForGood(new ApiError(403, null))).toBe(true);
    expect(isClaimRefusedForGood(new ApiError(404, null))).toBe(true);
    expect(isClaimRefusedForGood(new ApiError(409, null))).toBe(true);
    expect(isClaimRefusedForGood(new ApiError(503, null))).toBe(false);
    expect(isClaimRefusedForGood(new Error('offline'))).toBe(false);
  });
});

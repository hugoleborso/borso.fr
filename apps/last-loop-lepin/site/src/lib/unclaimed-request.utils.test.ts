import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import {
  forgetUnclaimedRequest,
  isClaimOpen,
  isClaimRefusedForGood,
  keepUnclaimedRequest,
  NothingToClaimError,
  readUnclaimedRequests,
  replaceUnclaimedRequests,
  selectClaimAnswer,
  selectClaimTimeLeftMs,
  UNCLAIMED_REQUESTS_STORAGE_KEY,
  type UnclaimedRequestDto,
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

const OTHER_TAB_CLICK: UnclaimedRequestDto = {
  ...CLICK,
  requestId: '7a2d3c9f-4e5b-4a6c-8d7e-8f9a0b1c2d3e',
  rank: 5,
  claimDeadline: '2027-01-17T11:10:09.000Z',
  claimToken: 'token-of-the-other-tab',
};

const BEFORE_DEADLINES_MS = new Date('2027-01-17T11:05:00.000Z').getTime();
const BETWEEN_DEADLINES_MS = new Date('2027-01-17T11:10:05.000Z').getTime();

function buildStorage(initial: string | null = null) {
  const written = new Map<string, string>();
  if (initial !== null) written.set(UNCLAIMED_REQUESTS_STORAGE_KEY, initial);
  const storage: UnclaimedRequestStorage = {
    getItem: (key) => written.get(key) ?? null,
    setItem: (key, value) => {
      written.set(key, value);
      return true;
    },
  };
  return { storage, written };
}

// @FollowsBlueprint test-pure-unit
describe('unclaimed request storage', () => {
  it('keeps every click of this browser, one per tab, and reads them back for their edition only', () => {
    const { storage, written } = buildStorage();
    keepUnclaimedRequest(storage, CLICK, BEFORE_DEADLINES_MS);
    keepUnclaimedRequest(storage, OTHER_TAB_CLICK, BEFORE_DEADLINES_MS);
    keepUnclaimedRequest(storage, { ...CLICK, rank: 3 }, BEFORE_DEADLINES_MS);
    expect(written.has(UNCLAIMED_REQUESTS_STORAGE_KEY)).toBe(true);
    expect(readUnclaimedRequests(storage, 'lepin-2027', BEFORE_DEADLINES_MS)).toEqual([
      OTHER_TAB_CLICK,
      { ...CLICK, rank: 3 },
    ]);
    expect(readUnclaimedRequests(storage, 'lepin-2028', BEFORE_DEADLINES_MS)).toEqual([]);
  });

  it('prunes the clicks past their claim deadline', () => {
    const { storage, written } = buildStorage(JSON.stringify([CLICK, OTHER_TAB_CLICK]));
    expect(readUnclaimedRequests(storage, 'lepin-2027', BETWEEN_DEADLINES_MS)).toEqual([
      OTHER_TAB_CLICK,
    ]);
    keepUnclaimedRequest(storage, { ...OTHER_TAB_CLICK, rank: 1 }, BETWEEN_DEADLINES_MS);
    expect(written.get(UNCLAIMED_REQUESTS_STORAGE_KEY)).toBe(
      JSON.stringify([{ ...OTHER_TAB_CLICK, rank: 1 }]),
    );
  });

  it('reads nothing on a browser that never clicked, or from entries it cannot parse', () => {
    expect(readUnclaimedRequests(buildStorage().storage, 'lepin-2027', 0)).toEqual([]);
    expect(
      readUnclaimedRequests(buildStorage('[{"requestId":1}]').storage, 'lepin-2027', 0),
    ).toEqual([]);
  });

  it('replaces the clicks of one edition with the ones the server still answers', () => {
    const otherEdition = { ...OTHER_TAB_CLICK, editionSlug: 'lepin-2028' };
    const { storage } = buildStorage(JSON.stringify([CLICK, OTHER_TAB_CLICK, otherEdition]));
    replaceUnclaimedRequests(
      storage,
      'lepin-2027',
      [{ ...CLICK, status: 'holding' }],
      BEFORE_DEADLINES_MS,
    );
    expect(readUnclaimedRequests(storage, 'lepin-2027', BEFORE_DEADLINES_MS)).toEqual([
      { ...CLICK, status: 'holding' },
    ]);
    expect(readUnclaimedRequests(storage, 'lepin-2028', BEFORE_DEADLINES_MS)).toEqual([
      otherEdition,
    ]);
  });

  it('forgets one click once it is claimed or lost, and keeps the others', () => {
    const { storage } = buildStorage(JSON.stringify([CLICK, OTHER_TAB_CLICK]));
    forgetUnclaimedRequest(storage, CLICK.requestId, BEFORE_DEADLINES_MS);
    expect(readUnclaimedRequests(storage, 'lepin-2027', BEFORE_DEADLINES_MS)).toEqual([
      OTHER_TAB_CLICK,
    ]);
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

const REFUSAL = new ApiError(409, { error: 'claim-expired' });

function answered(answer: string) {
  return { answer, refusal: null };
}

function refused(error: unknown) {
  return { answer: null, refusal: error };
}

describe('selectClaimAnswer', () => {
  it('answers with the registration the last claim gave, since every claim answers the click kept', () => {
    expect(selectClaimAnswer([answered('first'), refused(REFUSAL), answered('last')])).toBe('last');
    expect(selectClaimAnswer([answered('first'), refused(REFUSAL)])).toBe('first');
  });

  it('shows the first refusal when no click could be claimed, and says so when there was none', () => {
    expect(() => selectClaimAnswer([refused(REFUSAL), refused(new Error('other'))])).toThrow(
      REFUSAL,
    );
    expect(() => selectClaimAnswer([refused('not an error')])).toThrow(NothingToClaimError);
    expect(() => selectClaimAnswer([])).toThrow(NothingToClaimError);
    expect(() => selectClaimAnswer([])).toThrow('no click to claim');
    expect(new NothingToClaimError('no click to claim').name).toBe('NothingToClaimError');
  });
});

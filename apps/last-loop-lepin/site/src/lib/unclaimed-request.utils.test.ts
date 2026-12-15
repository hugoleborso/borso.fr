import { describe, expect, it } from 'vitest';
import { ApiError } from './api-error';
import {
  forgetUnclaimedRequest,
  isClaimable,
  isClaimOpen,
  isClaimRefusedForGood,
  keepUnclaimedRequest,
  NothingToClaimError,
  readUnclaimedRequests,
  replaceLookedUpRequests,
  selectClaimAnswer,
  selectClaimTimeLeftMs,
  selectShownClaimStatus,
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
    keepUnclaimedRequest(storage, CLICK);
    keepUnclaimedRequest(storage, OTHER_TAB_CLICK);
    keepUnclaimedRequest(storage, { ...CLICK, rank: 3 });
    expect(written.has(UNCLAIMED_REQUESTS_STORAGE_KEY)).toBe(true);
    expect(readUnclaimedRequests(storage, 'lepin-2027')).toEqual([
      OTHER_TAB_CLICK,
      { ...CLICK, rank: 3 },
    ]);
    expect(readUnclaimedRequests(storage, 'lepin-2028')).toEqual([]);
  });

  it('keeps a click past its claim deadline until a lookup no longer answers it', () => {
    const { storage } = buildStorage(JSON.stringify([CLICK, OTHER_TAB_CLICK]));
    expect(readUnclaimedRequests(storage, 'lepin-2027')).toEqual([CLICK, OTHER_TAB_CLICK]);
    replaceLookedUpRequests(storage, [CLICK.requestId], []);
    expect(readUnclaimedRequests(storage, 'lepin-2027')).toEqual([OTHER_TAB_CLICK]);
  });

  it('reads nothing on a browser that never clicked, or from entries it cannot parse', () => {
    expect(readUnclaimedRequests(buildStorage().storage, 'lepin-2027')).toEqual([]);
    expect(readUnclaimedRequests(buildStorage('[{"requestId":1}]').storage, 'lepin-2027')).toEqual(
      [],
    );
  });

  it('replaces the clicks a lookup sent with the ones the server still answers, and keeps the others', () => {
    const otherEdition = {
      ...OTHER_TAB_CLICK,
      requestId: '8b3e4d0a-5f6c-4b7d-9e8f-9a0b1c2d3e4f',
      editionSlug: 'lepin-2028',
    };
    const { storage } = buildStorage(JSON.stringify([CLICK, OTHER_TAB_CLICK, otherEdition]));
    replaceLookedUpRequests(
      storage,
      [CLICK.requestId, OTHER_TAB_CLICK.requestId],
      [{ ...CLICK, status: 'holding' }],
    );
    expect(readUnclaimedRequests(storage, 'lepin-2027')).toEqual([{ ...CLICK, status: 'holding' }]);
    expect(readUnclaimedRequests(storage, 'lepin-2028')).toEqual([otherEdition]);
  });

  it('keeps a click another tab stored between the read of a lookup and its answer', () => {
    const { storage } = buildStorage(JSON.stringify([CLICK]));
    const sent = readUnclaimedRequests(storage, 'lepin-2027');
    keepUnclaimedRequest(storage, OTHER_TAB_CLICK);
    replaceLookedUpRequests(
      storage,
      sent.map(({ requestId }) => requestId),
      [{ ...CLICK, waitlistPosition: 1 }],
    );
    expect(readUnclaimedRequests(storage, 'lepin-2027')).toEqual([
      { ...CLICK, waitlistPosition: 1 },
      OTHER_TAB_CLICK,
    ]);
  });

  it('forgets one click once it is claimed or lost, and keeps the others', () => {
    const { storage } = buildStorage(JSON.stringify([CLICK, OTHER_TAB_CLICK]));
    forgetUnclaimedRequest(storage, CLICK.requestId);
    expect(readUnclaimedRequests(storage, 'lepin-2027')).toEqual([OTHER_TAB_CLICK]);
  });
});

describe('isClaimOpen', () => {
  const deadlineMs = new Date('2027-01-17T11:10:00.000Z').getTime();

  it('keeps a click claimable until its deadline, and not at it', () => {
    expect(isClaimOpen(CLICK, deadlineMs - 1)).toBe(true);
    expect(isClaimOpen(CLICK, deadlineMs)).toBe(false);
  });

  it('counts the time left to claim down to zero, never below, and none without a deadline', () => {
    expect(selectClaimTimeLeftMs(CLICK, deadlineMs - 61_000)).toBe(61_000);
    expect(selectClaimTimeLeftMs(CLICK, deadlineMs + 1)).toBe(0);
    expect(selectClaimTimeLeftMs({ ...CLICK, claimDeadline: null }, -61_000)).toBe(0);
  });

  it('claims an open click that is not withdrawn', () => {
    expect(isClaimable(CLICK, deadlineMs - 1)).toBe(true);
    expect(isClaimable(CLICK, deadlineMs)).toBe(false);
    expect(isClaimable({ ...CLICK, status: 'withdrawn' }, deadlineMs - 1)).toBe(false);
  });

  it('shows a click past its deadline as expired, and a withdrawn click as withdrawn', () => {
    expect(selectShownClaimStatus(CLICK, deadlineMs - 1)).toBe('waitlisted');
    expect(selectShownClaimStatus(CLICK, deadlineMs)).toBe('expired');
    expect(selectShownClaimStatus({ ...CLICK, status: 'withdrawn' }, deadlineMs - 1)).toBe(
      'withdrawn',
    );
    expect(selectShownClaimStatus({ ...CLICK, status: 'withdrawn' }, deadlineMs)).toBe('withdrawn');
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

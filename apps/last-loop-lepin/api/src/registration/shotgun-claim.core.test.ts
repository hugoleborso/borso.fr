import type { SeatStatus } from '@domain/seat-allocation.core';
import { describe, expect, it } from 'vitest';
import type { ShotgunRequestRecord } from './registration.types';
import {
  buildClaimTeam,
  buildRequestOwnership,
  hashClaimToken,
  hasClaimedRequest,
  isClaimedRequestKept,
  isPlaceEnded,
  isRequestClaimed,
  listRequestAccountIds,
  listWithdrawnOnClaim,
  projectUnclaimedRequestView,
  selectKeptReference,
  selectReadableClicks,
  selectRequestClaimStep,
  selectUnclaimedReadRefusal,
} from './shotgun-claim.core';

const NOW = new Date('2027-01-17T11:05:00Z');

function request(overrides: Partial<ShotgunRequestRecord> = {}): ShotgunRequestRecord {
  return {
    id: 'request-1',
    editionSlug: 'lepin-2027',
    accountId: 'camille',
    claimTokenSha256: null,
    claimDeadline: null,
    pendingTeamName: null,
    kind: 'solo',
    teamId: null,
    requestedAt: new Date('2027-01-17T11:00:00Z'),
    holdingSince: new Date('2027-01-17T11:00:00Z'),
    expiredAt: null,
    withdrawnAt: null,
    paymentMethod: 'transfer',
    paymentReference: '3L-K7QM',
    paymentStatus: 'unpaid',
    transferDeclaredAt: null,
    paidAt: null,
    paidByAccountId: null,
    paidAmountCents: null,
    refundedAt: null,
    refundedByAccountId: null,
    runnerSlug: null,
    ...overrides,
  };
}

function atSecond(second: number): Date {
  return new Date(`2027-01-17T11:00:0${second}Z`);
}

function placed(id: string, second: number, status: SeatStatus, isPaid = false) {
  return {
    request: { id, requestedAt: atSecond(second), paymentStatus: isPaid ? 'paid' : 'unpaid' },
    status,
  } as const;
}

function held(id: string, second: number, status: SeatStatus, isPaid = false) {
  return { ...placed(id, second, status, isPaid), role: 'solo' as const };
}

describe('signed-out clicks', () => {
  const CLAIM_DEADLINE = new Date('2027-01-17T11:10:00Z');
  const TOKEN_HASH = hashClaimToken('token-of-this-browser');
  const UNCLAIMED = request({
    accountId: null,
    paymentReference: null,
    claimTokenSha256: TOKEN_HASH,
    claimDeadline: CLAIM_DEADLINE,
  });
  const ATTEMPT = { accountId: 'camille', claimTokenSha256: TOKEN_HASH, now: NOW };

  it('hashes a claim token to the hex SHA-256 of its text', () => {
    expect(hashClaimToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('gives a signed-in click to its account, and a signed-out one a token hash and 10 minutes', () => {
    expect(
      buildRequestOwnership({ kind: 'account', accountId: 'camille' }, 'Les Lents', NOW),
    ).toEqual({
      accountId: 'camille',
      claimTokenSha256: null,
      claimDeadline: null,
      pendingTeamName: null,
    });
    expect(
      buildRequestOwnership({ kind: 'browser', claimTokenSha256: TOKEN_HASH }, 'Les Lents', NOW),
    ).toEqual({
      accountId: null,
      claimTokenSha256: TOKEN_HASH,
      claimDeadline: new Date('2027-01-17T11:15:00Z'),
      pendingTeamName: 'Les Lents',
    });
  });

  it('claims an open click with its token, and answers the same account claiming it again', () => {
    expect(selectRequestClaimStep(UNCLAIMED, ATTEMPT)).toEqual({ kind: 'claim' });
    expect(selectRequestClaimStep({ ...UNCLAIMED, accountId: 'camille' }, ATTEMPT)).toEqual({
      kind: 'already-claimed',
    });
  });

  it.each([
    [
      'a token of another browser',
      { claimTokenSha256: hashClaimToken('other') },
      'claim-token-invalid',
    ],
    ['a click made signed in', { claimTokenSha256: null }, 'claim-token-invalid'],
    ['a click another account claimed', { accountId: 'louis' }, 'click-already-claimed'],
    ['a click past its deadline', { claimDeadline: NOW }, 'claim-expired'],
    ['a click with no deadline', { claimDeadline: null }, 'claim-expired'],
    ['an expired click', { expiredAt: NOW }, 'claim-expired'],
    ['a withdrawn click', { withdrawnAt: NOW }, 'claim-expired'],
  ] as const)('refuses to claim %s', (_name, overrides, reason) => {
    expect(selectRequestClaimStep({ ...UNCLAIMED, ...overrides }, ATTEMPT)).toEqual({
      kind: 'refused',
      reason,
    });
  });

  it('claims a click one millisecond before its deadline', () => {
    expect(
      selectRequestClaimStep(UNCLAIMED, {
        ...ATTEMPT,
        now: new Date(CLAIM_DEADLINE.getTime() - 1),
      }),
    ).toEqual({ kind: 'claim' });
  });

  describe('the click an account keeps', () => {
    it('keeps the older of two places that rank alike', () => {
      expect(isClaimedRequestKept(placed('b', 1, 'holding'), held('x', 2, 'holding'))).toBe(true);
      expect(isClaimedRequestKept(placed('b', 1, 'holding'), held('x', 0, 'holding'))).toBe(false);
      expect(isClaimedRequestKept(placed('x', 1, 'holding'), held('x', 1, 'holding'))).toBe(false);
    });

    it('keeps a held seat before a waitlist place, whatever their age', () => {
      expect(isClaimedRequestKept(placed('b', 1, 'waitlisted'), held('x', 2, 'holding'))).toBe(
        false,
      );
      expect(isClaimedRequestKept(placed('b', 2, 'holding'), held('x', 1, 'waitlisted'))).toBe(
        true,
      );
    });

    it('keeps a confirmed place first, and a live place before an ended one', () => {
      expect(isClaimedRequestKept(placed('b', 2, 'confirmed'), held('x', 1, 'holding'))).toBe(true);
      expect(isClaimedRequestKept(placed('b', 2, 'holding'), held('x', 1, 'confirmed'))).toBe(
        false,
      );
      for (const ended of ['expired', 'withdrawn', 'refunded'] as const) {
        expect(isClaimedRequestKept(placed('b', 2, 'waitlisted'), held('x', 1, ended))).toBe(true);
        expect(isClaimedRequestKept(placed('b', 1, ended), held('x', 2, ended))).toBe(true);
      }
    });

    it('always keeps a paid place and a live relay membership', () => {
      expect(isClaimedRequestKept(placed('b', 1, 'holding'), held('x', 2, 'confirmed', true))).toBe(
        false,
      );
      expect(isClaimedRequestKept(placed('b', 1, 'holding'), held('x', 2, 'holding', true))).toBe(
        false,
      );
      expect(isClaimedRequestKept(placed('b', 1, 'holding'), held('x', 2, 'withdrawn', true))).toBe(
        true,
      );
      expect(
        isClaimedRequestKept(placed('b', 1, 'holding'), {
          ...held('x', 2, 'withdrawn'),
          role: 'relay-member',
        }),
      ).toBe(true);
      expect(
        isClaimedRequestKept(placed('b', 1, 'holding'), {
          ...held('x', 2, 'waitlisted'),
          role: 'relay-member',
        }),
      ).toBe(false);
      expect(
        isClaimedRequestKept(placed('b', 1, 'holding'), {
          ...held('x', 2, 'waitlisted'),
          role: 'relay-captain',
        }),
      ).toBe(true);
    });

    it('withdraws the place it drops only while that place is live', () => {
      expect(listWithdrawnOnClaim(placed('x', 1, 'holding'))).toEqual(['x']);
      expect(listWithdrawnOnClaim(placed('x', 1, 'waitlisted'))).toEqual(['x']);
      for (const ended of ['confirmed', 'expired', 'withdrawn', 'refunded'] as const) {
        expect(listWithdrawnOnClaim(placed('x', 1, ended))).toEqual([]);
      }
    });

    it('lets a runner click again once the place ended, never while it is live or a bib', () => {
      for (const ended of ['expired', 'withdrawn', 'refunded'] as const) {
        expect(isPlaceEnded(ended)).toBe(true);
      }
      for (const live of ['holding', 'waitlisted', 'confirmed'] as const) {
        expect(isPlaceEnded(live)).toBe(false);
      }
    });

    it('keeps the reference of a place the account made alone, and draws one otherwise', () => {
      expect(selectKeptReference(request(), 'camille', false)).toBe('3L-K7QM');
      expect(selectKeptReference(request(), 'camille', true)).toBeNull();
      expect(selectKeptReference(request(), 'louis', false)).toBeNull();
      expect(selectKeptReference(null, 'camille', false)).toBeNull();
      expect(selectKeptReference(request({ paymentReference: null }), 'camille', false)).toBeNull();
    });
  });

  it('reads an unclaimed click only with its own token, and never once claimed', () => {
    expect(selectUnclaimedReadRefusal(UNCLAIMED, TOKEN_HASH)).toBeNull();
    expect(selectUnclaimedReadRefusal(UNCLAIMED, hashClaimToken('other'))).toBe(
      'claim-token-invalid',
    );
    expect(selectUnclaimedReadRefusal({ ...UNCLAIMED, accountId: 'camille' }, TOKEN_HASH)).toBe(
      'click-already-claimed',
    );
  });

  it('reads back only the clicks still unclaimed whose token matches', () => {
    const other = request({ id: 'request-2', accountId: null, paymentReference: null });
    const clicks = [
      { requestId: 'request-1', claimToken: 'token-of-this-browser' },
      { requestId: 'request-2', claimToken: 'token-of-this-browser' },
      { requestId: 'request-3', claimToken: 'token-of-this-browser' },
    ];
    expect(selectReadableClicks([UNCLAIMED, other], clicks)).toEqual([
      { request: UNCLAIMED, claimToken: 'token-of-this-browser' },
    ]);
  });

  it('builds the team a relay click named, at the claim, and none for a solo click', () => {
    expect(
      buildClaimTeam(
        { editionSlug: 'lepin-2027', pendingTeamName: 'Les Lents' },
        'team-1',
        'camille',
        NOW,
      ),
    ).toEqual({
      id: 'team-1',
      editionSlug: 'lepin-2027',
      name: 'Les Lents',
      captainAccountId: 'camille',
      createdAt: NOW,
    });
    expect(
      buildClaimTeam(
        { editionSlug: 'lepin-2027', pendingTeamName: null },
        'team-1',
        'camille',
        NOW,
      ),
    ).toBeNull();
  });

  it('lists the account of a claimed request, and none for an unclaimed one', () => {
    expect(listRequestAccountIds(request())).toEqual(['camille']);
    expect(listRequestAccountIds(UNCLAIMED)).toEqual([]);
    expect(isRequestClaimed(request())).toBe(true);
    expect(isRequestClaimed(UNCLAIMED)).toBe(false);
    expect(isRequestClaimed({ ...UNCLAIMED, accountId: 'camille', paymentReference: null })).toBe(
      false,
    );
    expect(isRequestClaimed({ ...UNCLAIMED, paymentReference: '3L-AB2C' })).toBe(false);
  });

  it('finds a request among those of the edition only once an account has claimed it', () => {
    const claimed = request({ id: 'claimed' });
    const requests = [claimed, { ...UNCLAIMED, id: 'unclaimed' }];

    expect(hasClaimedRequest(requests, 'claimed')).toBe(true);
    expect(hasClaimedRequest(requests, 'unclaimed')).toBe(false);
    expect(hasClaimedRequest(requests, 'deleted')).toBe(false);
  });

  it('shows a signed-out clicker the rank, the waiting place, the claim deadline it holds and the token', () => {
    const heldDeadline = new Date(CLAIM_DEADLINE.getTime() + 1);
    expect(
      projectUnclaimedRequestView({
        request: { ...UNCLAIMED, claimDeadline: heldDeadline },
        allocation: { requestId: 'request-1', status: 'waitlisted', rank: 3, deadline: null },
        waitlistPosition: 1,
        claimToken: 'token-of-this-browser',
      }),
    ).toEqual({
      requestId: 'request-1',
      editionSlug: 'lepin-2027',
      kind: 'solo',
      status: 'waitlisted',
      rank: 3,
      waitlistPosition: 1,
      claimDeadline: heldDeadline.toISOString(),
      claimToken: 'token-of-this-browser',
    });
    expect(
      projectUnclaimedRequestView({
        request: { ...UNCLAIMED, claimDeadline: null },
        allocation: { requestId: 'request-1', status: 'withdrawn', rank: null, deadline: null },
        waitlistPosition: null,
        claimToken: 'token-of-this-browser',
      }).claimDeadline,
    ).toBeNull();
  });
});

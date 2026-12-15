import { describe, expect, it } from 'vitest';
import type { ShotgunRequestRecord } from './registration.types';
import {
  buildClaimTeam,
  buildRequestOwnership,
  hashClaimToken,
  isClaimedRequestKept,
  isRequestClaimed,
  listRequestAccountIds,
  projectUnclaimedRequestView,
  selectRequestClaimStep,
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

describe('signed-out clicks', () => {
  const CLAIM_DEADLINE = new Date('2027-01-17T11:10:00Z');
  const TOKEN_HASH = hashClaimToken('token-of-this-browser');
  const UNCLAIMED = request({
    accountId: null,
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

  it('keeps the older of a claimed click and the place an account holds, unless that place is paid or a relay membership', () => {
    const claimed = request({ id: 'b', requestedAt: new Date('2027-01-17T11:00:01Z') });
    const claim = {
      editionSlug: 'lepin-2027',
      accountId: 'camille',
      role: 'solo' as const,
      shotgunRequestId: 'x',
      teamId: null,
    };
    const older = request({ id: 'x', requestedAt: new Date('2027-01-17T11:00:00Z') });
    const newer = request({ id: 'x', requestedAt: new Date('2027-01-17T11:00:02Z') });
    expect(isClaimedRequestKept(claimed, [])).toBe(true);
    expect(isClaimedRequestKept(claimed, [{ claim, request: newer }])).toBe(true);
    expect(isClaimedRequestKept(claimed, [{ claim, request: older }])).toBe(false);
    expect(isClaimedRequestKept(claimed, [{ claim, request: claimed }])).toBe(false);
    expect(
      isClaimedRequestKept(claimed, [{ claim, request: { ...newer, paymentStatus: 'paid' } }]),
    ).toBe(false);
    expect(
      isClaimedRequestKept(claimed, [
        { claim: { ...claim, role: 'relay-member' }, request: newer },
      ]),
    ).toBe(false);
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
  });

  it('shows a signed-out clicker the rank, the waiting place, the claim deadline and the token', () => {
    expect(
      projectUnclaimedRequestView({
        request: UNCLAIMED,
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
      claimDeadline: CLAIM_DEADLINE.toISOString(),
      claimToken: 'token-of-this-browser',
    });
  });
});

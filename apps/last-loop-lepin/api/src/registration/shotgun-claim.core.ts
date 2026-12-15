import { createHash } from 'node:crypto';
import { buildClaimDeadline } from '@domain/registration-limits.core';
import { compareByArrival, type SeatAllocation } from '@domain/seat-allocation.core';
import { isRequestPaid } from './registration.core';
import type {
  HeldPlace,
  RequestClaimStep,
  ShotgunRequestOwner,
  ShotgunRequestRecord,
  Team,
  UnclaimedRequestView,
} from './registration.types';

export function hashClaimToken(claimToken: string): string {
  return createHash('sha256').update(claimToken).digest('hex');
}

export type RequestOwnership = Pick<
  ShotgunRequestRecord,
  'accountId' | 'claimTokenSha256' | 'claimDeadline' | 'pendingTeamName'
>;

// @FollowsBlueprint core-decision
export function buildRequestOwnership(
  owner: ShotgunRequestOwner,
  teamName: string | null,
  now: Date,
): RequestOwnership {
  if (owner.kind === 'account') {
    return {
      accountId: owner.accountId,
      claimTokenSha256: null,
      claimDeadline: null,
      pendingTeamName: null,
    };
  }
  return {
    accountId: null,
    claimTokenSha256: owner.claimTokenSha256,
    claimDeadline: buildClaimDeadline(now),
    pendingTeamName: teamName,
  };
}

export interface ClaimAttempt {
  readonly accountId: string;
  readonly claimTokenSha256: string;
  readonly now: Date;
}

function isClaimClosed(
  request: Pick<ShotgunRequestRecord, 'claimDeadline' | 'expiredAt' | 'withdrawnAt'>,
  now: Date,
): boolean {
  if (request.expiredAt !== null || request.withdrawnAt !== null) return true;
  return request.claimDeadline === null || request.claimDeadline.getTime() <= now.getTime();
}

// @FollowsBlueprint core-decision
export function selectRequestClaimStep(
  request: Pick<
    ShotgunRequestRecord,
    'accountId' | 'claimTokenSha256' | 'claimDeadline' | 'expiredAt' | 'withdrawnAt'
  >,
  attempt: ClaimAttempt,
): RequestClaimStep {
  if (request.claimTokenSha256 !== attempt.claimTokenSha256) {
    return { kind: 'refused', reason: 'claim-token-invalid' };
  }
  if (request.accountId === attempt.accountId) return { kind: 'already-claimed' };
  if (request.accountId !== null) return { kind: 'refused', reason: 'click-already-claimed' };
  if (isClaimClosed(request, attempt.now)) return { kind: 'refused', reason: 'claim-expired' };
  return { kind: 'claim' };
}

// @FollowsBlueprint core-decision
export function isClaimedRequestKept(
  request: Pick<ShotgunRequestRecord, 'id' | 'requestedAt'>,
  heldPlaces: readonly HeldPlace[],
): boolean {
  return heldPlaces.every(
    (held) =>
      held.claim.role !== 'relay-member' &&
      !isRequestPaid(held.request) &&
      compareByArrival(request, held.request) < 0,
  );
}

export function buildClaimTeam(
  request: Pick<ShotgunRequestRecord, 'editionSlug' | 'pendingTeamName'>,
  teamId: string,
  captainAccountId: string,
  now: Date,
): Team | null {
  if (request.pendingTeamName === null) return null;
  return {
    id: teamId,
    editionSlug: request.editionSlug,
    name: request.pendingTeamName,
    captainAccountId,
    createdAt: now,
  };
}

export type ClaimedShotgunRequest = ShotgunRequestRecord & { readonly accountId: string };

export function isRequestClaimed(request: ShotgunRequestRecord): request is ClaimedShotgunRequest {
  return request.accountId !== null;
}

export function listRequestAccountIds(
  request: Pick<ShotgunRequestRecord, 'accountId'>,
): readonly string[] {
  return request.accountId === null ? [] : [request.accountId];
}

export interface UnclaimedRequestFacts {
  readonly request: ShotgunRequestRecord;
  readonly allocation: SeatAllocation;
  readonly waitlistPosition: number | null;
  readonly claimToken: string;
}

// @FollowsBlueprint core-view-projection
export function projectUnclaimedRequestView(facts: UnclaimedRequestFacts): UnclaimedRequestView {
  return {
    requestId: facts.request.id,
    editionSlug: facts.request.editionSlug,
    kind: facts.request.kind,
    status: facts.allocation.status,
    rank: facts.allocation.rank,
    waitlistPosition: facts.waitlistPosition,
    claimDeadline: buildClaimDeadline(facts.request.requestedAt).toISOString(),
    claimToken: facts.claimToken,
  };
}

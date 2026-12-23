import { createHash } from 'node:crypto';
import { buildClaimDeadline } from '@domain/registration-limits.core';
import {
  compareByArrival,
  type SeatAllocation,
  type SeatStatus,
} from '@domain/seat-allocation.core';
import { isRequestPaid } from './registration.core';
import type {
  ClaimedShotgunRequest,
  ParticipantRole,
  RegistrationRefusal,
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

export interface PlacedRequest {
  readonly request: Pick<ShotgunRequestRecord, 'id' | 'requestedAt' | 'paymentStatus'>;
  readonly status: SeatStatus;
}

export interface HeldPlacement extends PlacedRequest {
  readonly role: ParticipantRole;
}

const PLACEMENT_ORDER_BY_STATUS = {
  confirmed: 0,
  holding: 1,
  waitlisted: 2,
  expired: 3,
  withdrawn: 3,
  refunded: 3,
} as const satisfies Readonly<Record<SeatStatus, number>>;

function compareByPlacement(left: PlacedRequest, right: PlacedRequest): number {
  const byStatus = PLACEMENT_ORDER_BY_STATUS[left.status] - PLACEMENT_ORDER_BY_STATUS[right.status];
  return byStatus === 0 ? compareByArrival(left.request, right.request) : byStatus;
}

const ENDED_STATUSES: ReadonlySet<SeatStatus> = new Set(['expired', 'withdrawn', 'refunded']);

export function isPlaceEnded(status: SeatStatus): boolean {
  return ENDED_STATUSES.has(status);
}

// @FollowsBlueprint core-decision
export function isClaimedRequestKept(claimed: PlacedRequest, held: HeldPlacement): boolean {
  if (isPlaceEnded(held.status)) return true;
  if (held.role === 'relay-member' || isRequestPaid(held.request)) return false;
  return compareByPlacement(claimed, held) < 0;
}

const WITHDRAWABLE_STATUSES: ReadonlySet<SeatStatus> = new Set(['holding', 'waitlisted']);

export function listWithdrawnOnClaim(held: PlacedRequest): readonly string[] {
  return WITHDRAWABLE_STATUSES.has(held.status) ? [held.request.id] : [];
}

// @FollowsBlueprint core-decision
export function selectKeptReference(
  former: Pick<ShotgunRequestRecord, 'accountId' | 'paymentReference'> | null,
  accountId: string,
  isFormerShared: boolean,
): string | null {
  if (former === null || isFormerShared || former.accountId !== accountId) return null;
  return former.paymentReference;
}

// @FollowsBlueprint core-decision
export function selectUnclaimedReadRefusal(
  request: Pick<ShotgunRequestRecord, 'accountId' | 'claimTokenSha256'>,
  claimTokenSha256: string,
): RegistrationRefusal | null {
  if (request.claimTokenSha256 !== claimTokenSha256) return 'claim-token-invalid';
  if (request.accountId !== null) return 'click-already-claimed';
  return null;
}

export interface ReadableClick {
  readonly request: ShotgunRequestRecord;
  readonly claimToken: string;
}

// @FollowsBlueprint core-decision
export function selectReadableClicks(
  requests: readonly ShotgunRequestRecord[],
  clicks: readonly { readonly requestId: string; readonly claimToken: string }[],
): readonly ReadableClick[] {
  return clicks.flatMap((click) =>
    requests
      .filter(
        (request) =>
          request.id === click.requestId &&
          selectUnclaimedReadRefusal(request, hashClaimToken(click.claimToken)) === null,
      )
      .map((request) => ({ request, claimToken: click.claimToken })),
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

export function isRequestClaimed(request: ShotgunRequestRecord): request is ClaimedShotgunRequest {
  return request.accountId !== null && request.paymentReference !== null;
}

export function hasClaimedRequest(
  requests: readonly ShotgunRequestRecord[],
  requestId: string,
): boolean {
  return requests.some((request) => request.id === requestId && isRequestClaimed(request));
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
    claimDeadline: facts.request.claimDeadline?.toISOString() ?? null,
    claimToken: facts.claimToken,
  };
}

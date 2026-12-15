import {
  buildPaymentDeadline,
  buildPaymentReminderMoment,
  type RegistrationKind,
} from './registration-limits.core';

export type PaymentStatus = 'unpaid' | 'declared' | 'paid' | 'refunded';

export type SeatStatus =
  | 'waitlisted'
  | 'holding'
  | 'confirmed'
  | 'expired'
  | 'withdrawn'
  | 'refunded';

export interface SeatRequest {
  readonly id: string;
  readonly kind: RegistrationKind;
  readonly requestedAt: Date;
  readonly holdingSince: Date | null;
  readonly expiredAt: Date | null;
  readonly withdrawnAt: Date | null;
  readonly paymentStatus: PaymentStatus;
  readonly claimDeadline: Date | null;
}

export interface SeatCounts {
  readonly solo: number;
  readonly relay: number;
}

export interface HoldingAllocation {
  readonly requestId: string;
  readonly status: 'holding';
  readonly rank: number;
  readonly deadline: Date;
}

export interface QueuedAllocation {
  readonly requestId: string;
  readonly status: 'confirmed' | 'waitlisted';
  readonly rank: number;
  readonly deadline: null;
}

type InactiveStatus = Extract<SeatStatus, 'refunded' | 'withdrawn' | 'expired'>;

export interface InactiveAllocation {
  readonly requestId: string;
  readonly status: InactiveStatus;
  readonly rank: null;
  readonly deadline: null;
}

export type SeatAllocation = HoldingAllocation | QueuedAllocation | InactiveAllocation;

export interface SweepActions {
  readonly lose: readonly string[];
  readonly expire: readonly string[];
  readonly startHolding: readonly string[];
  readonly releaseHolding: readonly string[];
  readonly remindPayment: readonly string[];
}

const INACTIVE_STATUS_RULES: readonly {
  readonly status: InactiveStatus;
  readonly applies: (request: SeatRequest) => boolean;
}[] = [
  { status: 'refunded', applies: (request) => request.paymentStatus === 'refunded' },
  { status: 'withdrawn', applies: (request) => request.withdrawnAt !== null },
  { status: 'expired', applies: (request) => request.expiredAt !== null },
];

function selectInactiveStatus(request: SeatRequest): InactiveStatus | null {
  return INACTIVE_STATUS_RULES.find((rule) => rule.applies(request))?.status ?? null;
}

function isActive(request: SeatRequest): boolean {
  return selectInactiveStatus(request) === null;
}

function isPaid(request: SeatRequest): boolean {
  return request.paymentStatus === 'paid';
}

export function compareByArrival(
  left: Pick<SeatRequest, 'id' | 'requestedAt'>,
  right: Pick<SeatRequest, 'id' | 'requestedAt'>,
): number {
  const byTime = left.requestedAt.getTime() - right.requestedAt.getTime();
  return byTime === 0 ? left.id.localeCompare(right.id) : byTime;
}

function collectHolderIds(queue: readonly SeatRequest[], seats: number): ReadonlySet<string> {
  const freeSeats = Math.max(seats - queue.filter(isPaid).length, 0);
  const unpaidIds = queue.filter((request) => !isPaid(request)).map((request) => request.id);
  return new Set(unpaidIds.slice(0, freeSeats));
}

function allocateActiveSeats(
  queue: readonly SeatRequest[],
  seats: number,
  now: Date,
): readonly SeatAllocation[] {
  const holderIds = collectHolderIds(queue, seats);
  return queue.map((request, index): SeatAllocation => {
    const rank = index + 1;
    if (isPaid(request))
      return { requestId: request.id, status: 'confirmed', rank, deadline: null };
    if (!holderIds.has(request.id)) {
      return { requestId: request.id, status: 'waitlisted', rank, deadline: null };
    }
    return {
      requestId: request.id,
      status: 'holding',
      rank,
      deadline: buildPaymentDeadline(request.holdingSince ?? now),
    };
  });
}

function listInactiveAllocations(requests: readonly SeatRequest[]): readonly SeatAllocation[] {
  return requests.flatMap((request): SeatAllocation[] => {
    const status = selectInactiveStatus(request);
    return status === null ? [] : [{ requestId: request.id, status, rank: null, deadline: null }];
  });
}

function allocateKind(
  requests: readonly SeatRequest[],
  seats: number,
  now: Date,
): readonly SeatAllocation[] {
  const queue = requests.filter(isActive).toSorted(compareByArrival);
  return [...allocateActiveSeats(queue, seats, now), ...listInactiveAllocations(requests)];
}

// @FollowsBlueprint domain-shared-selection
export function allocateSeats(
  requests: readonly SeatRequest[],
  seats: SeatCounts,
  now: Date,
): readonly SeatAllocation[] {
  const solo = requests.filter((request) => request.kind === 'solo');
  const relay = requests.filter((request) => request.kind === 'relay');
  return [...allocateKind(solo, seats.solo, now), ...allocateKind(relay, seats.relay, now)];
}

const SEAT_TAKING_STATUSES: ReadonlySet<SeatStatus> = new Set(['holding', 'confirmed']);

function countSeatsLeftOfKind(
  kind: RegistrationKind,
  requests: readonly Pick<SeatRequest, 'id' | 'kind'>[],
  takenIds: ReadonlySet<string>,
  seats: number,
): number {
  const taken = requests.filter((request) => request.kind === kind && takenIds.has(request.id));
  return Math.max(seats - taken.length, 0);
}

// @FollowsBlueprint domain-shared-selection
export function countSeatsLeft(
  requests: readonly Pick<SeatRequest, 'id' | 'kind'>[],
  allocations: readonly SeatAllocation[],
  seats: SeatCounts,
): SeatCounts {
  const takenIds = new Set(
    allocations
      .filter((allocation) => SEAT_TAKING_STATUSES.has(allocation.status))
      .map((allocation) => allocation.requestId),
  );
  return {
    solo: countSeatsLeftOfKind('solo', requests, takenIds, seats.solo),
    relay: countSeatsLeftOfKind('relay', requests, takenIds, seats.relay),
  };
}

export function isHolding(allocation: SeatAllocation): allocation is HoldingAllocation {
  return allocation.status === 'holding';
}

function listHoldingIds(
  allocations: readonly SeatAllocation[],
  isChosen: (allocation: HoldingAllocation) => boolean,
): readonly string[] {
  return allocations
    .filter(isHolding)
    .filter(isChosen)
    .map((allocation) => allocation.requestId);
}

const LOSABLE_STATUSES: ReadonlySet<SeatStatus> = new Set(['holding', 'waitlisted', 'withdrawn']);

function listLostClickIds(
  requests: readonly SeatRequest[],
  seats: SeatCounts,
  now: Date,
): readonly string[] {
  const pastClaimDeadlineIds = new Set(
    requests
      .filter(
        (request) =>
          request.claimDeadline !== null && request.claimDeadline.getTime() <= now.getTime(),
      )
      .map((request) => request.id),
  );
  return allocateSeats(requests, seats, now)
    .filter(
      (allocation) =>
        LOSABLE_STATUSES.has(allocation.status) && pastClaimDeadlineIds.has(allocation.requestId),
    )
    .map((allocation) => allocation.requestId);
}

function listExpiringIds(allocations: readonly SeatAllocation[], now: Date): readonly string[] {
  return listHoldingIds(
    allocations,
    (allocation) => allocation.deadline.getTime() <= now.getTime(),
  );
}

// @FollowsBlueprint domain-shared-selection
export function selectSweepActions(
  requests: readonly SeatRequest[],
  seats: SeatCounts,
  now: Date,
): SweepActions {
  const lose = listLostClickIds(requests, seats, now);
  const lost = new Set(lose);
  const kept = requests.filter((request) => !lost.has(request.id));
  const expire = listExpiringIds(allocateSeats(kept, seats, now), now);
  const expiring = new Set(expire);
  const afterExpiry = kept.filter((request) => !expiring.has(request.id));
  const writtenHolderIds = new Set(
    afterExpiry.filter((request) => request.holdingSince !== null).map((request) => request.id),
  );
  const after = allocateSeats(afterExpiry, seats, now);
  return {
    lose,
    expire,
    startHolding: listHoldingIds(
      after,
      (allocation) => !writtenHolderIds.has(allocation.requestId),
    ),
    releaseHolding: after
      .filter(
        (allocation) =>
          allocation.status === 'waitlisted' && writtenHolderIds.has(allocation.requestId),
      )
      .map((allocation) => allocation.requestId),
    remindPayment: listHoldingIds(
      after,
      (allocation) =>
        writtenHolderIds.has(allocation.requestId) &&
        buildPaymentReminderMoment(allocation.deadline).getTime() <= now.getTime(),
    ),
  };
}

// @FollowsBlueprint domain-shared-selection
export function selectWaitlistPosition(
  requests: readonly Pick<SeatRequest, 'id' | 'kind'>[],
  allocations: readonly SeatAllocation[],
  requestId: string,
): number | null {
  const own = allocations.find((allocation) => allocation.requestId === requestId);
  if (own?.status !== 'waitlisted') return null;
  const kind = requests.find((request) => request.id === requestId)?.kind;
  if (kind === undefined) return null;
  const sameKindIds = new Set(
    requests.filter((request) => request.kind === kind).map((request) => request.id),
  );
  return allocations.filter(
    (allocation) =>
      allocation.status === 'waitlisted' &&
      sameKindIds.has(allocation.requestId) &&
      allocation.rank <= own.rank,
  ).length;
}

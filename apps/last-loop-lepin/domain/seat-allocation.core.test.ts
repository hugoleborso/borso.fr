import { describe, expect, it } from 'vitest';
import {
  allocateSeats,
  compareByArrival,
  countSeatsLeft,
  isHolding,
  type SeatRequest,
  selectSweepActions,
  selectWaitlistPosition,
} from './seat-allocation.core';

const OPENING = new Date('2027-01-17T12:00:00Z');
const NOW = new Date('2027-01-17T12:05:00Z');
const HOUR_MS = 3_600_000;

function hoursAfterOpening(hours: number): Date {
  return new Date(OPENING.getTime() + hours * HOUR_MS);
}

function request(id: string, overrides: Partial<SeatRequest> = {}): SeatRequest {
  return {
    id,
    kind: 'solo',
    requestedAt: OPENING,
    holdingSince: null,
    expiredAt: null,
    withdrawnAt: null,
    paymentStatus: 'unpaid',
    claimDeadline: null,
    ...overrides,
  };
}

function statusById(requests: readonly SeatRequest[], seats = { solo: 2, relay: 1 }, now = NOW) {
  return Object.fromEntries(
    allocateSeats(requests, seats, now).map((allocation) => [allocation.requestId, allocation]),
  );
}

// @FollowsBlueprint test-pure-unit
describe('allocateSeats', () => {
  it('ranks by request time, then by id when two clicks share a millisecond', () => {
    const allocation = statusById([
      request('c', { requestedAt: hoursAfterOpening(1) }),
      request('b'),
      request('a'),
    ]);
    expect(allocation.a).toMatchObject({ status: 'holding', rank: 1 });
    expect(allocation.b).toMatchObject({ status: 'holding', rank: 2 });
    expect(allocation.c).toMatchObject({ status: 'waitlisted', rank: 3, deadline: null });
  });

  it('ranks an earlier click first even when its id sorts last', () => {
    const allocation = statusById(
      [request('a', { requestedAt: hoursAfterOpening(1) }), request('z')],
      { solo: 1, relay: 0 },
    );
    expect(allocation.z).toMatchObject({ status: 'holding', rank: 1 });
    expect(allocation.a).toMatchObject({ status: 'waitlisted', rank: 2 });
  });

  it('gives the seats a paid request leaves free to the unpaid ones behind it', () => {
    const allocation = statusById([
      request('a', { paymentStatus: 'paid' }),
      request('b', { requestedAt: hoursAfterOpening(1) }),
      request('c', { requestedAt: hoursAfterOpening(2) }),
    ]);
    expect(allocation.a).toMatchObject({ status: 'confirmed', rank: 1 });
    expect(allocation.b).toMatchObject({ status: 'holding', rank: 2 });
    expect(allocation.c).toMatchObject({ status: 'waitlisted', rank: 3 });
  });

  it('answers one allocation per request, the active ones first', () => {
    const allocations = allocateSeats(
      [request('a', { withdrawnAt: NOW }), request('b')],
      { solo: 1, relay: 0 },
      NOW,
    );
    expect(allocations.map((allocation) => [allocation.requestId, allocation.status])).toEqual([
      ['b', 'holding'],
      ['a', 'withdrawn'],
    ]);
  });

  it('gives a holder 72 hours from the written holding time, or from now while none is written', () => {
    const allocation = statusById([
      request('a', { holdingSince: OPENING }),
      request('b', { requestedAt: hoursAfterOpening(0.5) }),
    ]);
    expect(allocation.a?.deadline).toEqual(hoursAfterOpening(72));
    expect(allocation.b?.deadline).toEqual(new Date(NOW.getTime() + 72 * HOUR_MS));
  });

  it('keeps a paid request confirmed even past the seat count, and counts it against the seats', () => {
    const allocation = statusById(
      [
        request('a'),
        request('b', { requestedAt: hoursAfterOpening(1), paymentStatus: 'paid' }),
        request('c', { requestedAt: hoursAfterOpening(2), paymentStatus: 'paid' }),
      ],
      { solo: 1, relay: 0 },
    );
    expect(allocation.a).toMatchObject({ status: 'waitlisted', rank: 1 });
    expect(allocation.b).toMatchObject({ status: 'confirmed', rank: 2, deadline: null });
    expect(allocation.c).toMatchObject({ status: 'confirmed', rank: 3 });
  });

  it('gives withdrawn, refunded and expired requests no seat and no rank', () => {
    const allocation = statusById([
      request('a', { withdrawnAt: NOW }),
      request('b', { paymentStatus: 'refunded', withdrawnAt: NOW }),
      request('c', { expiredAt: NOW }),
      request('d', { requestedAt: hoursAfterOpening(3) }),
    ]);
    expect(allocation.a).toMatchObject({ status: 'withdrawn', rank: null });
    expect(allocation.b).toMatchObject({ status: 'refunded', rank: null });
    expect(allocation.c).toMatchObject({ status: 'expired', rank: null, deadline: null });
    expect(allocation.d).toMatchObject({ status: 'holding', rank: 1 });
  });

  it('fills the relay quota apart from the solo seats', () => {
    const allocation = statusById([
      request('solo-1'),
      request('relay-1', { kind: 'relay' }),
      request('relay-2', { kind: 'relay', requestedAt: hoursAfterOpening(1) }),
    ]);
    expect(allocation['solo-1']).toMatchObject({ status: 'holding', rank: 1 });
    expect(allocation['relay-1']).toMatchObject({ status: 'holding', rank: 1 });
    expect(allocation['relay-2']).toMatchObject({ status: 'waitlisted', rank: 2 });
  });

  it('recomputes holders when the organisers lower the seat count, never taking a paid bib back', () => {
    const allocation = statusById(
      [request('a', { paymentStatus: 'paid' }), request('b', { holdingSince: OPENING })],
      { solo: 0, relay: 0 },
    );
    expect(allocation.a).toMatchObject({ status: 'confirmed' });
    expect(allocation.b).toMatchObject({ status: 'waitlisted' });
  });

  it('tells a holding allocation from the others', () => {
    const [holding, waitlisted] = allocateSeats(
      [request('a'), request('b', { requestedAt: hoursAfterOpening(1) })],
      { solo: 1, relay: 0 },
      NOW,
    );
    expect(holding !== undefined && isHolding(holding)).toBe(true);
    expect(waitlisted !== undefined && isHolding(waitlisted)).toBe(false);
  });
});

describe('compareByArrival', () => {
  it('orders by request time, then by id', () => {
    const early = request('z');
    const late = request('a', { requestedAt: hoursAfterOpening(1) });
    expect(compareByArrival(early, late)).toBeLessThan(0);
    expect(compareByArrival(late, early)).toBeGreaterThan(0);
    expect(compareByArrival(request('a'), request('b'))).toBeLessThan(0);
  });
});

describe('selectSweepActions', () => {
  it('starts the 72 hours of a holder whose holding time is not written yet', () => {
    const actions = selectSweepActions(
      [request('a'), request('b', { holdingSince: OPENING })],
      {
        solo: 2,
        relay: 0,
      },
      NOW,
    );
    expect(actions).toEqual({
      lose: [],
      expire: [],
      startHolding: ['a'],
      releaseHolding: [],
      remindPayment: [],
    });
  });

  it('expires an unpaid holder at its deadline and hands its seat to the first on the waitlist', () => {
    const atDeadline = hoursAfterOpening(72);
    const actions = selectSweepActions(
      [
        request('a', { holdingSince: OPENING }),
        request('b', { requestedAt: hoursAfterOpening(1), paymentStatus: 'declared' }),
        request('c', { requestedAt: hoursAfterOpening(2) }),
      ],
      { solo: 1, relay: 0 },
      atDeadline,
    );
    expect(actions.expire).toEqual(['a']);
    expect(actions.startHolding).toEqual(['b']);
  });

  it('loses an unclaimed click at its claim deadline, holding, waitlisted or withdrawn, and hands its seat on', () => {
    const claimDeadline = new Date(OPENING.getTime() + 10 * 60_000);
    const requests = [
      request('a', { holdingSince: OPENING, claimDeadline }),
      request('b', { requestedAt: hoursAfterOpening(0.01), claimDeadline }),
      request('c', { requestedAt: hoursAfterOpening(0.02) }),
      request('d', { requestedAt: hoursAfterOpening(0.03), claimDeadline, withdrawnAt: OPENING }),
      request('e', { requestedAt: hoursAfterOpening(0.04), claimDeadline, paymentStatus: 'paid' }),
    ];
    const seats = { solo: 2, relay: 0 };
    const beforeDeadline = new Date(claimDeadline.getTime() - 1);
    expect(selectSweepActions(requests, seats, beforeDeadline).lose).toEqual([]);
    const atDeadline = selectSweepActions(requests, seats, claimDeadline);
    expect(atDeadline.lose).toEqual(['a', 'b', 'd']);
    expect(atDeadline.expire).toEqual([]);
    expect(atDeadline.startHolding).toEqual(['c']);
    expect(atDeadline.remindPayment).toEqual([]);
  });

  it('loses an unclaimed holder past its 72 hours rather than expiring it', () => {
    const atDeadline = hoursAfterOpening(72);
    const actions = selectSweepActions(
      [request('a', { holdingSince: OPENING, claimDeadline: hoursAfterOpening(0.1) })],
      { solo: 1, relay: 0 },
      atDeadline,
    );
    expect(actions.lose).toEqual(['a']);
    expect(actions.expire).toEqual([]);
  });

  it('expires nothing a minute before the deadline, and sends the reminder from 24 hours before it', () => {
    const holders = [request('a', { holdingSince: OPENING })];
    const seats = { solo: 1, relay: 0 };
    expect(selectSweepActions(holders, seats, hoursAfterOpening(47.9)).remindPayment).toEqual([]);
    const lastDay = selectSweepActions(holders, seats, hoursAfterOpening(48));
    expect(lastDay.remindPayment).toEqual(['a']);
    expect(selectSweepActions(holders, seats, hoursAfterOpening(71.99)).expire).toEqual([]);
  });

  it('never expires a paid request', () => {
    const actions = selectSweepActions(
      [request('a', { holdingSince: OPENING, paymentStatus: 'paid' })],
      { solo: 1, relay: 0 },
      hoursAfterOpening(100),
    );
    expect(actions.expire).toEqual([]);
  });

  it('releases the holding time of a request pushed back onto the waitlist', () => {
    const actions = selectSweepActions(
      [request('a'), request('b', { requestedAt: hoursAfterOpening(1), holdingSince: NOW })],
      { solo: 1, relay: 0 },
      NOW,
    );
    expect(actions.releaseHolding).toEqual(['b']);
    expect(actions.startHolding).toEqual(['a']);
  });

  it('seats raised after expiries give the waitlist a fresh deadline, not one already passed', () => {
    const later = hoursAfterOpening(100);
    const actions = selectSweepActions(
      [
        request('a', { holdingSince: OPENING, expiredAt: hoursAfterOpening(72) }),
        request('b', { requestedAt: hoursAfterOpening(1) }),
      ],
      { solo: 5, relay: 0 },
      later,
    );
    expect(actions).toEqual({
      lose: [],
      expire: [],
      startHolding: ['b'],
      releaseHolding: [],
      remindPayment: [],
    });
    const [allocation] = allocateSeats(
      [request('b', { requestedAt: hoursAfterOpening(1), holdingSince: later })],
      { solo: 5, relay: 0 },
      later,
    );
    expect(allocation?.deadline).toEqual(new Date(later.getTime() + 72 * HOUR_MS));
  });
});

function seatsLeft(requests: readonly SeatRequest[], seats = { solo: 3, relay: 2 }) {
  return countSeatsLeft(requests, allocateSeats(requests, seats, NOW), seats);
}

describe('countSeatsLeft', () => {
  it('leaves every seat free while nobody asked for one', () => {
    expect(seatsLeft([])).toEqual({ solo: 3, relay: 2 });
  });

  it('takes a seat off its own kind for each holding or paid request', () => {
    expect(
      seatsLeft([
        request('a'),
        request('b', { paymentStatus: 'paid' }),
        request('c', { kind: 'relay' }),
      ]),
    ).toEqual({ solo: 1, relay: 1 });
    expect(
      seatsLeft(
        [
          request('a', { paymentStatus: 'paid' }),
          request('b', { paymentStatus: 'paid' }),
          request('c', { kind: 'relay' }),
        ],
        { solo: 1, relay: 1 },
      ),
    ).toEqual({ solo: 0, relay: 0 });
  });

  it('gives back the seat of a withdrawn, refunded or expired request', () => {
    expect(
      seatsLeft(
        [
          request('a', { withdrawnAt: NOW }),
          request('b', { paymentStatus: 'refunded' }),
          request('c', { expiredAt: NOW }),
          request('d'),
        ],
        { solo: 2, relay: 0 },
      ),
    ).toEqual({ solo: 1, relay: 0 });
  });

  it('never goes below zero when paid bibs outnumber the seats left after a cut', () => {
    expect(
      seatsLeft(
        [request('a', { paymentStatus: 'paid' }), request('b', { paymentStatus: 'paid' })],
        { solo: 1, relay: 0 },
      ),
    ).toEqual({ solo: 0, relay: 0 });
  });
});

function waitlistPosition(
  requests: readonly SeatRequest[],
  requestId: string,
  seats = { solo: 3, relay: 1 },
) {
  return selectWaitlistPosition(requests, allocateSeats(requests, seats, NOW), requestId);
}

// @FollowsBlueprint test-pure-unit
describe('selectWaitlistPosition', () => {
  const field = [
    request('bob', { requestedAt: hoursAfterOpening(0.1) }),
    request('camille', { requestedAt: hoursAfterOpening(0.2) }),
    request('dana', { requestedAt: hoursAfterOpening(0.3) }),
    request('eli', { requestedAt: hoursAfterOpening(0.4) }),
    request('fay', { requestedAt: hoursAfterOpening(0.5) }),
    request('gil', { requestedAt: hoursAfterOpening(0.6) }),
    request('lou', { requestedAt: hoursAfterOpening(0.7) }),
    request('team-a', { kind: 'relay', requestedAt: hoursAfterOpening(0.05) }),
    request('team-b', { kind: 'relay', requestedAt: hoursAfterOpening(0.06) }),
  ];

  it('counts Lou fourth on the waiting list behind Eli, Fay and Gil, not seventh overall', () => {
    expect(waitlistPosition(field, 'lou')).toBe(4);
  });

  it('puts the first runner past the seats first on the list', () => {
    expect(waitlistPosition(field, 'eli')).toBe(1);
  });

  it('leaves the waitlisted requests of the other kind out of the count', () => {
    expect(waitlistPosition(field, 'team-b')).toBe(1);
  });

  it('gives no position to a request that holds a seat', () => {
    expect(waitlistPosition(field, 'bob')).toBeNull();
  });

  it('gives no position to a request it does not know', () => {
    expect(waitlistPosition(field, 'nobody')).toBeNull();
  });

  it('gives no position to a waitlisted allocation whose request is missing from the list', () => {
    const allocations = allocateSeats(field, { solo: 3, relay: 1 }, NOW);
    const withoutLou = field.filter((entry) => entry.id !== 'lou');
    expect(selectWaitlistPosition(withoutLou, allocations, 'lou')).toBeNull();
  });
});

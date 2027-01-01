import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import type { RankedRunnerDto } from '../../lib/race.types';
import {
  initialSelfPunchState,
  nextStep,
  readValidatedLoopIndex,
  canConfirmSelfPunch,
  selectFailureEvent,
  selectPunchFailureKey,
  selectRejectionEvent,
  type SelfPunchState,
} from './self-punch.core';

function buildRunner(status: RankedRunnerDto['status']): RankedRunnerDto {
  return {
    runner: {
      editionSlug: 'lepin-2026',
      slug: 'alice',
      displayName: 'Alice',
      photoKey: null,
      photoUrl: null,
      bib: 1,
    },
    rank: 1,
    status,
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

function buildInRaceRunner(): RankedRunnerDto {
  return {
    runner: {
      editionSlug: 'lepin-2026',
      slug: 'alice',
      displayName: 'Alice',
      photoKey: null,
      photoUrl: null,
      bib: 1,
    },
    rank: 1,
    status: { kind: 'in-race', lastLoop: 3 },
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

function buildOutRunner(): RankedRunnerDto {
  return {
    runner: {
      editionSlug: 'lepin-2026',
      slug: 'bob',
      displayName: 'Bob',
      photoKey: null,
      photoUrl: null,
      bib: 2,
    },
    rank: 'ex-aequo',
    status: { kind: 'dnf', outAtLoop: 2, reason: 'late' },
    lastLoopDurationMs: null,
    lastFinishedAt: null,
  };
}

// @FollowsBlueprint test-pure-unit
describe('nextStep — self-punch FSM', () => {
  it('opens on the confirm screen for a runner who has not punched the loop running now', () => {
    const next = nextStep(initialSelfPunchState, {
      type: 'open',
      runner: buildInRaceRunner(),
      loopIndex: 4,
    });
    expect(next).toEqual<SelfPunchState>({ kind: 'confirm' });
  });

  it('says before the tap that the loop running now is already punched, not the loop after it', () => {
    const next = nextStep(initialSelfPunchState, {
      type: 'open',
      runner: buildRunner({ kind: 'in-race', lastLoop: 1 }),
      loopIndex: 1,
    });
    expect(next).toEqual<SelfPunchState>({ kind: 'already-punched', punchedLoopIndex: 1 });
  });

  it('opening for a runner already out goes straight to the already out screen', () => {
    const next = nextStep(initialSelfPunchState, {
      type: 'open',
      runner: buildOutRunner(),
      loopIndex: 1,
    });
    expect(next).toEqual<SelfPunchState>({ kind: 'already-out' });
  });

  it('confirm-tap → awaiting-geo', () => {
    const next = nextStep({ kind: 'confirm' }, { type: 'confirm-tap' });
    expect(next).toEqual<SelfPunchState>({ kind: 'awaiting-geo' });
  });

  it('geo-out-of-zone carries the measured distance', () => {
    const next = nextStep(
      { kind: 'awaiting-geo' },
      { type: 'geo-out-of-zone', distanceMeters: 245 },
    );
    expect(next).toEqual<SelfPunchState>({ kind: 'out-of-zone', distanceMeters: 245 });
  });

  it('geo-denied → permission-denied', () => {
    expect(nextStep({ kind: 'awaiting-geo' }, { type: 'geo-denied' })).toEqual<SelfPunchState>({
      kind: 'permission-denied',
    });
  });

  it('geo-unavailable also maps to permission-denied (same UX guidance)', () => {
    expect(nextStep({ kind: 'awaiting-geo' }, { type: 'geo-unavailable' })).toEqual<SelfPunchState>(
      {
        kind: 'permission-denied',
      },
    );
  });

  it('geo-timeout → timeout', () => {
    expect(nextStep({ kind: 'awaiting-geo' }, { type: 'geo-timeout' })).toEqual<SelfPunchState>({
      kind: 'timeout',
    });
  });

  it('server-success carries the loopIndex', () => {
    expect(
      nextStep({ kind: 'awaiting-geo' }, { type: 'server-success', loopIndex: 3 }),
    ).toEqual<SelfPunchState>({ kind: 'success', validatedLoopIndex: 3 });
  });

  it("server-out-of-zone → out-of-zone (no distance field — the server didn't echo it)", () => {
    expect(
      nextStep({ kind: 'awaiting-geo' }, { type: 'server-out-of-zone' }),
    ).toEqual<SelfPunchState>({
      kind: 'out-of-zone',
    });
  });

  it('server-business-error carries the rejection reason', () => {
    const next = nextStep(
      { kind: 'awaiting-geo' },
      { type: 'server-business-error', reason: 'already-punched-this-loop' },
    );
    expect(next).toEqual<SelfPunchState>({
      kind: 'business-error',
      businessReason: 'already-punched-this-loop',
    });
  });

  it('server-failure → server-failure', () => {
    expect(nextStep({ kind: 'awaiting-geo' }, { type: 'server-failure' })).toEqual<SelfPunchState>({
      kind: 'server-failure',
    });
  });

  it('network-error → network-error', () => {
    expect(nextStep({ kind: 'awaiting-geo' }, { type: 'network-error' })).toEqual<SelfPunchState>({
      kind: 'network-error',
    });
  });

  it('retry resets to the initial confirm state', () => {
    expect(nextStep({ kind: 'timeout' }, { type: 'retry' })).toEqual(initialSelfPunchState);
  });

  it('exposes the initial state as a constant', () => {
    expect(initialSelfPunchState).toEqual<SelfPunchState>({ kind: 'confirm' });
  });

  it('throws on an unknown event type, the assertNever guard rail a caller can only reach through Function.call since TypeScript forbids the shape at compile time and this repository bans the type assertion that would fake it', () => {
    const malformed: unknown = { type: 'not-a-real-event' };
    expect(() => {
      Function.prototype.call.call(nextStep, null, initialSelfPunchState, malformed);
    }).toThrow(/unhandled self-punch event/);
  });
});

describe('readValidatedLoopIndex', () => {
  it('returns zero for a body that is not an object', () => {
    expect(readValidatedLoopIndex('nope')).toBe(0);
  });

  it('returns zero for a null body', () => {
    expect(readValidatedLoopIndex(null)).toBe(0);
  });

  it('returns zero for a body with no punch', () => {
    expect(readValidatedLoopIndex({})).toBe(0);
  });

  it('returns zero for a punch that is not an object', () => {
    expect(readValidatedLoopIndex({ punch: 'nope' })).toBe(0);
  });

  it('returns zero for a punch whose loop index is not a number', () => {
    expect(readValidatedLoopIndex({ punch: { loopIndex: '3' } })).toBe(0);
  });

  it('returns the loop index the server confirmed', () => {
    expect(readValidatedLoopIndex({ punch: { loopIndex: 3 } })).toBe(3);
  });
});

describe('selectRejectionEvent', () => {
  it('reads an out of zone refusal', () => {
    expect(selectRejectionEvent({ error: 'out-of-zone' })).toEqual({ type: 'server-out-of-zone' });
  });

  it('reads a named business refusal', () => {
    expect(selectRejectionEvent({ error: 'race-finished' })).toEqual({
      type: 'server-business-error',
      reason: 'race-finished',
    });
  });

  it('blames the server, and never the runner, for a failure without a known reason', () => {
    expect(selectRejectionEvent({ error: 'mystery' })).toEqual({ type: 'server-failure' });
    expect(selectRejectionEvent(null)).toEqual({ type: 'server-failure' });
  });
});

describe('selectFailureEvent', () => {
  it('treats anything that is not an API error as a lost connection', () => {
    expect(selectFailureEvent(new Error('offline'))).toEqual({ type: 'network-error' });
  });

  it('reads the refusal out of an API error', () => {
    expect(selectFailureEvent(new ApiError(409, { error: 'already-punched-this-loop' }))).toEqual({
      type: 'server-business-error',
      reason: 'already-punched-this-loop',
    });
  });

  it('reads a refusal of a bib that is not the account own', () => {
    expect(selectFailureEvent(new ApiError(403, { error: 'not-your-bib' }))).toEqual({
      type: 'server-business-error',
      reason: 'not-your-bib',
    });
  });

  it('asks to sign in when the API answers without a session', () => {
    expect(selectFailureEvent(new ApiError(401, { error: 'sign-in required' }))).toEqual({
      type: 'server-business-error',
      reason: 'sign-in-required',
    });
  });
});

describe('selectPunchFailureKey', () => {
  it.each([
    [new TypeError('Failed to fetch'), 'self-punch.no-connection'],
    [new ApiError(422, { error: 'out-of-zone' }), 'self-punch.interrupted'],
    [new ApiError(500, { error: 'internal' }), 'self-punch.interrupted'],
    [new ApiError(400, { error: 'runner-not-in-race' }), 'self-punch.rejected.runner-not-in-race'],
    [new ApiError(409, { error: 'race-finished' }), 'self-punch.rejected.race-finished'],
    [new ApiError(401, { error: 'sign-in required' }), 'self-punch.rejected.sign-in-required'],
  ])('names the punch that %s refused as %s', (error, key) => {
    expect(selectPunchFailureKey(error)).toBe(key);
  });
});

describe('canConfirmSelfPunch', () => {
  const members = [{ slotIndex: 1 }, { slotIndex: 2 }];

  it('confirms a solo punch at once', () => {
    expect(canConfirmSelfPunch([], null)).toBe(true);
  });

  it('waits for a relay member to pick who ran', () => {
    expect(canConfirmSelfPunch(members, null)).toBe(false);
    expect(canConfirmSelfPunch(members, 3)).toBe(false);
    expect(canConfirmSelfPunch(members, 2)).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { IllegalStateError } from '../illegal-state.core';
import { makeLobby, MOMENT } from './game-fixture.test-utils';
import { acceptPlay, decidePlay, refusePlay, requireOutcome } from './play.core';

const CONTEXT = { outcome: null, at: MOMENT, revision: 4 };

// @FollowsBlueprint test-pure-unit
describe('a play', () => {
  it('refused carries its reason and cannot be applied', () => {
    const play = refusePlay('spot-taken');
    expect(play.refusal).toBe('spot-taken');
    expect(() => play.apply(CONTEXT)).toThrow(
      new IllegalStateError('A refused action cannot be applied'),
    );
  });

  it('accepted carries no reason and applies its change', () => {
    const lobby = makeLobby();
    const play = acceptPlay(() => lobby);
    expect([play.refusal, play.apply(CONTEXT)]).toEqual([null, lobby]);
  });

  it('decided applies only when no reason refuses it', () => {
    const lobby = makeLobby();
    expect(decidePlay(null, () => lobby).apply(CONTEXT)).toBe(lobby);
    expect(decidePlay('wrong-phase', () => lobby).refusal).toBe('wrong-phase');
  });
});

describe('requireOutcome', () => {
  it('reads the draw the server stored beside the record', () => {
    expect(requireOutcome({ ...CONTEXT, outcome: { firstSeat: 2 } }, 'firstSeat')).toBe(2);
  });

  it('throws when the record lacks the draw, because the server must always store it', () => {
    expect(() => requireOutcome(CONTEXT, 'dice')).toThrow(
      new IllegalStateError('Record 4 lacks the outcome dice'),
    );
    expect(() => requireOutcome({ ...CONTEXT, outcome: {} }, 'dice')).toThrow(IllegalStateError);
  });
});

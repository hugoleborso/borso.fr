import { describe, expect, it } from 'vitest';
import { makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import { selectRematchStep, selectRematchToJoin } from './rematch-step.core';

// @FollowsBlueprint test-pure-unit
describe('selectRematchStep', () => {
  it('lets the host start the rematch, makes the others wait, and lets everyone join it once it exists', () => {
    expect(selectRematchStep(makeFixtureCache({}, 0))).toBe('start');
    expect(selectRematchStep(makeFixtureCache({}, 1))).toBe('wait');
    expect(selectRematchStep(makeFixtureCache({ rematchCode: 'QW3RT' }, 1))).toBe('join');
    expect(
      selectRematchStep(makeFixtureCache({ view: makeFixtureView({}, { kind: 'spectator' }) })),
    ).toBe('none');
  });
});

describe('selectRematchToJoin', () => {
  it('joins the rematch only on the join step', () => {
    expect(selectRematchToJoin('join', 'ABCDE')).toBe('ABCDE');
    expect(selectRematchToJoin('start', 'ABCDE')).toBeNull();
  });
});

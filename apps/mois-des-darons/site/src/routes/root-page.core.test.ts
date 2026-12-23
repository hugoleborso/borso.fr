import { describe, expect, it } from 'vitest';
import { selectRootView } from './root-page.core';

const NEW_MEMBER = { query: '', isGoalAsked: true, phase: 'before' } as const;

// @FollowsBlueprint test-pure-unit
describe('selectRootView', () => {
  it('asks a new member for a goal, before the month and during it', () => {
    expect(selectRootView(NEW_MEMBER)).toBe('goal');
    expect(selectRootView({ ...NEW_MEMBER, phase: 'running' })).toBe('goal');
  });

  it('asks for no goal once the month is over', () => {
    expect(selectRootView({ ...NEW_MEMBER, phase: 'over' })).toBe('screen');
  });

  it('opens the screens for everybody else', () => {
    expect(selectRootView({ ...NEW_MEMBER, isGoalAsked: false })).toBe('screen');
  });

  it('answers a waiting assistant first, since its request expires', () => {
    expect(selectRootView({ ...NEW_MEMBER, query: '?client_id=c1&sig=s1' })).toBe('consent');
  });
});

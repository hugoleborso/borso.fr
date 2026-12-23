import { describe, expect, it, vi } from 'vitest';
import {
  ChangeSetAsideError,
  forgetFailures,
  hasChangeFailed,
  selectChangeFailure,
  unlessSetAside,
} from './change-set-aside.utils';

const REFUSAL = new Error('update 500');
const OTHER_REFUSAL = new Error('update 404');

// @FollowsBlueprint test-pure-unit
describe('the failure a screen still has to tell', () => {
  it('is the first one among its changes, and none when all went through', () => {
    expect(
      selectChangeFailure([{ error: null }, { error: REFUSAL }, { error: OTHER_REFUSAL }]),
    ).toBe(REFUSAL);
    expect(selectChangeFailure([{ error: null }])).toBeNull();
    expect(selectChangeFailure([])).toBeNull();
  });

  it('is never a change set aside, whose notice already tells it', () => {
    const setAside = new ChangeSetAsideError();
    expect(setAside.name).toBe('ChangeSetAsideError');
    expect(selectChangeFailure([{ error: setAside }])).toBeNull();
    expect(selectChangeFailure([{ error: setAside }, { error: REFUSAL }])).toBe(REFUSAL);
  });
});

describe('a screen with a sentence of its own', () => {
  it('has something to tell for a failure, not for a change set aside', () => {
    expect(hasChangeFailed([{ error: null }, { error: REFUSAL }])).toBe(true);
    expect(hasChangeFailed([{ error: null }, { error: new ChangeSetAsideError() }])).toBe(false);
  });

  it('hears of a failure, never of a change set aside', () => {
    const tell = vi.fn();
    unlessSetAside(tell)(new ChangeSetAsideError());
    expect(tell).not.toHaveBeenCalled();
    unlessSetAside(tell)(REFUSAL);
    expect(tell).toHaveBeenCalledWith(REFUSAL);
  });
});

describe('forgetFailures', () => {
  it('resets the failed changes and leaves alone the ones on their way', () => {
    const failed = { error: REFUSAL, isError: true, reset: vi.fn() };
    const pending = { error: null, isError: false, reset: vi.fn() };
    forgetFailures([pending, failed]);
    expect(failed.reset).toHaveBeenCalledOnce();
    expect(pending.reset).not.toHaveBeenCalled();
  });
});

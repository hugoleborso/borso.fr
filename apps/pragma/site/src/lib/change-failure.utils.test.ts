import { describe, expect, it, vi } from 'vitest';
import { createNoticedFailures, forgetFailures } from './change-failure.utils';

const REFUSAL = new Error('update 500');
const OTHER_REFUSAL = new Error('update 404');

function trackNotices(...initial: readonly string[]) {
  const notices = [...initial];
  return { notices, failures: createNoticedFailures(() => [...notices]) };
}

// @FollowsBlueprint test-pure-unit
describe('the failure a screen still has to tell', () => {
  it('is the first one among its changes, and none when all went through', () => {
    const { failures } = trackNotices();
    expect(
      failures.selectChangeFailure([{ error: null }, { error: REFUSAL }, { error: OTHER_REFUSAL }]),
    ).toBe(REFUSAL);
    expect(failures.selectChangeFailure([{ error: null }])).toBeNull();
    expect(failures.selectChangeFailure([])).toBeNull();
  });

  it('is not the one a notice raised since its change left already tells, even once the notice is closed', () => {
    const { failures, notices } = trackNotices();
    const change = {};
    failures.noteStart(change);
    notices.push('kept-1');
    failures.noteFailure(change, REFUSAL);
    notices.pop();
    expect(failures.selectChangeFailure([{ error: REFUSAL }])).toBeNull();
    expect(failures.selectChangeFailure([{ error: REFUSAL }, { error: OTHER_REFUSAL }])).toBe(
      OTHER_REFUSAL,
    );
  });

  it('is still told when the only notice is about an older change', () => {
    const { failures } = trackNotices('kept-1');
    const change = {};
    failures.noteStart(change);
    failures.noteFailure(change, REFUSAL);
    expect(failures.selectChangeFailure([{ error: REFUSAL }])).toBe(REFUSAL);
  });

  it('is still told when the only notice belongs to another change that failed meanwhile', () => {
    const { failures, notices } = trackNotices();
    const [first, second] = [{}, {}];
    failures.noteStart(first);
    failures.noteStart(second);
    notices.push('kept-1');
    failures.noteFailure(first, REFUSAL);
    failures.noteFailure(second, OTHER_REFUSAL);
    expect(failures.selectChangeFailure([{ error: OTHER_REFUSAL }])).toBe(OTHER_REFUSAL);
  });

  it('takes a notice for its own when nothing noted the start of the change', () => {
    const { failures } = trackNotices('kept-1');
    failures.noteFailure({}, REFUSAL);
    expect(failures.selectChangeFailure([{ error: REFUSAL }])).toBeNull();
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

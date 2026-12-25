// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { claimFailures } from '../../lib/failure-notice.store';
import { useFailureSaid } from './failure-said.hook';

const claim = vi.hoisted(() => ({ release: vi.fn() }));

vi.mock('../../lib/failure-notice.store', () => ({
  claimFailures: vi.fn(() => claim.release),
}));

const REFUSED = new Error('refused');
const REFUSED_AGAIN = new Error('refused again');

// @FollowsBlueprint test-hook-probe
describe('useFailureSaid', () => {
  beforeEach(() => vi.clearAllMocks());

  afterEach(cleanup);

  it('claims the failure once its sentence is on the page, and lets it go when it leaves', () => {
    const { result } = renderHook(() => useFailureSaid(REFUSED));
    result.current(null);
    expect(claimFailures).not.toHaveBeenCalled();
    const sentence = document.createElement('p');
    const leave = result.current(sentence);
    expect(claimFailures).toHaveBeenCalledExactlyOnceWith(sentence, REFUSED);
    expect(claim.release).not.toHaveBeenCalled();
    leave?.();
    expect(claim.release).toHaveBeenCalledOnce();
  });

  it('claims the next failure when the sentence stays for another one', () => {
    const { result, rerender } = renderHook(({ error }) => useFailureSaid(error), {
      initialProps: { error: REFUSED },
    });
    const claimFirst = result.current;
    rerender({ error: REFUSED });
    expect(result.current).toBe(claimFirst);
    rerender({ error: REFUSED_AGAIN });
    const sentence = document.createElement('p');
    result.current(sentence);
    expect(claimFailures).toHaveBeenCalledExactlyOnceWith(sentence, REFUSED_AGAIN);
  });
});

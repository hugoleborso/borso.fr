// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { noteFailureSaid } from '../../lib/failure-notice.store';
import { useFailureSaid } from './failure-said.hook';

vi.mock('../../lib/failure-notice.store', () => ({ noteFailureSaid: vi.fn() }));

const REFUSED = new Error('refused');
const REFUSED_AGAIN = new Error('refused again');

// @FollowsBlueprint test-hook-probe
describe('useFailureSaid', () => {
  beforeEach(() => vi.mocked(noteFailureSaid).mockClear());

  afterEach(cleanup);

  it('says the failure once its sentence is on the page, and nothing when it leaves', () => {
    const { result } = renderHook(() => useFailureSaid(REFUSED));
    result.current(null);
    expect(noteFailureSaid).not.toHaveBeenCalled();
    result.current(document.createElement('p'));
    expect(noteFailureSaid).toHaveBeenCalledExactlyOnceWith(REFUSED);
  });

  it('claims the next failure when the sentence stays for another one', () => {
    const { result, rerender } = renderHook(({ error }) => useFailureSaid(error), {
      initialProps: { error: REFUSED },
    });
    const claimFirst = result.current;
    rerender({ error: REFUSED });
    expect(result.current).toBe(claimFirst);
    rerender({ error: REFUSED_AGAIN });
    result.current(document.createElement('p'));
    expect(noteFailureSaid).toHaveBeenCalledExactlyOnceWith(REFUSED_AGAIN);
  });
});

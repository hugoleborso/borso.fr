// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { useNewRecordId } from './new-record-id.hook';

// @FollowsBlueprint test-hook-probe
describe('useNewRecordId', () => {
  afterEach(cleanup);

  it('keeps one id while the form is open, and draws another when it opens again', () => {
    const { result, rerender } = renderHook(() => useNewRecordId());
    const { id } = result.current;
    expect(id).toMatch(/^[\da-f-]{36}$/);
    rerender();
    expect(result.current.id).toBe(id);
    act(() => result.current.renew());
    expect(result.current.id).not.toBe(id);
  });
});

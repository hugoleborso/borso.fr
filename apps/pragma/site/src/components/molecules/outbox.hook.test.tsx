// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { outbox } from '../../lib/api.client';
import { EMPTY_OUTBOX } from '../../lib/outbox.core';
import { useOutbox } from './outbox.hook';

// @FollowsBlueprint test-hook-probe
describe('useOutbox', () => {
  it('reads the outbox of the browser, which holds nothing before a change is kept', () => {
    const { result } = renderHook(() => useOutbox());
    expect(result.current).toBe(outbox.read());
    expect(result.current).toEqual(EMPTY_OUTBOX);
  });
});

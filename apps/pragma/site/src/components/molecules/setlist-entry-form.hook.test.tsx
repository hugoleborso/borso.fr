// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useSetlistEntryForm } from './setlist-entry-form.hook';

const OPENED = { keyOverride: 'G', capo: '1', notes: '' };

// @FollowsBlueprint test-hook-probe
describe('useSetlistEntryForm', () => {
  it('keeps the values it opened on when the entry changes under it', () => {
    const { result, rerender } = renderHook((values) => useSetlistEntryForm(values), {
      initialProps: OPENED,
    });
    rerender({ ...OPENED, keyOverride: 'Dm' });
    expect(result.current.state.values).toEqual(OPENED);
  });

  it('refuses a capo that is not a number', () => {
    const { result } = renderHook(() => useSetlistEntryForm(OPENED));
    act(() => result.current.setFieldValue('capo', 'two'));
    expect(result.current.state.isValid).toBe(false);
  });
});

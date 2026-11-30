import { describe, expect, it } from 'vitest';
import { selectAssistantGrantSection } from './assistant-grant-settings.core';

// @FollowsBlueprint test-pure-unit
describe('selectAssistantGrantSection', () => {
  it.each([
    [{ isPending: true, isError: false, count: 0 }, 'hidden'],
    [{ isPending: false, isError: false, count: 0 }, 'hidden'],
    [{ isPending: false, isError: false, count: 2 }, 'listed'],
    [{ isPending: false, isError: true, count: 0 }, 'failed'],
  ] as const)('shows %o as %s', (progress, section) => {
    expect(selectAssistantGrantSection(progress)).toBe(section);
  });
});

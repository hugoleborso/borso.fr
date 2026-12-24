import { describe, expect, it, vi } from 'vitest';
import { leavePageFor } from './page-location.adapter';

// @FollowsBlueprint test-node-adapter
describe('leavePageFor', () => {
  it('opens the address in place of the page', () => {
    const assign = vi.fn();
    leavePageFor('http://127.0.0.1:47823/callback?code=c1', { assign });
    expect(assign).toHaveBeenCalledWith('http://127.0.0.1:47823/callback?code=c1');
  });
});

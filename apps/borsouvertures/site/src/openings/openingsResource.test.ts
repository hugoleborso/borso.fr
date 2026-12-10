import { describe, expect, it, vi } from 'vitest';
import { loadOpenings } from './loadOpenings';
import { readOpeningsRequest } from './openingsResource';

vi.mock('./loadOpenings', () => ({
  loadOpenings: vi.fn(() => Promise.resolve({ ok: true, openings: [] })),
}));

// @FollowsBlueprint test-pure-unit
describe('readOpeningsRequest', () => {
  it('loads the openings once per page load, however many screens read them', async () => {
    const first = readOpeningsRequest();
    const second = readOpeningsRequest();
    expect(second).toBe(first);
    await first;
    expect(loadOpenings).toHaveBeenCalledTimes(1);
  });
});

import { describe, expect, it, vi } from 'vitest';
import { readDecksRequest } from './decks-resource.setup';
import { fetchDecksDocument } from './decks-source.adapter';

vi.mock('./decks-source.adapter', () => ({
  fetchDecksDocument: vi.fn(() =>
    Promise.resolve({ status: 'arrived', body: { version: 1, decks: [] } }),
  ),
}));

// @FollowsBlueprint test-pure-unit
describe('readDecksRequest', () => {
  it('fetches the decks once per page load, however many screens read them', async () => {
    const first = readDecksRequest();
    const second = readDecksRequest();
    expect(second).toBe(first);
    await first;
    expect(fetchDecksDocument).toHaveBeenCalledTimes(1);
  });
});

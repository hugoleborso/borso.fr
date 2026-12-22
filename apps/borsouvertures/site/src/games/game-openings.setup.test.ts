import { expect, it, vi } from 'vitest';
import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { readOpeningIndexRequest } from './game-openings.setup';

vi.mock('@/observability/error-reporting.adapter', () => ({ reportTaggedError: vi.fn() }));

vi.mock('@/openings/untrained-openings.json', () => {
  throw new TypeError('Failed to fetch dynamically imported module');
});

// @FollowsBlueprint test-pure-unit
it('still names the trained openings when the other names cannot load, and reports it', async () => {
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
  const { openingByPositionKey } = await readOpeningIndexRequest();
  expect(openingByPositionKey.size).toBe(2313);
  expect(reportTaggedError).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
    source: 'untrained-openings',
  });
});

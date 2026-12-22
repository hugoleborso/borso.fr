import { afterEach, describe, expect, it, vi } from 'vitest';
import { reportTaggedError } from '@/observability/error-reporting.adapter';
import { readEndgameProblemsSourceRequest, readTacticsSourceRequest } from './puzzle-sources.setup';

vi.mock('@/observability/error-reporting.adapter', () => ({ reportTaggedError: vi.fn() }));

// @FollowsBlueprint test-pure-unit
describe('the puzzle sources when a file cannot be read', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects without a report when the reader is offline', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await expect(readEndgameProblemsSourceRequest()).rejects.toThrow('(unreachable)');
    expect(reportTaggedError).not.toHaveBeenCalled();
  });

  it('rejects and reports when the site refuses the file', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('gone', { status: 404 })));
    await expect(readTacticsSourceRequest()).rejects.toThrow('(404)');
    expect(reportTaggedError).toHaveBeenCalledWith(expect.any(Error), {
      status: '404',
      route: 'GET /training/puzzles/tactics.json',
    });
  });
});

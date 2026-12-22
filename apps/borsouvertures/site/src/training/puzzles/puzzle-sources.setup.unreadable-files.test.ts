import { afterEach, describe, expect, it, vi } from 'vitest';
import { readEndgameProblemsSourceRequest, readTacticsSourceRequest } from './puzzle-sources.setup';

// @FollowsBlueprint test-pure-unit
describe('the puzzle sources when a file cannot be read', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects when the reader is offline, then reads the file again once online', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await expect(readEndgameProblemsSourceRequest()).rejects.toThrow('(unreachable)');
    vi.stubGlobal('fetch', () => Promise.resolve(Response.json({ puzzles: [] })));
    expect((await readEndgameProblemsSourceRequest()).listCards()).toEqual([]);
  });

  it('rejects with the status and the route when the site refuses the file', async () => {
    vi.stubGlobal('fetch', () => Promise.resolve(new Response('gone', { status: 404 })));
    await expect(readTacticsSourceRequest()).rejects.toMatchObject({
      tags: { status: '404', route: 'GET /training/puzzles/tactics.json' },
    });
  });
});

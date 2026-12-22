import { describe, expect, it, vi } from 'vitest';
import type { TrainingSource } from '../training-card.types';
import {
  readEndgameProblemsSourceRequest,
  readReflexSourceRequest,
  readTacticsSourceRequest,
} from './puzzle-sources.setup';

const FEN = '5rk1/1p3ppp/pq3b2/8/8/1P1Q1N2/P4PPP/3R2K1 w - - 2 27';
const BODY_BY_URL: Record<string, unknown> = {
  '/training/puzzles/tactics.json': {
    puzzles: [`0000D,${FEN},d3d6 f8d8,1460,fork`, `0000E,${FEN},d3d6 f8d8,1470,pin`],
  },
  '/training/puzzles/endgames.json': {
    puzzles: ['QDmxW,8/8/8/7p/5PkP/8/6K1/8 b - - 0 93,g4h4 g2f3,1396,zugzwang'],
  },
  '/training/puzzles/reflex.json': { puzzles: ['0000D,Rd8+,Bxd4,b6'] },
};

async function listCardIds(request: Promise<TrainingSource>): Promise<string[]> {
  return (await request).listCards().map((card) => card.cardId);
}

// @FollowsBlueprint test-pure-unit
describe('the puzzle sources', () => {
  it('lists the cards of each skill, and reads each file once', async () => {
    const fetcher = vi.fn((url: string) => Promise.resolve(Response.json(BODY_BY_URL[url])));
    vi.stubGlobal('fetch', fetcher);
    expect(await listCardIds(readTacticsSourceRequest())).toEqual(['tactic:0000D', 'tactic:0000E']);
    expect(await listCardIds(readReflexSourceRequest())).toEqual(['reflex:0000D']);
    expect(await listCardIds(readEndgameProblemsSourceRequest())).toEqual(['endgame:QDmxW']);
    expect(readTacticsSourceRequest()).toBe(readTacticsSourceRequest());
    expect(readReflexSourceRequest()).toBe(readReflexSourceRequest());
    expect(readEndgameProblemsSourceRequest()).toBe(readEndgameProblemsSourceRequest());
    expect(fetcher.mock.calls.map(([url]) => url).toSorted()).toEqual(
      Object.keys(BODY_BY_URL).toSorted(),
    );
    vi.unstubAllGlobals();
  });
});

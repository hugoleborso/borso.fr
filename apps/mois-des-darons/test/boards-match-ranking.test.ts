import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { readFigure } from '@site/lib/board-data/board-reading.core';
import { type BoardData, buildBoardFacts } from '@site/lib/board-data/board-facts.core';
import { Browser } from './account-utils';
import { buildNumber } from './board-content-utils';
import { readBoardList } from './board-utils';
import { readStandings, readSuccesses, readTasks } from './competition-utils';
import { truncateAllTables } from './database-utils';
import { createAppWithLocalPhotos } from './photo-utils';

const SEEDED_NOW = '2027-01-24T21:00:00+01:00';
const seedAnswerSchema = z.object({ password: z.string() });

async function readBody(response: Response): Promise<unknown> {
  const body: unknown = await response.json();
  return body;
}

// @FollowsBlueprint test-back-e2e
describe('the numbers of a board over the seeded month', () => {
  const browser = new Browser(createAppWithLocalPhotos());
  let month: BoardData;
  let hasRefusedSuccess: boolean;

  beforeAll(async () => {
    await truncateAllTables();
    const seeded = await browser.request('POST', '/api/__test/seed', { now: SEEDED_NOW });
    const { password } = seedAnswerSchema.parse(await readBody(seeded));
    await browser.moveClock(SEEDED_NOW);
    await browser.request('POST', '/api/accounts/sign-in', { pseudo: 'Claquette', password });
    const successes = await readSuccesses(browser);
    const tasks = await readTasks(browser);
    hasRefusedSuccess = successes.some(({ isRefused }) => isRefused);
    month = {
      facts: buildBoardFacts(successes, tasks),
      members: (await readBoardList(browser)).members,
      tasks,
    };
  });

  it('gives each member the points of the ranking, refused successes left out', async () => {
    const { ranking } = await readStandings(browser);
    expect(hasRefusedSuccess).toBe(true);
    expect(ranking.length).toBeGreaterThan(1);
    const counted = ranking.map(({ memberId }) =>
      readFigure(buildNumber({ filters: [{ dimension: 'member', values: [memberId] }] }), month),
    );
    expect(counted).toEqual(ranking.map(({ points }) => points));
  });

  it('gives the group and each day the points of the calendar', async () => {
    const { days, ranking } = await readStandings(browser);
    expect(readFigure(buildNumber(), month)).toBe(
      ranking.reduce((total, { points }) => total + points, 0),
    );
    const counted = days.map(({ dayKey }) =>
      readFigure(buildNumber({ filters: [{ dimension: 'day', values: [dayKey] }] }), month),
    );
    expect(counted).toEqual(days.map(({ points }) => points));
  });
});

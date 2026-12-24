import { beforeEach, describe, expect, it } from 'vitest';
import { Browser, readMe, signUpAs } from '../../../test/account-utils';
import {
  adoptTask,
  askRefusal,
  castVote,
  declareSuccess,
  proposeTask,
  readStandings,
  signUpAdmin,
} from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { createAppWithLocalPhotos, uploadPhoto } from '../../../test/photo-utils';

const VOTED_AT = '2026-12-28T11:00:00+01:00';
const MONDAY = '2027-01-04T09:00:00+01:00';
const TUESDAY_AFTER_MIDNIGHT = '2027-01-05T00:01:00+01:00';
const FEBRUARY = '2027-02-10T09:00:00+01:00';

const app = createAppWithLocalPhotos();

async function setUpMembers() {
  const papa = await signUpAs('Papa Poule');
  const cousin = await signUpAs('Cousin Tournevis');
  const admin = await signUpAdmin('Mamie Gâteau');
  const garage = await adoptTask(admin.browser, 30, { title: 'Trier le garage', limit: 'daily' });
  const kettle = await adoptTask(admin.browser, 12, { limit: 'unlimited' });
  for (const { browser } of [papa, cousin, admin]) await browser.moveClock(MONDAY);
  return { papa, cousin, admin, garage, kettle };
}

function sumOfPoints(rows: readonly { readonly points: number }[]): number {
  return rows.reduce((sum, row) => sum + row.points, 0);
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('reading the standings', () => {
  it('ranks who declared, with a goal or without, traces the race and names the records', async () => {
    const { papa, cousin, garage, kettle } = await setUpMembers();
    await papa.browser.request('PUT', '/api/me/goal', { goalPoints: 300 });
    await declareSuccess(papa.browser, garage.id);
    await declareSuccess(cousin.browser, kettle.id);
    await papa.browser.moveClock(TUESDAY_AFTER_MIDNIGHT);
    await declareSuccess(papa.browser, garage.id);

    const { ranking, race, records } = await readStandings(papa.browser);
    expect(ranking).toEqual([
      {
        rank: 1,
        memberId: papa.member.id,
        pseudo: 'Papa Poule',
        photoVersion: null,
        points: 60,
        goalPoints: 300,
      },
      {
        rank: 2,
        memberId: cousin.member.id,
        pseudo: 'Cousin Tournevis',
        photoVersion: null,
        points: 12,
        goalPoints: null,
      },
    ]);
    expect(race.days.at(-1)).toBe('2027-01-05');
    expect(race.lines.map((line) => line.cumulativePoints)).toEqual([
      [0, 0, 0, 30, 60],
      [0, 0, 0, 12, 12],
    ]);
    expect(records.map(({ kind, holder, value }) => [kind, holder.name, value])).toEqual([
      ['most-done-task', 'Trier le garage', 2],
      ['rarest-task', 'Détartrer la bouilloire', 1],
      ['best-ratio-task', 'Trier le garage', 30],
      ['longest-streak', 'Papa Poule', 2],
      ['most-varied-member', 'Cousin Tournevis', 1],
      ['biggest-day', 'Papa Poule', 30],
    ]);
  });

  it('drops the points of a refused success at once, and its author with their last one', async () => {
    const { papa, cousin, admin, garage, kettle } = await setUpMembers();
    const refused = await declareSuccess(papa.browser, garage.id);
    await declareSuccess(cousin.browser, kettle.id);
    await askRefusal(admin.browser, refused.id, 'La photo montre un autre garage');

    const standings = await readStandings(papa.browser);
    expect(standings.ranking.map(({ rank, pseudo }) => [rank, pseudo])).toEqual([
      [1, 'Cousin Tournevis'],
    ]);
    expect(standings.race.lines).toHaveLength(1);
    expect(JSON.stringify(standings.records)).not.toContain('Papa Poule');
  });

  it('counts on the calendar what the ranking counts, day by day and without a refused success', async () => {
    const { papa, cousin, admin, garage, kettle } = await setUpMembers();
    const refused = await declareSuccess(papa.browser, kettle.id);
    await declareSuccess(papa.browser, garage.id);
    await declareSuccess(cousin.browser, kettle.id);
    await askRefusal(admin.browser, refused.id, 'La photo montre une autre bouilloire');
    await papa.browser.moveClock(TUESDAY_AFTER_MIDNIGHT);
    await declareSuccess(papa.browser, garage.id);

    const { ranking, days } = await readStandings(papa.browser);
    const papaInGarage = {
      memberId: papa.member.id,
      pseudo: 'Papa Poule',
      taskTitle: 'Trier le garage',
      points: 30,
    };
    const cousinAtKettle = {
      memberId: cousin.member.id,
      pseudo: 'Cousin Tournevis',
      taskTitle: 'Détartrer la bouilloire',
      points: 12,
    };
    expect(days).toEqual([
      { dayKey: '2027-01-01', points: 0, successes: [] },
      { dayKey: '2027-01-02', points: 0, successes: [] },
      { dayKey: '2027-01-03', points: 0, successes: [] },
      { dayKey: '2027-01-04', points: 42, successes: [papaInGarage, cousinAtKettle] },
      { dayKey: '2027-01-05', points: 30, successes: [papaInGarage] },
    ]);
    expect(sumOfPoints(days)).toBe(sumOfPoints(ranking));
  });

  it('shows everyone the goal of each member still without a success, before the month and during it', async () => {
    const papa = await signUpAs('Papa Poule');
    const cousin = await signUpAs('Cousin Tournevis');
    const admin = await signUpAdmin('Mamie Gâteau');
    const kettle = await adoptTask(admin.browser, 12, { limit: 'unlimited' });
    await papa.browser.moveClock(VOTED_AT);
    await papa.browser.request('PUT', '/api/me/goal', { goalPoints: 7531 });
    const papaWaiting = {
      memberId: papa.member.id,
      pseudo: 'Papa Poule',
      photoVersion: null,
      goalPoints: 7531,
    };
    await cousin.browser.moveClock(VOTED_AT);
    expect((await readStandings(cousin.browser)).waiting).toEqual([papaWaiting]);

    for (const { browser } of [papa, cousin, admin]) await browser.moveClock(MONDAY);
    const success = await declareSuccess(papa.browser, kettle.id);
    const ranked = await readStandings(cousin.browser);
    expect(ranked.waiting).toEqual([]);
    expect(ranked.ranking.map(({ goalPoints }) => goalPoints)).toEqual([7531]);

    await askRefusal(admin.browser, success.id, 'La photo montre une autre bouilloire');
    const refused = await readStandings(cousin.browser);
    expect(refused.ranking).toEqual([]);
    expect(refused.waiting).toEqual([papaWaiting]);
  });

  it('names the portrait of a member by its version, and never by its key', async () => {
    const { papa, kettle } = await setUpMembers();
    const objectKey = await uploadPhoto(app, papa.browser, 'portrait');
    await papa.browser.request('PUT', '/api/me/photo', { objectKey });
    await declareSuccess(papa.browser, kettle.id);

    const { member } = await readMe(papa.browser);
    const [first] = (await readStandings(papa.browser)).ranking;
    expect(first?.photoVersion).toBe(member?.photoVersion);
    const answer = await (await papa.browser.request('GET', '/api/standings')).text();
    expect(answer).not.toContain('portraits/');
  });

  it('has nobody and no day before 1 January, and says nothing of an open vote', async () => {
    const { papa, admin, kettle } = await setUpMembers();
    await declareSuccess(papa.browser, kettle.id);
    await admin.browser.moveClock(VOTED_AT);
    const open = await proposeTask(admin.browser, { title: 'Purger le radiateur' });
    await castVote(admin.browser, open.id, { kind: 'points', points: 73 });
    expect(await readStandings(admin.browser)).toEqual({
      ranking: [],
      waiting: [],
      race: { days: [], lines: [] },
      days: [],
      records: [],
    });
  });

  it('stays readable and frozen after the end, with the whole month in the race', async () => {
    const { papa, kettle } = await setUpMembers();
    await declareSuccess(papa.browser, kettle.id);
    await papa.browser.moveClock(FEBRUARY);
    const { ranking, race, days } = await readStandings(papa.browser);
    expect(ranking[0]?.points).toBe(12);
    expect(race.days).toHaveLength(31);
    expect(days).toHaveLength(31);
  });

  it('answers nothing to a visitor', async () => {
    expect((await new Browser().request('GET', '/api/standings')).status).toBe(401);
  });
});

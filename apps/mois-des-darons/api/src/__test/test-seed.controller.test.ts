import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createApp } from '@api/app';
import { Browser, FIRST_ADMIN_PSEUDO, readMe, signUpAs } from '../../../test/account-utils';
import { readBoardList } from '../../../test/board-utils';
import {
  readStandings,
  readSuccesses,
  readTasks,
  type SuccessSnapshot,
} from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { createAppWithLocalPhotos } from '../../../test/photo-utils';

const RUNNING_MONTH = '2027-01-17T12:00:00+01:00';
const DECEMBER = '2026-12-24T12:00:00+01:00';
const SEED_PATH = '/api/__test/seed';

const summarySchema = z.strictObject({
  now: z.iso.datetime(),
  password: z.string(),
  pseudos: z.array(z.string()),
  tasks: z.number(),
  successes: z.number(),
});

const app = createAppWithLocalPhotos();

async function askSeed(browser: Browser, body?: unknown) {
  const response = await browser.request('POST', SEED_PATH, body);
  expect(response.status).toBe(200);
  const summary: unknown = await response.json();
  return summarySchema.parse(summary);
}

async function signInAs(pseudo: string, password: string): Promise<Browser> {
  const browser = new Browser(app);
  await browser.moveClock(RUNNING_MONTH);
  const answer = await browser.request('POST', '/api/accounts/sign-in', { pseudo, password });
  expect(answer.status).toBe(200);
  return browser;
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('seeding a month', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('fills every screen around the instant it is given', async () => {
    const { password, pseudos } = await askSeed(new Browser(app), { now: RUNNING_MONTH });
    expect(pseudos).toHaveLength(8);
    const admin = await signInAs(FIRST_ADMIN_PSEUDO, password);
    expect((await readMe(admin)).member).toMatchObject({ isAdmin: true, goalPoints: 400 });

    const { ranking, race, days, records } = await readStandings(admin);
    expect(ranking).toHaveLength(8);
    expect(ranking.filter(({ goalPoints }) => goalPoints === null)).toHaveLength(1);
    expect(race.days).toHaveLength(17);
    expect(days.at(-1)).toMatchObject({
      dayKey: '2027-01-17',
      points: 65,
      successes: [
        { pseudo: 'Moustache', points: 40 },
        { pseudo: 'Tondeuse', points: 15 },
        { pseudo: 'Bricole', points: 10 },
      ],
    });
    expect(records).toHaveLength(6);
    expect(new Set((await readTasks(admin)).map(({ status }) => status.kind))).toEqual(
      new Set(['voting', 'adopted', 'discarded']),
    );
  });

  it('gives proofs that open, private ones that do not, and a reason its author reads', async () => {
    const { password } = await askSeed(new Browser(app), { now: RUNNING_MONTH });
    const author = await signInAs('Tondeuse', password);
    const successes = await readSuccesses(author);
    expect(new Set(successes.map(({ proof }) => proof))).toEqual(
      new Set(['none', 'visible', 'admins-only']),
    );
    expect(successes.filter(({ isRefused }) => isRefused)).toMatchObject([
      { declaredBy: { pseudo: 'Tondeuse' }, refusalReason: expect.any(String) },
    ]);
    const askProof = async (access: SuccessSnapshot['proof']) => {
      const success = successes.find(({ proof }) => proof === access);
      return await author.request('GET', `/api/successes/${success?.id}/proof`);
    };
    expect((await askProof('admins-only')).status).toBe(403);
    const address = (await askProof('visible')).headers.get('location');
    const photo = await author.request('GET', address ?? '');
    expect(photo.status).toBe(200);
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
  });

  it.each([DECEMBER, RUNNING_MONTH])(
    'gives a board in each state on %s, shown to who may see it',
    async (now) => {
      const { password } = await askSeed(new Browser(app), { now });
      const listAs = async (pseudo: string) => {
        const { boards } = await readBoardList(await signInAs(pseudo, password));
        return boards.map((board) => [
          board.author.pseudo,
          board.published?.name ?? null,
          board.waiting?.content.name ?? null,
          board.draft?.name ?? null,
          board.isLastVersionRefused,
        ]);
      };
      const publishedForAll = [
        ['Pantoufle', 'Pantoufle dort-il ?', null, null, false],
        ['Moustache', 'Le point du matin', null, null, false],
      ];
      expect(await listAs('Claquette')).toEqual(publishedForAll);
      expect(await listAs(FIRST_ADMIN_PSEUDO)).toEqual([
        ['Grand Daron', null, null, 'Lève-tôt et couche-tard', false],
        ['Barbecue', null, 'Qui fait quoi le samedi', null, false],
        ...publishedForAll,
      ]);
      expect(await listAs('Tondeuse')).toContainEqual([
        'Tondeuse',
        null,
        null,
        'Tondeuse, le meilleur de nous tous',
        true,
      ]);
      expect(await listAs('Pantoufle')).toContainEqual([
        'Pantoufle',
        'Pantoufle dort-il ?',
        null,
        'Pantoufle dort enfin',
        false,
      ]);
    },
  );

  it('seeds around the clock of the browser when no instant is given', async () => {
    const tester = new Browser(app);
    await tester.moveClock(DECEMBER);
    expect((await askSeed(tester, {})).successes).toBe(0);
    await tester.moveClock(RUNNING_MONTH);
    const { now, successes } = await askSeed(tester, {});
    expect(now).toMatch(/^2027-01-17T11:00:/u);
    expect(successes).toBeGreaterThan(50);
  });

  it('answers a request without a body, as the preview workflow sends it', async () => {
    expect((await app.request(SEED_PATH, { method: 'POST' })).status).toBe(200);
  });

  it('erases what was there, and can run twice', async () => {
    const { browser } = await signUpAs('Papa Poule', new Browser(app));
    const first = await askSeed(browser, { now: RUNNING_MONTH });
    expect((await readMe(browser)).member).toBeNull();
    expect(await askSeed(browser, { now: RUNNING_MONTH })).toEqual(first);
    const admin = await signInAs(FIRST_ADMIN_PSEUDO, first.password);
    expect(await readTasks(admin)).toHaveLength(first.tasks);
  });

  it('refuses a date with no offset, and erases nothing', async () => {
    const { browser } = await signUpAs('Papa Poule', new Browser(app));
    const answer = await browser.request('POST', SEED_PATH, { now: '2027-01-17T12:00:00' });
    expect(answer.status).toBe(400);
    expect((await readMe(browser)).member?.pseudo).toBe('Papa Poule');
  });

  it('does not exist in production', async () => {
    const { browser } = await signUpAs('Papa Poule', new Browser(app));
    vi.stubEnv('ALLOW_TEST_SEED', '');
    const production = new Browser(createApp());
    expect((await production.request('POST', SEED_PATH)).status).toBe(404);
    expect((await readMe(browser)).member?.pseudo).toBe('Papa Poule');
  });
});

import { beforeEach, describe, expect, it } from 'vitest';
import {
  askSignUp,
  Browser,
  readMe,
  readMember,
  readRefusal,
  signUpAs,
} from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';

const JUST_BEFORE_THE_MONTH = '2026-12-31T23:59:00+01:00';
const PARIS_MIDNIGHT_OF_JANUARY = '2027-01-01T00:00:00+01:00';
const MID_JANUARY = '2027-01-15T12:00:00+01:00';
const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';

async function askGoal(browser: Browser, goalPoints: unknown): Promise<Response> {
  return await browser.request('PUT', '/api/me/goal', { goalPoints });
}

// @FollowsBlueprint test-back-e2e
describe('reading who is signed in', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('tells a visitor the phase of the month and no member', async () => {
    const visitor = new Browser();
    await visitor.moveClock('2027-01-15T08:30:00Z');
    const answer = await readMe(visitor);
    expect(answer.member).toBeNull();
    expect(answer.competition).toMatchObject({
      phase: 'running',
      startsAt: '2026-12-31T23:00:00.000Z',
      endsAt: '2027-01-31T23:00:00.000Z',
    });
    expect(answer.competition.now).toMatch(/^2027-01-15T08:30:/u);
  });

  it('reads a cookie nobody was given as signed out', async () => {
    const visitor = new Browser();
    visitor.setCookie('mois_des_darons_session', 'forged.signature');
    expect((await readMe(visitor)).member).toBeNull();
  });
});

describe('changing the goal', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('saves a new goal until the last minute of December', async () => {
    const { browser, member } = await signUpAs('Papa Poule');
    await browser.moveClock(JUST_BEFORE_THE_MONTH);
    const response = await askGoal(browser, 500);
    expect(response.status).toBe(200);
    expect(await readMember(response)).toEqual({ ...member, goalPoints: 500 });
    expect((await readMe(browser)).member?.goalPoints).toBe(500);
  });

  it('changes the goal of the member who asks and of nobody else', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const other = await signUpAs('Mamie Gâteau');
    await askGoal(other.browser, 300);
    await browser.moveClock(JUST_BEFORE_THE_MONTH);
    await askGoal(browser, 500);
    expect((await readMe(other.browser)).member?.goalPoints).toBe(300);
  });

  it('refuses a change from the Paris midnight of 1 January, and keeps the goal', async () => {
    const { browser } = await signUpAs('Papa Poule');
    await askGoal(browser, 300);
    await browser.moveClock(PARIS_MIDNIGHT_OF_JANUARY);
    const response = await askGoal(browser, 500);
    expect(response.status).toBe(409);
    expect(await readRefusal(response)).toBe('goal-locked');
    expect((await readMe(browser)).member?.goalPoints).toBe(300);
  });

  it('lets a member with no goal pick one during the month, then locks it', async () => {
    const browser = new Browser();
    await browser.moveClock(MID_JANUARY);
    expect((await readMember(await askSignUp(browser, 'Papa Poule'))).goalPoints).toBeNull();
    expect((await readMember(await askGoal(browser, 120))).goalPoints).toBe(120);
    expect(await readRefusal(await askGoal(browser, 500))).toBe('goal-locked');
    expect((await readMe(browser)).member?.goalPoints).toBe(120);
  });

  it('keeps one of two first goals sent at once during the month', async () => {
    const { browser } = await signUpAs('Papa Poule');
    await browser.moveClock(MID_JANUARY);
    const responses = await Promise.all([askGoal(browser, 120), askGoal(browser, 500)]);
    const statuses = responses.map((response) => response.status);
    expect(statuses.toSorted((left, right) => left - right)).toEqual([200, 409]);
  });

  it('says the month is over from the Paris midnight of 1 February', async () => {
    const { browser } = await signUpAs('Papa Poule');
    await browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const response = await askGoal(browser, 500);
    expect(response.status).toBe(409);
    expect(await readRefusal(response)).toBe('competition-over');
  });

  it('refuses a goal out of bounds and a visitor with no session', async () => {
    const { browser } = await signUpAs('Papa Poule');
    expect((await askGoal(browser, 0)).status).toBe(400);
    expect((await askGoal(browser, 10_000)).status).toBe(400);
    const visitor = await askGoal(new Browser(), 500);
    expect(visitor.status).toBe(401);
    expect(await readRefusal(visitor)).toBe('session-required');
  });
});

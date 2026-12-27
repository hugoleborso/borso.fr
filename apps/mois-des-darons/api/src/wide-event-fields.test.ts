import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Browser } from '../../test/account-utils';
import {
  adoptTask,
  askLimit,
  askProposal,
  askRefusal,
  askTaskDeletion,
  askVote,
  declareSuccess,
  proposeTask,
  signUpAdmin,
} from '../../test/competition-utils';
import { truncateAllTables } from '../../test/database-utils';
import { ToolCaller } from '../../test/mcp-utils';
import { readWideEvents } from '../../test/wide-event-utils';

const DECEMBER = '2026-12-28T10:00:00+01:00';
const JANUARY = '2027-01-12T10:00:00+01:00';
const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const UNKNOWN_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';

async function readEventOf(ask: () => Promise<unknown>) {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  await ask();
  const event = readWideEvents(write).at(-1);
  write.mockRestore();
  return event;
}

async function setUpAdmin(now: string) {
  const admin = await signUpAdmin('Mamie Gâteau');
  await admin.browser.moveClock(now);
  return admin;
}

async function declareTwice(browser: Browser): Promise<void> {
  const task = await adoptTask(browser, 5, { limit: 'unlimited' });
  await browser.moveClock(JANUARY);
  await declareSuccess(browser, task.id);
  await declareSuccess(browser, task.id);
}

beforeEach(async () => {
  await truncateAllTables();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-back-e2e
describe('the event of a refused request', () => {
  it('names the task, the success, the member or the grant it was about, once the month is over', async () => {
    const { browser } = await setUpAdmin(PARIS_MIDNIGHT_OF_FEBRUARY);
    const over = { 'refusal.reason': 'competition-over' };
    const about = { 'task.id': UNKNOWN_ID, ...over };
    expect(
      await readEventOf(async () => await askLimit(browser, UNKNOWN_ID, 'daily')),
    ).toMatchObject(about);
    expect(
      await readEventOf(async () => await askVote(browser, UNKNOWN_ID, { kind: 'refusal' })),
    ).toMatchObject(about);
    expect(await readEventOf(async () => await askTaskDeletion(browser, UNKNOWN_ID))).toMatchObject(
      about,
    );
    expect(
      await readEventOf(async () => await askRefusal(browser, UNKNOWN_ID, 'Photo floue')),
    ).toMatchObject({ 'success.id': UNKNOWN_ID, ...over });
    expect(
      await readEventOf(async () => await askProposal(browser, { title: 'Trier', limit: 'once' })),
    ).toMatchObject({ 'task.id': expect.any(String), 'task.limit': 'once', ...over });
    expect(
      await readEventOf(
        async () =>
          await browser.request('PUT', `/api/members/${UNKNOWN_ID}/admin`, { isAdmin: true }),
      ),
    ).toMatchObject({ 'team.changed_member_id': UNKNOWN_ID, 'team.is_admin': true, ...over });
    expect(
      await readEventOf(
        async () => await browser.request('DELETE', `/api/assistant-grants/${UNKNOWN_ID}`),
      ),
    ).toMatchObject({
      'assistant.grant_id': UNKNOWN_ID,
      'refusal.reason': 'assistant-grant-not-found',
    });
  });
});

describe('the event of a read', () => {
  it('says how many rows the site was given', async () => {
    const { browser } = await setUpAdmin(DECEMBER);
    await declareTwice(browser);
    for (const [path, fields] of [
      ['/api/tasks', { 'task.listed': 1 }],
      ['/api/successes', { 'success.listed': 2 }],
      ['/api/standings', { 'standings.success_count': 2, 'standings.ranked_count': 1 }],
      ['/api/members', { 'team.member_count': 1 }],
      ['/api/assistant-grants', { 'assistant.grants_listed': 0 }],
    ] as const) {
      expect(await readEventOf(async () => await browser.request('GET', path))).toMatchObject(
        fields,
      );
    }
  });

  it('says how many rows the assistant was given, apart from how many were read', async () => {
    const { browser } = await setUpAdmin(DECEMBER);
    await declareTwice(browser);
    const assistant = await ToolCaller.connect(browser, JANUARY);
    expect(
      await readEventOf(async () => await assistant.read('list_successes', { count: 1 })),
    ).toMatchObject({ 'success.listed': 2, 'success.returned': 1 });
    expect(
      await readEventOf(async () => await assistant.read('list_tasks', { status: 'voting' })),
    ).toMatchObject({ 'task.listed': 1, 'task.returned': 0 });
  });
});

describe('the event of a vote', () => {
  it('counts the votes there were before it', async () => {
    const first = await setUpAdmin(DECEMBER);
    const second = await signUpAdmin('Tonton Bricole');
    await second.browser.moveClock(DECEMBER);
    const task = await proposeTask(first.browser);
    const vote = { kind: 'points', points: 73 };
    for (const [count, { browser }] of [first, second].entries()) {
      const event = await readEventOf(async () => await askVote(browser, task.id, vote));
      expect(event).toMatchObject({ 'task.id': task.id, 'vote.count_before': count });
      expect(JSON.stringify(event)).not.toMatch(/"points"/u);
    }
  });
});

describe('the event of a task deleted', () => {
  it('counts the votes deleted with it, and says neither how they voted nor the title', async () => {
    const { browser } = await setUpAdmin(DECEMBER);
    const task = await proposeTask(browser);
    await askVote(browser, task.id, { kind: 'points', points: 73 });
    const event = await readEventOf(async () => await askTaskDeletion(browser, task.id));
    expect(event).toMatchObject({
      'task.id': task.id,
      'vote.count_before': 1,
      'product.events': ['task_deleted'],
    });
    expect(JSON.stringify(event)).not.toMatch(/"points"|bouilloire/u);
  });
});

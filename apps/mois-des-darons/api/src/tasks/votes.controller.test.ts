import { eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Browser,
  FIRST_ADMIN_PSEUDO,
  giveAdminRight,
  readRefusal,
  signUpAs,
} from '../../../test/account-utils';
import {
  askDeclaration,
  askLimit,
  askTaskDeletion,
  askVote,
  castVote,
  proposeTask,
  readTask,
  readTasks,
  signUpAdmin,
} from '../../../test/competition-utils';
import {
  abortCommitsWritingTable,
  runSecondWhileFirstWaitsOnHold,
  truncateAllTables,
} from '../../../test/database-utils';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { successTable, taskTable, taskVoteTable } from '../database/schema';

const PROPOSED_AT = '2027-01-04T10:00:00+01:00';
const ONE_MINUTE_BEFORE_THE_CLOSE = '2027-01-05T09:59:00+01:00';
const AFTER_THE_CLOSE = '2027-01-05T10:01:00+01:00';
const HOURS_LATER = '2027-01-04T16:00:00+01:00';
const CLOSES_AT = expect.stringMatching(/^2027-01-05T09:00/u);
const DAYS_LATER = '2027-01-11T10:00:00+01:00';
const LAST_MINUTE_OF_THAT_VOTE = '2027-01-12T09:59:00+01:00';
const A_DAY_AFTER_DAYS_LATER = '2027-01-12T10:01:00+01:00';
const NOT_STARTED = { kind: 'voting', closesAt: null };
const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const UNKNOWN_TASK_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const REFUSAL = { kind: 'refusal' } as const;

async function setUpVote() {
  const author = await signUpAs('Papa Poule');
  const first = await signUpAdmin('Mamie Gâteau');
  const second = await signUpAdmin('Tonton Bricole');
  await author.browser.moveClock(PROPOSED_AT);
  await first.browser.moveClock(PROPOSED_AT);
  await second.browser.moveClock(PROPOSED_AT);
  return { author, first, second, task: await proposeTask(author.browser) };
}

async function setUpClosingVote() {
  const { author, first, second, task } = await setUpVote();
  await first.browser.moveClock(DAYS_LATER);
  await castVote(first.browser, task.id, { kind: 'points', points: 37 });
  await author.browser.moveClock(LAST_MINUTE_OF_THAT_VOTE);
  await second.browser.moveClock(A_DAY_AFTER_DAYS_LATER);
  return {
    task,
    delete: async () => await askTaskDeletion(author.browser, task.id),
    declare: async () => await askDeclaration(second.browser, task.id),
    readTasks: async () => await readTasks(second.browser),
  };
}

function holdTaskRow(taskId: string) {
  return async (executor: DatabaseExecutor) =>
    await executor
      .select({ id: taskTable.id })
      .from(taskTable)
      .where(eq(taskTable.id, taskId))
      .for('update');
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('voting on a task', () => {
  it('adopts the task on the mean of the points votes and names each vote to everyone', async () => {
    const { author, first, second, task } = await setUpVote();
    await castVote(first.browser, task.id, { kind: 'points', points: 37 });
    await castVote(second.browser, task.id, { kind: 'points', points: 72 });
    await author.browser.moveClock(AFTER_THE_CLOSE);
    expect(await readTasks(author.browser)).toEqual([
      expect.objectContaining({
        status: { kind: 'adopted', points: 55 },
        votes: [
          {
            adminId: first.member.id,
            adminPseudo: 'Mamie Gâteau',
            vote: { kind: 'points', points: 37 },
          },
          {
            adminId: second.member.id,
            adminPseudo: 'Tonton Bricole',
            vote: { kind: 'points', points: 72 },
          },
        ],
      }),
    ]);
  });

  it('lets an admin change their vote while it is open, and keeps the last one', async () => {
    const { first, task } = await setUpVote();
    await castVote(first.browser, task.id, { kind: 'points', points: 37 });
    await castVote(first.browser, task.id, REFUSAL);
    await first.browser.moveClock(ONE_MINUTE_BEFORE_THE_CLOSE);
    expect(await castVote(first.browser, task.id, { kind: 'points', points: 73 })).toMatchObject({
      status: { kind: 'voting' },
      ownVote: { kind: 'points', points: 73 },
    });
    await first.browser.moveClock(AFTER_THE_CLOSE);
    expect(await readTasks(first.browser)).toEqual([
      expect.objectContaining({ status: { kind: 'adopted', points: 73 } }),
    ]);
  });

  it("counts the first admin's vote on their own proposal, which sets the value alone", async () => {
    const { browser } = await signUpAs(FIRST_ADMIN_PSEUDO);
    await browser.moveClock(PROPOSED_AT);
    const task = await proposeTask(browser);
    await castVote(browser, task.id, { kind: 'points', points: 12 });
    await browser.moveClock(AFTER_THE_CLOSE);
    expect(await readTasks(browser)).toEqual([
      expect.objectContaining({ status: { kind: 'adopted', points: 12 } }),
    ]);
  });

  it('discards the task and reveals the votes at the second refusal, then takes no vote', async () => {
    const { author, first, second, task } = await setUpVote();
    await castVote(first.browser, task.id, REFUSAL);
    expect(await castVote(second.browser, task.id, REFUSAL)).toMatchObject({
      status: { kind: 'discarded', reason: 'refused' },
      votes: [{ adminPseudo: 'Mamie Gâteau' }, { adminPseudo: 'Tonton Bricole' }],
    });
    expect((await readTasks(author.browser))[0]).toHaveProperty('votes');
    const late = await askVote(first.browser, task.id, { kind: 'points', points: 5 });
    expect(late.status).toBe(409);
    expect(await readRefusal(late)).toBe('vote-closed');
  });

  it('keeps a task without points open for days, then closes it 24 hours after the first ones', async () => {
    const { author, first, second, task } = await setUpVote();
    await castVote(first.browser, task.id, REFUSAL);
    await second.browser.moveClock(DAYS_LATER);
    expect((await readTasks(second.browser))[0]?.status).toEqual(NOT_STARTED);
    expect(await castVote(second.browser, task.id, { kind: 'points', points: 40 })).toMatchObject({
      status: { kind: 'voting', closesAt: expect.stringMatching(/^2027-01-12T09:00/u) },
    });
    await author.browser.moveClock(A_DAY_AFTER_DAYS_LATER);
    expect((await readTasks(author.browser))[0]?.status).toEqual({ kind: 'adopted', points: 40 });
  });

  it('takes votes until 1 January on a task that got its first points in 2026', async () => {
    const { first, second, task } = await setUpVote();
    await first.browser.moveClock('2026-12-26T10:00:00+01:00');
    const { status } = await castVote(first.browser, task.id, { kind: 'points', points: 20 });
    expect(status).toEqual({
      kind: 'voting',
      closesAt: expect.stringMatching(/^2026-12-31T23:00:00/u),
    });
    await second.browser.moveClock('2026-12-31T23:59:00+01:00');
    await castVote(second.browser, task.id, { kind: 'points', points: 40 });
    await second.browser.moveClock('2027-01-01T00:00:00+01:00');
    const late = await askVote(second.browser, task.id, { kind: 'points', points: 50 });
    expect(await readRefusal(late)).toBe('vote-closed');
    expect((await readTasks(second.browser))[0]?.status).toEqual({ kind: 'adopted', points: 30 });
  });

  it('keeps the closing time of the first points when the vote changes, turns into a refusal or gets company', async () => {
    const { first, second, task } = await setUpVote();
    const { status } = await castVote(first.browser, task.id, { kind: 'points', points: 37 });
    expect(status).toEqual({ kind: 'voting', closesAt: CLOSES_AT });
    await first.browser.moveClock(HOURS_LATER);
    await second.browser.moveClock(HOURS_LATER);
    const changed = await castVote(first.browser, task.id, { kind: 'points', points: 50 });
    expect(changed.status).toEqual(status);
    expect((await castVote(first.browser, task.id, REFUSAL)).status).toEqual(status);
    const joined = await castVote(second.browser, task.id, { kind: 'points', points: 20 });
    expect(joined.status).toEqual(status);
  });

  it('refuses a vote after the 24 hours, and discards a task whose only points became a refusal', async () => {
    const { first, task } = await setUpVote();
    await castVote(first.browser, task.id, { kind: 'points', points: 5 });
    await castVote(first.browser, task.id, REFUSAL);
    await first.browser.moveClock(AFTER_THE_CLOSE);
    const late = await askVote(first.browser, task.id, { kind: 'points', points: 5 });
    expect(late.status).toBe(409);
    expect(await readRefusal(late)).toBe('vote-closed');
    expect((await readTasks(first.browser))[0]?.status).toEqual({
      kind: 'discarded',
      reason: 'no-points-vote',
    });
  });

  it('counts from the points cast before their instant was stored, and keeps it at the next vote', async () => {
    const { first, task } = await setUpVote();
    await castVote(first.browser, task.id, { kind: 'points', points: 5 });
    await getDatabase().update(taskTable).set({ firstPointsAt: null });
    const open = (await readTasks(first.browser))[0]?.status;
    expect(open).toEqual({ kind: 'voting', closesAt: CLOSES_AT });
    await first.browser.moveClock(HOURS_LATER);
    expect((await castVote(first.browser, task.id, REFUSAL)).status).toEqual(open);
  });
});

describe('a vote still open', () => {
  it('shows no amount, refusal, count or voter in any answer but the own vote, and no log says how one voted', async () => {
    const { author, first, second, task } = await setUpVote();
    const third = await signUpAdmin('Cousin Tournevis');
    await third.browser.moveClock(PROPOSED_AT);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await castVote(first.browser, task.id, { kind: 'points', points: 37 });
    await castVote(second.browser, task.id, REFUSAL);
    const lines = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();
    expect(lines.filter((line) => line === '{"event":"vote_cast"}\n')).toHaveLength(2);
    expect(lines.join('')).not.toMatch(/"points"|refusal/u);

    for (const reader of [author, third]) {
      const answers = await Promise.all([
        reader.browser.request('GET', '/api/tasks'),
        reader.browser.request('GET', '/api/me'),
      ]);
      const text = (await Promise.all(answers.map(async (answer) => await answer.text()))).join('');
      expect(text).toContain(task.id);
      expect(text).not.toMatch(/"points"|refusal|"votes"|Mamie Gâteau|Tonton Bricole/u);
      expect(text).not.toContain(first.member.id);
      expect(text).not.toContain(second.member.id);
    }
    const changedLimit = await (await askLimit(third.browser, task.id, 'daily')).text();
    expect(changedLimit).not.toMatch(/"points"|refusal|"votes"|Mamie Gâteau|Tonton Bricole/u);
    expect((await readTasks(second.browser))[0]).toMatchObject({ ownVote: REFUSAL });
  });
});

describe('two admins voting at the same instant', () => {
  it('lets no vote reopen a task the second refusal has just discarded', async () => {
    const { first, second, task } = await setUpVote();
    await castVote(first.browser, task.id, REFUSAL);
    const [refusal, change] = await runSecondWhileFirstWaitsOnHold(
      holdTaskRow(task.id),
      async () => await askVote(second.browser, task.id, REFUSAL),
      async () => await askVote(first.browser, task.id, { kind: 'points', points: 5 }),
    );
    expect(refusal.status).toBe(200);
    expect(change.status).toBe(409);
    expect(await readRefusal(change)).toBe('vote-closed');
    expect((await readTasks(first.browser))[0]?.status).toEqual({
      kind: 'discarded',
      reason: 'refused',
    });
  });

  it('starts the 24 hours at the points that came first', async () => {
    const { first, second, task } = await setUpVote();
    await second.browser.moveClock(HOURS_LATER);
    const answers = await runSecondWhileFirstWaitsOnHold(
      holdTaskRow(task.id),
      async () => await askVote(first.browser, task.id, { kind: 'points', points: 30 }),
      async () => await askVote(second.browser, task.id, { kind: 'points', points: 40 }),
    );
    for (const answer of answers) {
      expect((await readTask(answer)).status).toEqual({ kind: 'voting', closesAt: CLOSES_AT });
    }
    expect((await readTasks(first.browser))[0]?.status).toEqual({
      kind: 'voting',
      closesAt: CLOSES_AT,
    });
  });

  it('casts the vote once when the first commit loses a conflict', async () => {
    const { first, task } = await setUpVote();
    const removeSimulatedConflict = await abortCommitsWritingTable('task_vote', 1);
    try {
      expect((await askVote(first.browser, task.id, REFUSAL)).status).toBe(200);
    } finally {
      await removeSimulatedConflict();
    }
    expect((await readTasks(first.browser))[0]).toMatchObject({ ownVote: REFUSAL });
  });
});

describe('deleting a task at the vote', () => {
  it('takes the task of its author away from everyone with its votes, and leaves the others', async () => {
    const { author, first, second, task } = await setUpVote();
    const other = await proposeTask(author.browser);
    await castVote(first.browser, task.id, { kind: 'points', points: 37 });
    await castVote(second.browser, task.id, REFUSAL);
    await castVote(first.browser, other.id, REFUSAL);
    expect((await askTaskDeletion(author.browser, task.id)).status).toBe(204);
    expect((await readTasks(first.browser)).map(({ id }) => id)).toEqual([other.id]);
    const votes = await getDatabase().select({ taskId: taskVoteTable.taskId }).from(taskVoteTable);
    expect(votes).toEqual([{ taskId: other.id }]);
    const again = await askTaskDeletion(author.browser, task.id);
    expect(again.status).toBe(404);
    expect(await readRefusal(again)).toBe('task-not-found');
  });

  it('refuses a member and an admin who did not propose it, and changes nothing', async () => {
    const { first, task } = await setUpVote();
    const stranger = await signUpAs('Cousin Tournevis');
    await stranger.browser.moveClock(PROPOSED_AT);
    for (const { browser } of [first, stranger]) {
      const response = await askTaskDeletion(browser, task.id);
      expect(response.status).toBe(403);
      expect(await readRefusal(response)).toBe('task-not-owned');
    }
    expect(await readTasks(first.browser)).toEqual([task]);
  });

  it('refuses the author once the task is adopted or discarded', async () => {
    const { author, first, second, task } = await setUpVote();
    const discarded = await proposeTask(author.browser);
    await castVote(first.browser, discarded.id, REFUSAL);
    await castVote(second.browser, discarded.id, REFUSAL);
    await castVote(first.browser, task.id, { kind: 'points', points: 37 });
    await author.browser.moveClock(AFTER_THE_CLOSE);
    for (const { id } of [task, discarded]) {
      const response = await askTaskDeletion(author.browser, id);
      expect(response.status).toBe(409);
      expect(await readRefusal(response)).toBe('vote-closed');
    }
    expect(await readTasks(author.browser)).toHaveLength(2);
  });

  it('refuses an identifier that is not one', async () => {
    const { author } = await setUpVote();
    expect((await askTaskDeletion(author.browser, 'garage')).status).toBe(400);
  });

  it('stores no vote on a task its author has just deleted', async () => {
    const { author, first, task } = await setUpVote();
    const [deletion, vote] = await runSecondWhileFirstWaitsOnHold(
      holdTaskRow(task.id),
      async () => await askTaskDeletion(author.browser, task.id),
      async () => await askVote(first.browser, task.id, { kind: 'points', points: 5 }),
    );
    expect(deletion.status).toBe(204);
    expect(vote.status).toBe(404);
    expect(await readRefusal(vote)).toBe('task-not-found');
    expect(await getDatabase().select().from(taskVoteTable)).toEqual([]);
  });

  it('never deletes a task the second refusal has just discarded', async () => {
    const { author, first, second, task } = await setUpVote();
    await castVote(first.browser, task.id, REFUSAL);
    const [refusal, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdTaskRow(task.id),
      async () => await askVote(second.browser, task.id, REFUSAL),
      async () => await askTaskDeletion(author.browser, task.id),
    );
    expect(refusal.status).toBe(200);
    expect(await readRefusal(deletion)).toBe('vote-closed');
    expect(await readTasks(author.browser)).toHaveLength(1);
  });
});

describe('a deletion and a declaration at the instant the vote closes', () => {
  it('declares nothing on a task its author has just deleted', async () => {
    const vote = await setUpClosingVote();
    const [deletion, declaration] = await runSecondWhileFirstWaitsOnHold(
      holdTaskRow(vote.task.id),
      vote.delete,
      vote.declare,
    );
    expect(deletion.status).toBe(204);
    expect(await readRefusal(declaration)).toBe('task-not-found');
    expect(await getDatabase().select().from(successTable)).toEqual([]);
  });

  it('never deletes a task a member has just declared', async () => {
    const vote = await setUpClosingVote();
    const [declaration, deletion] = await runSecondWhileFirstWaitsOnHold(
      holdTaskRow(vote.task.id),
      vote.declare,
      vote.delete,
    );
    expect(declaration.status).toBe(201);
    expect(await readRefusal(deletion)).toBe('vote-closed');
    expect(await vote.readTasks()).toHaveLength(1);
  });
});

describe('correcting the limit of a task', () => {
  it('changes the limit, even once the task is adopted', async () => {
    const { first, task } = await setUpVote();
    await castVote(first.browser, task.id, { kind: 'points', points: 5 });
    await first.browser.moveClock(AFTER_THE_CLOSE);
    const response = await askLimit(first.browser, task.id, 'weekly');
    expect(response.status).toBe(200);
    expect(await readTask(response)).toMatchObject({
      limit: 'weekly',
      status: { kind: 'adopted', points: 5 },
    });
  });

  it('refuses the later of two limits picked over the same one, and keeps the first', async () => {
    const { first, second, task } = await setUpVote();
    const change = async (browser: Browser, limit: string, seenLimit: string) =>
      await askLimit(browser, task.id, limit, seenLimit);
    expect((await change(first.browser, 'weekly', task.limit)).status).toBe(200);
    const refused = await change(second.browser, 'daily', task.limit);
    expect(refused.status).toBe(409);
    expect(await readRefusal(refused)).toBe('task-limit-changed');
    expect(await readTasks(first.browser)).toMatchObject([{ limit: 'weekly' }]);
    expect((await change(second.browser, 'weekly', task.limit)).status).toBe(200);
    expect((await change(second.browser, 'daily', 'weekly')).status).toBe(200);
  });

  it('lets one of two limits sent at the same instant through', async () => {
    const { first, second, task } = await setUpVote();
    const answers = await Promise.all([
      askLimit(first.browser, task.id, 'weekly'),
      askLimit(second.browser, task.id, 'daily'),
    ]);
    expect(answers.map(({ status }) => status).toSorted((one, other) => one - other)).toEqual([
      200, 409,
    ]);
  });

  it('leaves the limit of every other task as it was', async () => {
    const { author, first, task } = await setUpVote();
    const other = await proposeTask(author.browser, { limit: 'daily' });
    await askLimit(first.browser, task.id, 'weekly');
    const limits = new Map((await readTasks(first.browser)).map((read) => [read.id, read.limit]));
    expect(limits.get(other.id)).toBe('daily');
    expect(limits.get(task.id)).toBe('weekly');
  });
});

describe('the admin routes of a task', () => {
  it('refuse a visitor, a member and a former admin, and change nothing', async () => {
    const { author, first, task } = await setUpVote();
    await giveAdminRight(first.member.id, false);
    for (const [browser, status] of [
      [new Browser(), 401],
      [author.browser, 403],
      [first.browser, 403],
    ] as const) {
      expect((await askVote(browser, task.id, REFUSAL)).status).toBe(status);
      expect((await askLimit(browser, task.id, 'daily')).status).toBe(status);
    }
    expect(await readTasks(first.browser)).toEqual([task]);
  });

  it('refuse an amount out of bounds, an unknown limit, and a task nobody proposed', async () => {
    const { first, task } = await setUpVote();
    const tooMany = await askVote(first.browser, task.id, { kind: 'points', points: 101 });
    expect(tooMany.status).toBe(400);
    expect((await askLimit(first.browser, task.id, 'monthly')).status).toBe(400);
    expect((await askVote(first.browser, 'garage', REFUSAL)).status).toBe(400);
    expect((await askLimit(first.browser, 'garage', 'daily')).status).toBe(400);
    for (const response of [
      await askVote(first.browser, UNKNOWN_TASK_ID, REFUSAL),
      await askLimit(first.browser, UNKNOWN_TASK_ID, 'daily'),
    ]) {
      expect(response.status).toBe(404);
      expect(await readRefusal(response)).toBe('task-not-found');
    }
  });

  it('refuse everyone after the end', async () => {
    const { first, task } = await setUpVote();
    await first.browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    expect(await readRefusal(await askVote(first.browser, task.id, REFUSAL))).toBe(
      'competition-over',
    );
    expect(await readRefusal(await askLimit(first.browser, task.id, 'daily'))).toBe(
      'competition-over',
    );
  });
});

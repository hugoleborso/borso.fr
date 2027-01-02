import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Browser,
  FIRST_ADMIN_PSEUDO,
  giveAdminRight,
  readMe,
  signUpAs,
} from '../../../test/account-utils';
import {
  adoptTask,
  castVote,
  declareSuccess,
  proposeTask,
  readSuccesses,
  readTasks,
  signUpAdmin,
} from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { ISSUER, readGrants, refusal, ToolCaller } from '../../../test/mcp-utils';
import { createAppWithLocalPhotos, uploadPhoto } from '../../../test/photo-utils';
import { readSentNotifications, stubPushService, subscribeDevice } from '../../../test/push-utils';
import { readWideEvents } from '../../../test/wide-event-utils';
import { createApp } from '../app';

const DECEMBER = '2026-12-28T10:00:00+01:00';
const AFTER_THE_CLOSE = '2026-12-29T10:01:00+01:00';
const JANUARY = '2027-01-12T10:00:00+01:00';
const THE_DAY_AFTER = '2027-01-13T10:00:00+01:00';
const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const TITLE = 'Détartrer la bouilloire';
const SOME_ID = '0b6f3c1e-6a53-4f0e-9d57-5a3f0a1c2b4d';
const FOREIGN_VOTE = /37|73|refus|votes|Mamie Gâteau|Tonton Bricole/u;

const READS = ['get_me', 'list_tasks', 'list_successes', 'get_standings'];
const MEMBER_WRITES: Readonly<Record<string, Record<string, unknown>>> = {
  set_goal: { goalPoints: 400 },
  propose_task: { title: 'Trier le garage', limit: 'once' },
  declare_success: { task: TITLE },
  delete_task: { task: TITLE },
};
const ADMIN_WRITES: Readonly<Record<string, Record<string, unknown>>> = {
  vote_on_task: { task: TITLE, points: 37 },
  refuse_task: { task: TITLE },
  set_task_limit: { task: TITLE, limit: 'daily', seen: { limit: 'once' } },
  refuse_success: { success: SOME_ID, reason: 'Photo floue' },
};

async function connectAs(pseudo: string, now: string) {
  const signedUp = await signUpAs(pseudo);
  return { ...signedUp, assistant: await ToolCaller.connect(signedUp.browser, now) };
}

async function connectAdmin(pseudo: string, now: string) {
  const signedUp = await signUpAdmin(pseudo);
  return { ...signedUp, assistant: await ToolCaller.connect(signedUp.browser, now) };
}

async function callEach(
  assistant: ToolCaller,
  inputs: Readonly<Record<string, Record<string, unknown>>>,
) {
  const replies = [];
  for (const [name, input] of Object.entries(inputs)) {
    replies.push({ name, ...(await assistant.call(name, input)) });
  }
  return replies;
}

function expectEach(names: readonly string[], code: string) {
  return names.map((name) => ({ name, ...refusal(code) }));
}

beforeEach(async () => {
  await truncateAllTables();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-back-e2e
describe('the address of the tools', () => {
  it('opens to nobody without a token, and keeps no stream nor session', async () => {
    const app = createApp();
    const anonymous = await app.request('/mcp', { method: 'POST', body: '{}' });
    expect(anonymous.status).toBe(401);
    expect(anonymous.headers.get('www-authenticate')).toContain('resource_metadata');
    for (const method of ['GET', 'DELETE']) {
      const response = await app.request('/mcp', { method });
      expect(response.status).toBe(405);
      expect(response.headers.get('allow')).toBe('POST');
    }
  });

  it('serves every tool under the name and the icon of the application', async () => {
    const { assistant } = await connectAs('Papa Poule', DECEMBER);
    const { tools } = await assistant.client.listTools();
    expect(tools.map((tool) => tool.name).toSorted()).toEqual(
      [...READS, ...Object.keys(MEMBER_WRITES), ...Object.keys(ADMIN_WRITES)].toSorted(),
    );
    expect(assistant.client.getServerVersion()).toMatchObject({
      title: 'Mois des darons',
      websiteUrl: `${ISSUER}/`,
    });
  });
});

describe('dictating ideas to an assistant', () => {
  it('proposes each one as the member, and alerts the admins', async () => {
    const send = stubPushService();
    const admin = await signUpAdmin('Mamie Gâteau');
    await subscribeDevice(admin.browser, 'phone');
    const { browser, member, assistant } = await connectAs('Papa Poule', DECEMBER);
    const titles = ['Prendre rendez-vous chez le dentiste', 'Faire les courses', 'Trier le garage'];
    for (const title of titles) {
      const proposed = await assistant.read('propose_task', { title, limit: 'weekly' });
      expect(proposed).toHaveProperty('title', title);
      expect(proposed).toHaveProperty('status', { kind: 'voting' });
    }
    await browser.moveClock(DECEMBER);
    const tasks = await readTasks(browser);
    expect(tasks.map((task) => task.title).toSorted()).toEqual(titles.toSorted());
    for (const task of tasks) {
      expect(task).toMatchObject({
        limit: 'weekly',
        status: { kind: 'voting' },
        proposedBy: { memberId: member.id },
      });
    }
    expect(readSentNotifications(send)).toHaveLength(titles.length);
  });
});

describe('taking back an idea through an assistant', () => {
  it('deletes the own task of the member by its title, and refuses one of somebody else', async () => {
    const author = await connectAs('Papa Poule', DECEMBER);
    const admin = await connectAdmin('Mamie Gâteau', DECEMBER);
    await author.browser.moveClock(DECEMBER);
    const { id } = await proposeTask(author.browser, { title: TITLE });
    expect(await admin.assistant.call('delete_task', { task: TITLE })).toEqual(
      refusal('task-not-owned'),
    );
    expect(await author.assistant.read('delete_task', { task: TITLE })).toEqual({ deletedId: id });
    expect(await readTasks(author.browser)).toEqual([]);
  });
});

describe('the goal of the member', () => {
  it('is read and changed until the month starts, then locked', async () => {
    const { browser, assistant } = await connectAs('Papa Poule', DECEMBER);
    const ownAnswer = await assistant.read('get_me');
    expect(ownAnswer).not.toHaveProperty('goalPoints');
    expect(ownAnswer).toMatchObject({
      pseudo: 'Papa Poule',
      isAdmin: false,
      points: 0,
      competition: { phase: 'before' },
    });
    expect(await assistant.read('set_goal', { goalPoints: 450 })).toEqual({ goalPoints: 450 });
    expect((await readMe(browser)).member?.goalPoints).toBe(450);
    assistant.moveClock(JANUARY);
    expect(await assistant.call('set_goal', { goalPoints: 10 })).toEqual(refusal('goal-locked'));
  });
});

describe('the month through an assistant', () => {
  it('goes from the vote to the ranking, and a refusal takes the points back', async () => {
    const admin = await connectAdmin('Mamie Gâteau', DECEMBER);
    const author = await connectAs('Papa Poule', DECEMBER);
    await author.assistant.read('propose_task', { title: TITLE, limit: 'daily' });
    expect(
      await admin.assistant.read('vote_on_task', { task: 'detartrer la bouilloire', points: 37 }),
    ).toMatchObject({ status: { kind: 'voting' }, ownVote: 37 });

    author.assistant.moveClock(JANUARY);
    admin.assistant.moveClock(JANUARY);
    expect(await author.assistant.read('list_tasks', { status: 'adopted' })).toMatchObject({
      tasks: [
        {
          status: { kind: 'adopted', points: 37 },
          votes: { 'Mamie Gâteau': 37 },
          isDoneForNow: false,
        },
      ],
    });
    expect(await author.assistant.read('declare_success', { task: TITLE })).toMatchObject({
      task: TITLE,
      points: 37,
    });
    expect(await author.assistant.call('declare_success', { task: TITLE })).toEqual(
      refusal('limit-reached'),
    );
    expect(await author.assistant.read('list_tasks')).toMatchObject({
      tasks: [{ isDoneForNow: true }],
    });
    expect(await author.assistant.read('get_me')).toMatchObject({ points: 37 });
    expect(await admin.assistant.read('get_standings', { race: true })).toMatchObject({
      ranking: [{ rank: 1, pseudo: 'Papa Poule', points: 37 }],
      race: { lines: [{ pseudo: 'Papa Poule' }] },
    });

    await author.browser.moveClock(JANUARY);
    const [success] = await readSuccesses(author.browser);
    expect(
      await admin.assistant.read('refuse_success', { success: success?.id, reason: 'Déjà faite' }),
    ).toMatchObject({ member: 'Papa Poule', isRefused: true, refusalReason: 'Déjà faite' });
    expect(await admin.assistant.read('get_standings')).toEqual({
      ranking: [],
      waiting: [],
      records: [],
    });
    expect((await author.assistant.call('list_successes')).text).toContain('Déjà faite');
    const stranger = await connectAs('Cousin Tournevis', JANUARY);
    expect((await stranger.assistant.call('list_successes')).text).not.toContain('Déjà faite');

    author.assistant.moveClock(THE_DAY_AFTER);
    expect((await author.assistant.call('declare_success', { task: TITLE })).isError).toBe(false);
  });

  it('corrects the limit of a task, and discards one at the second refusal', async () => {
    const first = await connectAdmin('Mamie Gâteau', DECEMBER);
    const second = await connectAdmin('Tonton Bricole', DECEMBER);
    await first.assistant.read('propose_task', { title: TITLE, limit: 'once' });
    const change = { task: TITLE, limit: 'weekly', seen: { limit: 'once' } };
    expect(await first.assistant.read('set_task_limit', change)).toMatchObject({ limit: 'weekly' });
    expect(await second.assistant.call('set_task_limit', { ...change, limit: 'daily' })).toEqual(
      refusal('task-limit-changed'),
    );
    await first.assistant.read('refuse_task', { task: TITLE });
    expect(await second.assistant.read('refuse_task', { task: TITLE })).toMatchObject({
      status: { kind: 'discarded', reason: 'refused' },
      votes: { 'Mamie Gâteau': 'refusal', 'Tonton Bricole': 'refusal' },
    });
    expect(await first.assistant.call('vote_on_task', { task: TITLE, points: 5 })).toEqual(
      refusal('vote-closed'),
    );
  });

  it('refuses a title two tasks share, and takes the identifier of one', async () => {
    const admin = await connectAdmin('Mamie Gâteau', DECEMBER);
    await admin.browser.moveClock(DECEMBER);
    await proposeTask(admin.browser, { title: TITLE });
    const { id } = await proposeTask(admin.browser, { title: TITLE });
    expect(await admin.assistant.call('vote_on_task', { task: TITLE, points: 5 })).toEqual(
      refusal('task-title-ambiguous'),
    );
    expect(await admin.assistant.read('vote_on_task', { task: id, points: 5 })).toMatchObject({
      id,
      ownVote: 5,
    });
    expect(await admin.assistant.call('refuse_task', { task: 'Repeindre' })).toEqual(
      refusal('task-not-found'),
    );
  });
});

describe('a vote still open', () => {
  it('shows an assistant only the own vote of its member, and no log says how one voted', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const author = await connectAs('Papa Poule', DECEMBER);
    const first = await connectAdmin('Mamie Gâteau', DECEMBER);
    const second = await connectAdmin('Tonton Bricole', DECEMBER);
    const third = await connectAdmin('Cousin Tournevis', DECEMBER);
    await author.assistant.read('propose_task', { title: TITLE, limit: 'once' });
    write.mockClear();
    await first.assistant.read('vote_on_task', { task: TITLE, points: 73 });
    const linesOfPoints = write.mock.calls.map(([line]) => String(line));
    write.mockClear();
    await second.assistant.read('refuse_task', { task: TITLE });
    const linesOfRefusal = write.mock.calls.map(([line]) => String(line));

    for (const lines of [linesOfPoints, linesOfRefusal]) {
      expect(lines.join('')).toContain('PUT /api/tasks/:id/vote');
      expect(lines.join('')).not.toMatch(/vote_on_task|refuse_task|refusal|"points"/u);
    }
    for (const reader of [author, third]) {
      for (const name of READS) {
        const reply = await reader.assistant.call(name);
        expect(reply.isError).toBe(false);
        expect(reply.text.replaceAll(/[\da-f]{8}-[\da-f-]{27}/gu, '')).not.toMatch(FOREIGN_VOTE);
      }
    }
    expect(await second.assistant.read('list_tasks')).toMatchObject({
      tasks: [{ ownVote: 'refusal' }],
    });
    const changed = await third.assistant.call('set_task_limit', {
      task: TITLE,
      limit: 'daily',
      seen: { limit: 'once' },
    });
    expect(changed.text).not.toMatch(/"ownVote"|"votes"|refusal/u);
  });
});

describe('a vote refused', () => {
  it('logs the same event whether the assistant gave points or a refusal', async () => {
    const admin = await connectAdmin('Mamie Gâteau', DECEMBER);
    await proposeTask(admin.browser, { title: TITLE });
    await proposeTask(admin.browser, { title: TITLE });
    const events = [];
    for (const [name, input] of [
      ['vote_on_task', { task: TITLE, points: 73 }],
      ['refuse_task', { task: TITLE }],
    ] as const) {
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
      expect(await admin.assistant.call(name, input)).toEqual(refusal('task-title-ambiguous'));
      events.push(readWideEvents(write).at(-1));
      write.mockRestore();
    }
    const [points, refused] = events.map((event) => event?.['mcp.thrown_stacks']);
    expect(points).toEqual([expect.stringContaining('task-tool.service')]);
    expect(refused).toEqual(points);
  });
});

describe('a private proof', () => {
  it('appears to an assistant only as its access, never with an address', async () => {
    const app = createAppWithLocalPhotos();
    const author = await signUpAs('Papa Poule', new Browser(app));
    const admin = await connectAdmin('Mamie Gâteau', JANUARY);
    const stranger = await connectAs('Cousin Tournevis', JANUARY);
    const task = await adoptTask(admin.browser, 37);
    await author.browser.moveClock(JANUARY);
    const proofKey = await uploadPhoto(app, author.browser, 'proof');
    await declareSuccess(author.browser, task.id, { proofKey, isProofAdminsOnly: true });

    for (const [reader, proof] of [
      [admin, 'visible'],
      [stranger, 'admins-only'],
    ] as const) {
      const reply = await reader.assistant.call('list_successes');
      expect(JSON.parse(reply.text)).toMatchObject({ total: 1, successes: [{ proof }] });
      expect(reply.text).not.toMatch(/proofs\/|\.jpg|http/u);
    }
  });
});

describe('the rights of an assistant', () => {
  it('are those of its member, who is refused by each admin tool', async () => {
    const { assistant } = await connectAs('Papa Poule', DECEMBER);
    expect(await callEach(assistant, ADMIN_WRITES)).toEqual(
      expectEach(Object.keys(ADMIN_WRITES), 'admin-required'),
    );
  });

  it('end at the next call when the member loses the admin right', async () => {
    const { browser, member, assistant } = await connectAdmin('Mamie Gâteau', DECEMBER);
    await browser.moveClock(DECEMBER);
    await proposeTask(browser, { title: TITLE });
    expect((await assistant.call('vote_on_task', { task: TITLE, points: 5 })).isError).toBe(false);
    await giveAdminRight(member.id, false);
    expect(await callEach(assistant, ADMIN_WRITES)).toEqual(
      expectEach(Object.keys(ADMIN_WRITES), 'admin-required'),
    );
  });

  it('write nothing after the end, even for the first admin, who still reads', async () => {
    const { browser, assistant } = await connectAs(FIRST_ADMIN_PSEUDO, DECEMBER);
    await browser.moveClock(DECEMBER);
    const task = await proposeTask(browser, { title: TITLE });
    await castVote(browser, task.id, { kind: 'points', points: 5 });
    assistant.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const writes = { ...MEMBER_WRITES, ...ADMIN_WRITES };
    expect(await callEach(assistant, writes)).toEqual(
      expectEach(Object.keys(writes), 'competition-over'),
    );
    for (const name of READS) expect((await assistant.call(name)).isError).toBe(false);
  });

  it('declare nothing before the start', async () => {
    const { browser, assistant } = await connectAdmin('Mamie Gâteau', AFTER_THE_CLOSE);
    await adoptTask(browser, 37, { title: TITLE });
    expect(await assistant.call('declare_success', { task: TITLE })).toEqual(
      refusal('competition-not-started'),
    );
  });
});

describe('the access of an assistant', () => {
  it('ends at the next call after the member disconnects it', async () => {
    const { browser, assistant } = await connectAs('Papa Poule', DECEMBER);
    const [grant] = await readGrants(browser);
    await browser.request('DELETE', `/api/assistant-grants/${grant?.id ?? ''}`);
    await expect(assistant.call('get_me')).rejects.toThrow('invalid_token');
  });

  it('ends at the next call after an admin gives the member a new password', async () => {
    const admin = await signUpAdmin('Mamie Gâteau');
    const { member, assistant } = await connectAs('Papa Poule', DECEMBER);
    await admin.browser.request('POST', `/api/members/${member.id}/password`);
    await expect(assistant.call('get_me')).rejects.toThrow('invalid_token');
  });
});

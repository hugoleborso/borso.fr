import { beforeAll, describe, expect, it } from 'vitest';
import {
  Browser,
  FIRST_ADMIN_PSEUDO,
  readMe,
  readRefusal,
  signUpAs,
  type MemberSnapshot,
} from './account-utils';
import {
  askDeclaration,
  askProposal,
  askRefusal,
  castVote,
  declareSuccess,
  proposeTask,
  readStandings,
  readSuccesses,
  readTasks,
  type SuccessSnapshot,
  type TaskSnapshot,
} from './competition-utils';
import { truncateAllTables } from './database-utils';
import { refusal, ToolCaller } from './mcp-utils';
import { createAppWithLocalPhotos, uploadPhoto } from './photo-utils';

const PROPOSED_AT = '2026-12-28T10:00:00+01:00';
const VOTE_CLOSED_AT = '2027-01-01T00:00:00+01:00';
const LAST_EVENING = '2026-12-31T20:00:00+01:00';
const FIRST_MORNING = '2027-01-01T09:00:00+01:00';
const FIRST_AFTERNOON = '2027-01-01T15:00:00+01:00';
const SECOND_MORNING = '2027-01-02T09:00:00+01:00';
const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const REASON = 'La date du rendez-vous est illisible';

const app = createAppWithLocalPhotos();

interface Account {
  readonly browser: Browser;
  readonly member: MemberSnapshot;
}

interface Group {
  readonly admin: Account;
  readonly secondAdmin: Account;
  readonly friend: Account;
}

async function gatherGroup(): Promise<Group> {
  return {
    admin: await signUpAs(FIRST_ADMIN_PSEUDO, new Browser(app)),
    secondAdmin: await signUpAs('Moustache', new Browser(app)),
    friend: await signUpAs('Bricole', new Browser(app)),
  };
}

function getTitled(tasks: readonly TaskSnapshot[], title: string): TaskSnapshot {
  const task = tasks.find((candidate) => candidate.title === title);
  if (task === undefined) throw new Error(`no task is titled ${title}`);
  return task;
}

async function readRanking(browser: Browser) {
  const { ranking } = await readStandings(browser);
  return ranking.map(({ rank, pseudo, points }) => [rank, pseudo, points]);
}

// @FollowsBlueprint test-scenario-e2e
describe('a whole month, from the first proposal to the honours board', () => {
  let group: Group;
  let assistant: ToolCaller;
  let refused: SuccessSnapshot;

  async function moveEveryClock(now: string): Promise<void> {
    for (const { browser } of Object.values(group)) await browser.moveClock(now);
    assistant.moveClock(now);
  }

  async function getTaskTitled(title: string): Promise<TaskSnapshot> {
    return getTitled(await readTasks(group.friend.browser), title);
  }

  beforeAll(async () => {
    await truncateAllTables();
    group = await gatherGroup();
    assistant = await ToolCaller.connect(group.friend.browser, PROPOSED_AT);
    await moveEveryClock(PROPOSED_AT);
  });

  it('starts with a second admin named, a goal picked, and tasks proposed by hand and by an assistant', async () => {
    const { admin, secondAdmin, friend } = group;
    const path = `/api/members/${secondAdmin.member.id}/admin`;
    expect((await admin.browser.request('PUT', path, { isAdmin: true })).status).toBe(200);
    await friend.browser.request('PUT', '/api/me/goal', { goalPoints: 60 });

    await proposeTask(friend.browser, { title: 'Prendre rendez-vous chez le dentiste' });
    await proposeTask(secondAdmin.browser, { title: 'Repasser ses chaussettes' });
    await assistant.read('propose_task', { title: 'Aller courir', limit: 'daily' });
    expect(await getTaskTitled('Aller courir')).toMatchObject({
      proposedBy: { pseudo: 'Bricole' },
      status: { kind: 'voting', closesAt: null },
    });
  });

  it('keeps the votes hidden until January, then names each one beside the mean', async () => {
    const { admin, secondAdmin, friend } = group;
    const dentist = await getTaskTitled('Prendre rendez-vous chez le dentiste');
    const run = await getTaskTitled('Aller courir');
    const socks = await getTaskTitled('Repasser ses chaussettes');
    await castVote(admin.browser, dentist.id, { kind: 'points', points: 45 });
    await castVote(secondAdmin.browser, dentist.id, { kind: 'points', points: 34 });
    await castVote(admin.browser, run.id, { kind: 'points', points: 20 });
    await castVote(admin.browser, socks.id, { kind: 'refusal' });
    await castVote(secondAdmin.browser, socks.id, { kind: 'refusal' });
    expect(await getTaskTitled('Repasser ses chaussettes')).toMatchObject({
      status: { kind: 'discarded', reason: 'refused' },
    });
    expect(await getTaskTitled('Aller courir')).toMatchObject({ ownVote: null });
    const openVote = await getTaskTitled(dentist.title);
    expect(openVote).toMatchObject({ status: { kind: 'voting' }, ownVote: null });
    expect(openVote).not.toHaveProperty('votes');

    await friend.browser.moveClock(LAST_EVENING);
    expect(await getTaskTitled(dentist.title)).not.toHaveProperty('votes');
    await friend.browser.moveClock(VOTE_CLOSED_AT);
    expect(await getTaskTitled(dentist.title)).toMatchObject({
      status: { kind: 'adopted', points: 40 },
      votes: [
        { adminPseudo: FIRST_ADMIN_PSEUDO, vote: { kind: 'points', points: 45 } },
        { adminPseudo: 'Moustache', vote: { kind: 'points', points: 34 } },
      ],
    });
  });

  it('takes no success before 1 January, then counts one at once', async () => {
    const { friend } = group;
    const dentist = await getTaskTitled('Prendre rendez-vous chez le dentiste');
    await friend.browser.moveClock(LAST_EVENING);
    const tooEarly = await askDeclaration(friend.browser, dentist.id);
    expect(await readRefusal(tooEarly)).toBe('competition-not-started');

    await moveEveryClock(FIRST_MORNING);
    const proofKey = await uploadPhoto(app, friend.browser, 'proof');
    refused = await declareSuccess(friend.browser, dentist.id, {
      proofKey,
      isProofAdminsOnly: true,
    });
    await assistant.read('declare_success', { task: 'Aller courir' });
    expect(await readRanking(friend.browser)).toEqual([[1, 'Bricole', 60]]);
    expect(await assistant.call('declare_success', { task: 'Aller courir' })).toEqual(
      refusal('limit-reached'),
    );
  });

  it('takes the points back when an admin refuses, tells the author why, and lets them declare again', async () => {
    const { admin, secondAdmin, friend } = group;
    await moveEveryClock(FIRST_AFTERNOON);
    const run = await getTaskTitled('Aller courir');
    await declareSuccess(admin.browser, run.id);
    expect((await askRefusal(secondAdmin.browser, refused.id, REASON)).status).toBe(200);
    expect(await readRanking(friend.browser)).toEqual([
      [1, 'Bricole', 20],
      [1, FIRST_ADMIN_PSEUDO, 20],
    ]);
    const own = (await readSuccesses(friend.browser)).find(({ isRefused }) => isRefused);
    expect(own?.refusalReason).toBe(REASON);

    await moveEveryClock(SECOND_MORNING);
    await declareSuccess(friend.browser, refused.task.id);
    const { days, ranking } = await readStandings(friend.browser);
    expect(days.map(({ dayKey, points }) => [dayKey, points])).toEqual([
      ['2027-01-01', 40],
      ['2027-01-02', 40],
    ]);
    expect(ranking[0]).toMatchObject({ pseudo: 'Bricole', points: 60, goalPoints: 60 });
  });

  it('freezes the honours board at the Paris midnight of 1 February, assistant included', async () => {
    const { admin, friend } = group;
    await moveEveryClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    expect((await readMe(friend.browser)).competition.phase).toBe('over');
    const run = await getTaskTitled('Aller courir');
    const late = [
      await askDeclaration(friend.browser, run.id),
      await askProposal(friend.browser, { title: 'Faire sa vidange', limit: 'once' }),
      await askRefusal(admin.browser, refused.id, REASON),
    ];
    for (const answer of late) expect(await readRefusal(answer)).toBe('competition-over');
    expect(await assistant.call('declare_success', { task: 'Aller courir' })).toEqual(
      refusal('competition-over'),
    );
    expect(await readRanking(friend.browser)).toEqual([
      [1, 'Bricole', 60],
      [2, FIRST_ADMIN_PSEUDO, 20],
    ]);
    expect((await readStandings(friend.browser)).days).toHaveLength(31);
    expect(await assistant.read('get_standings')).toMatchObject({
      ranking: [
        { rank: 1, pseudo: 'Bricole', points: 60 },
        { rank: 2, pseudo: FIRST_ADMIN_PSEUDO, points: 20 },
      ],
    });
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Browser, readRefusal, signUpAs } from '../../../test/account-utils';
import { askProposal, proposeTask, readTask, readTasks } from '../../../test/competition-utils';
import { truncateAllTables } from '../../../test/database-utils';

const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';
const DAY_MILLISECONDS = 86_400_000;

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('proposing a task', () => {
  it('puts the task of any member to the vote for 24 hours', async () => {
    const { browser, member } = await signUpAs('Papa Poule');
    await browser.moveClock('2026-12-28T10:00:00+01:00');
    const response = await askProposal(browser, {
      title: ' Prendre rendez-vous chez le dentiste ',
      detail: 'Un contrôle suffit',
      limit: 'once',
    });
    expect(response.status).toBe(201);
    const task = await readTask(response);
    expect(task).toMatchObject({
      title: 'Prendre rendez-vous chez le dentiste',
      detail: 'Un contrôle suffit',
      limit: 'once',
      proposedBy: { memberId: member.id, pseudo: 'Papa Poule' },
      status: { kind: 'voting' },
      ownVote: null,
    });
    const closesAt = task.status.kind === 'voting' ? task.status.closesAt : '';
    expect(Date.parse(closesAt) - Date.parse(task.submittedAt)).toBe(DAY_MILLISECONDS);
    expect(await readTasks(browser)).toEqual([task]);
  });

  it('keeps no detail when it is left out or empty', async () => {
    const { browser } = await signUpAs('Papa Poule');
    expect((await proposeTask(browser)).detail).toBeNull();
    expect((await proposeTask(browser, { detail: '  ' })).detail).toBeNull();
  });

  it('lists the newest task first, to every member', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const other = await signUpAs('Mamie Gâteau');
    await browser.moveClock('2026-12-28T10:00:00+01:00');
    await proposeTask(browser, { title: 'Trier le garage' });
    await browser.moveClock('2026-12-28T11:00:00+01:00');
    await proposeTask(browser, { title: 'Faire la vidange' });
    const titles = (await readTasks(other.browser)).map((task) => task.title);
    expect(titles).toEqual(['Faire la vidange', 'Trier le garage']);
  });

  it('records the proposal and its limit, and neither its title nor its author', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await proposeTask(browser, { limit: 'weekly' });
    const lines = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();
    expect(lines).toContain('{"event":"task_proposed","limit":"weekly"}\n');
  });

  it('refuses a visitor, an empty title, and everyone after the end', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const proposal = { title: 'Trier le garage', limit: 'once' };
    expect((await askProposal(new Browser(), proposal)).status).toBe(401);
    expect((await new Browser().request('GET', '/api/tasks')).status).toBe(401);
    expect((await askProposal(browser, { ...proposal, title: ' ' })).status).toBe(400);
    await browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const late = await askProposal(browser, proposal);
    expect(late.status).toBe(409);
    expect(await readRefusal(late)).toBe('competition-over');
    expect(await readTasks(browser)).toEqual([]);
  });
});

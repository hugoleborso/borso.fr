import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  Browser,
  FIRST_ADMIN_PSEUDO,
  PASSWORD,
  readMe,
  readRefusal,
  signUpAs,
} from '../../../test/account-utils';
import { signUpAdmin } from '../../../test/competition-utils';
import { abortCommitsWritingTable, truncateAllTables } from '../../../test/database-utils';

const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';

const teamMemberSchema = z.strictObject({
  id: z.string(),
  pseudo: z.string(),
  goalPoints: z.number().nullable(),
  isAdmin: z.boolean(),
  isFirstAdmin: z.boolean(),
  photoVersion: z.string().nullable(),
});
const teamSchema = z.strictObject({ members: z.array(teamMemberSchema) });
const teamMemberAnswerSchema = z.strictObject({ member: teamMemberSchema });
const passwordAnswerSchema = z.strictObject({ password: z.string() });

async function readTeam(browser: Browser) {
  const response = await browser.request('GET', '/api/members');
  const body: unknown = await response.json();
  return teamSchema.parse(body).members;
}

async function askAdminRight(browser: Browser, memberId: string, isAdmin: boolean) {
  return await browser.request('PUT', `/api/members/${memberId}/admin`, { isAdmin });
}

async function readTeamMember(response: Response) {
  const body: unknown = await response.json();
  return teamMemberAnswerSchema.parse(body).member;
}

async function askPassword(browser: Browser, memberId: string) {
  return await browser.request('POST', `/api/members/${memberId}/password`);
}

async function readPassword(response: Response) {
  const body: unknown = await response.json();
  return passwordAnswerSchema.parse(body).password;
}

async function askSignIn(browser: Browser, pseudo: string, password: string) {
  return await browser.request('POST', '/api/accounts/sign-in', { pseudo, password });
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('the team', () => {
  it('lists every member to an admin, and tells who is the first admin', async () => {
    const { browser } = await signUpAs(FIRST_ADMIN_PSEUDO);
    await signUpAs('Papa Poule');
    await signUpAdmin('Mamie Gâteau');
    expect(await readTeam(browser)).toMatchObject([
      { pseudo: FIRST_ADMIN_PSEUDO, isAdmin: true, isFirstAdmin: true },
      { pseudo: 'Mamie Gâteau', isAdmin: true, isFirstAdmin: false },
      { pseudo: 'Papa Poule', isAdmin: false, isFirstAdmin: false },
    ]);
  });
});

describe('naming and removing an admin', () => {
  it('gives the right at once, and takes it away at the next request', async () => {
    const first = await signUpAs(FIRST_ADMIN_PSEUDO);
    const { browser, member } = await signUpAs('Papa Poule');
    expect((await browser.request('GET', '/api/members')).status).toBe(403);

    const named = await askAdminRight(first.browser, member.id, true);
    expect(named.status).toBe(200);
    expect(await readTeamMember(named)).toMatchObject({ id: member.id, isAdmin: true });
    expect((await browser.request('GET', '/api/members')).status).toBe(200);

    const removed = await askAdminRight(first.browser, member.id, false);
    expect(await readTeamMember(removed)).toMatchObject({ id: member.id, isAdmin: false });
    expect((await browser.request('GET', '/api/members')).status).toBe(403);
  });

  it('lets no admin remove themselves or the first admin', async () => {
    const first = await signUpAs(FIRST_ADMIN_PSEUDO);
    const { browser, member } = await signUpAdmin('Mamie Gâteau');
    const own = await askAdminRight(browser, member.id, false);
    expect(own.status).toBe(409);
    expect(await readRefusal(own)).toBe('own-admin-rights');
    const protectedOne = await askAdminRight(browser, first.member.id, false);
    expect(protectedOne.status).toBe(409);
    expect(await readRefusal(protectedOne)).toBe('first-admin-protected');
    expect((await readTeam(browser)).filter((teammate) => teammate.isAdmin)).toHaveLength(2);
  });

  it('answers 404 for a member who does not exist', async () => {
    const { browser } = await signUpAs(FIRST_ADMIN_PSEUDO);
    const response = await askAdminRight(browser, 'nobody', true);
    expect(response.status).toBe(404);
    expect(await readRefusal(response)).toBe('member-not-found');
  });
});

describe('giving a new password', () => {
  it('replaces the old password and ends every session of the member, and no other', async () => {
    const admin = await signUpAdmin('Mamie Gâteau');
    const { browser, member } = await signUpAs('Papa Poule');
    const bystander = await signUpAs('Tonton Bricole');

    const response = await askPassword(admin.browser, member.id);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const password = await readPassword(response);
    expect(password).toMatch(/^[a-hjkmnp-z2-9]{12}$/u);

    expect((await browser.request('GET', '/api/tasks')).status).toBe(401);
    expect((await askSignIn(new Browser(), 'Papa Poule', PASSWORD)).status).toBe(401);
    expect((await askSignIn(new Browser(), 'Papa Poule', password)).status).toBe(200);
    expect((await readMe(bystander.browser)).member).not.toBeNull();
    expect((await askSignIn(new Browser(), 'Tonton Bricole', PASSWORD)).status).toBe(200);
  });

  it('gives a different password each time, and writes none in a log line', async () => {
    const admin = await signUpAdmin('Mamie Gâteau');
    const { member } = await signUpAs('Papa Poule');
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const first = await readPassword(await askPassword(admin.browser, member.id));
    const second = await readPassword(await askPassword(admin.browser, member.id));
    const lines = write.mock.calls.map(([line]) => String(line)).join('');
    write.mockRestore();
    expect(first).not.toBe(second);
    expect(lines).toContain('/api/members/:id/password');
    expect(lines).not.toContain(first);
    expect(lines).not.toContain(second);
  });

  it('keeps the password of the first admin, and answers 404 for nobody', async () => {
    const first = await signUpAs(FIRST_ADMIN_PSEUDO);
    const { browser } = await signUpAdmin('Mamie Gâteau');
    const response = await askPassword(browser, first.member.id);
    expect(response.status).toBe(409);
    expect(await readRefusal(response)).toBe('first-admin-protected');
    expect((await readMe(first.browser)).member).not.toBeNull();
    expect((await askPassword(browser, 'nobody')).status).toBe(404);
  });

  it('replaces the password and the sessions together when the first commit loses a conflict', async () => {
    const admin = await signUpAdmin('Mamie Gâteau');
    const { browser, member } = await signUpAs('Papa Poule');
    const removeSimulatedConflict = await abortCommitsWritingTable('auth_account', 1);
    try {
      const password = await readPassword(await askPassword(admin.browser, member.id));
      expect((await readMe(browser)).member).toBeNull();
      expect((await askSignIn(new Browser(), 'Papa Poule', password)).status).toBe(200);
    } finally {
      await removeSimulatedConflict();
    }
  });

  it('is refused after the end, like naming an admin', async () => {
    const admin = await signUpAdmin('Mamie Gâteau');
    const { member } = await signUpAs('Papa Poule');
    await admin.browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const answers = [
      await askPassword(admin.browser, member.id),
      await askAdminRight(admin.browser, member.id, true),
    ];
    expect(answers.map((answer) => answer.status)).toEqual([409, 409]);
    expect(await Promise.all(answers.map(readRefusal))).toEqual([
      'competition-over',
      'competition-over',
    ]);
  });
});

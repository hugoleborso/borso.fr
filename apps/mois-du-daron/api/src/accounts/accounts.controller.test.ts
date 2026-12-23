import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  askSignUp,
  Browser,
  FIRST_ADMIN_PSEUDO,
  PASSWORD,
  readMe,
  readMember,
  readRefusal,
  signUpAs,
} from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';

const SIGN_UPS_AT_ONCE = 4;

async function askSignIn(browser: Browser, pseudo: string, password: string = PASSWORD) {
  return await browser.request('POST', '/api/accounts/sign-in', { pseudo, password });
}

// @FollowsBlueprint test-back-e2e
describe('signing up', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens an account with its goal and signs its owner in', async () => {
    const browser = new Browser();
    const response = await askSignUp(browser, '  Papa   Poule ', 450);
    expect(response.status).toBe(201);
    const member = await readMember(response);
    expect(member).toMatchObject({ pseudo: 'Papa Poule', goalPoints: 450, isAdmin: false });
    expect((await readMe(browser)).member).toEqual(member);
  });

  it('keeps the session in a cookie no script reads and no other site sends', async () => {
    const response = await askSignUp(new Browser(), 'Papa Poule');
    const [cookie = ''] = response.headers.getSetCookie();
    expect(cookie).toMatch(/^mois_du_daron_session=/u);
    expect(cookie).toMatch(/HttpOnly/iu);
    expect(cookie).toMatch(/SameSite=Strict/iu);
  });

  it('refuses a pseudo already taken, whatever its case and its accents are typed with', async () => {
    await signUpAs('\u00c9lise Test');
    const response = await askSignUp(new Browser(), 'e\u0301LISE test');
    expect(response.status).toBe(409);
    expect(await readRefusal(response)).toBe('pseudo-taken');
  });

  it('gives a pseudo asked four times at once to one account', async () => {
    const responses = await Promise.all(
      Array.from(
        { length: SIGN_UPS_AT_ONCE },
        async () => await askSignUp(new Browser(), 'Papa Poule'),
      ),
    );
    const statuses = responses.map((response) => response.status);
    expect(statuses.toSorted((left, right) => left - right)).toEqual([201, 409, 409, 409]);
  });

  it('refuses a body that asks for the admin right', async () => {
    const response = await new Browser().request('POST', '/api/accounts/sign-up', {
      pseudo: 'Papa Poule',
      password: PASSWORD,
      goalPoints: 300,
      isAdmin: true,
    });
    expect(response.status).toBe(400);
    expect(await readRefusal(response)).toBe('value-out-of-range');
  });

  it('makes an admin of the pseudo the deployment names, and of nobody else', async () => {
    const { member: firstAdmin } = await signUpAs(FIRST_ADMIN_PSEUDO.toLowerCase());
    const { member } = await signUpAs('Papa Poule');
    expect(firstAdmin.isAdmin).toBe(true);
    expect(member.isAdmin).toBe(false);
  });

  it('records the event once, with no pseudo and no goal in any line it writes', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    await askSignUp(new Browser(), 'Sentinelle', 7_337);
    await askSignUp(new Browser(), 'Sentinelle', 7_337);
    const lines = write.mock.calls.map(([line]) => String(line));
    expect(lines.filter((line) => line === '{"event":"member_signed_up"}\n')).toHaveLength(1);
    expect(lines.join('')).not.toMatch(/sentinelle|7337/iu);
  });

  it('refuses the 21st sign-up of one address within an hour', async () => {
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt += 1) {
      const response = await new Browser().request('POST', '/api/accounts/sign-up', {});
      statuses.push(response.status);
    }
    expect(statuses.slice(0, 20)).toEqual(Array.from({ length: 20 }, () => 400));
    expect(statuses.at(-1)).toBe(429);
  });
});

describe('signing in', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('finds the account whatever the case of the pseudo, and shows it as first typed', async () => {
    const { member } = await signUpAs('Papa Poule');
    const phone = new Browser();
    const response = await askSignIn(phone, 'PAPA poule');
    expect(response.status).toBe(200);
    expect(await readMember(response)).toEqual(member);
    expect((await readMe(phone)).member).toEqual(member);
  });

  it('gives one answer to a wrong password, an unknown pseudo and an impossible one', async () => {
    await signUpAs('Papa Poule');
    const answers = [
      await askSignIn(new Browser(), 'Papa Poule', 'marteau piqueur'),
      await askSignIn(new Browser(), 'Papa Poule', 'x'.repeat(200)),
      await askSignIn(new Browser(), 'Inconnu'),
      await askSignIn(new Browser(), '@'),
    ];
    expect(answers.map((answer) => answer.status)).toEqual([401, 401, 401, 401]);
    expect(await Promise.all(answers.map(readRefusal))).toEqual(
      Array.from({ length: 4 }, () => 'sign-in-refused'),
    );
  });

  it('refuses the 11th attempt of one address, even with the right password and a moved clock', async () => {
    await signUpAs('Papa Poule');
    const browser = new Browser();
    for (let attempt = 0; attempt < 10; attempt += 1) await askSignIn(browser, 'Papa Poule', 'no');
    await browser.moveClock('2027-01-15T12:00:00Z');
    const response = await askSignIn(browser, 'Papa Poule');
    expect(response.status).toBe(429);
    expect(await readRefusal(response)).toBe('too-many-attempts');
  });
});

describe('signing out', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('ends the session on the server too, so a kept cookie opens nothing', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const thief = new Browser();
    const [name = '', value = ''] = browser.cookieHeader().split(/=(.*)/su);
    thief.setCookie(name, value);
    expect((await readMe(thief)).member).not.toBeNull();

    const response = await browser.request('POST', '/api/accounts/sign-out');

    expect(await response.json()).toEqual({ member: null });
    expect((await readMe(browser)).member).toBeNull();
    expect((await readMe(thief)).member).toBeNull();
  });
});

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addGroupMember,
  Browser,
  countUsers,
  createPasskey,
  hostAs,
  joinAs,
  listGroupMembers,
  listSeatPlayers,
  readEmailDelivery,
  readLinkToken,
  readMe,
  readPlaceholderEmail,
  readPlayer,
  readRefusal,
  readSignedUp,
  registerPasskey,
  signInWithPasskey,
} from '../../../test/account-utils';
import { runWithWritesToTableHeld, truncateAllTables } from '../../../test/database-utils';
import { SIGN_IN_BUDGET } from './account-attempt.core';
import {
  forgetRecordedAccountEmails,
  listRecordedAccountEmails,
  refuseNextAccountEmails,
} from '@borso/shared/account-handling/recorded-account-email';

const PASSWORD = 'correct horse battery';
const NEW_PASSWORD = 'staple battery horse';
const SIGN_INS_AT_ONCE = 3;

function lastEmailText(): string {
  return listRecordedAccountEmails().at(-1)?.text ?? '';
}

async function signUp(browser: Browser, email: string, nickname = 'Ada') {
  return await browser.request('POST', '/api/accounts/sign-up', {
    email,
    password: PASSWORD,
    nickname,
  });
}

async function captureWideEvents(work: () => Promise<void>): Promise<string> {
  const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  try {
    await work();
    return write.mock.calls.map(([line]) => String(line)).join('');
  } finally {
    write.mockRestore();
  }
}

// @FollowsBlueprint test-back-e2e
describe('a guest plays at once', () => {
  beforeEach(async () => {
    await truncateAllTables();
    forgetRecordedAccountEmails();
  });

  it('opens an anonymous session with a unique placeholder address and the session cookie', async () => {
    const browser = new Browser();
    const guest = await readPlayer(
      await browser.request('POST', '/api/accounts/guest', { nickname: 'Théo' }),
    );
    expect(browser.hasSession()).toBe(true);
    expect(guest).toMatchObject({
      nickname: 'Théo',
      isGuest: true,
      email: null,
      signInMethods: [],
    });
    expect(await readPlaceholderEmail(guest.id)).toMatch(/^temp-.+@guest\.archipel\.invalid$/u);
    expect(await readMe(browser)).toEqual(guest);
  });

  it('keeps the same guest when the browser asks again', async () => {
    const browser = new Browser();
    const first = await readPlayer(await browser.request('POST', '/api/accounts/guest', {}));
    const second = await readPlayer(await browser.request('POST', '/api/accounts/guest', {}));
    expect(second.id).toBe(first.id);
    expect(first.nickname).toBe('');
  });

  it('records the guest behind the seat it takes, and answers no player to a stranger', async () => {
    const host = new Browser();
    const seated = await hostAs(host, 'Ada');
    const guest = new Browser();
    await joinAs(guest, seated.code, 'Théo');
    const [hostPlayer, guestPlayer] = await Promise.all([readMe(host), readMe(guest)]);
    expect(await listSeatPlayers(seated.code)).toEqual([hostPlayer?.id, guestPlayer?.id]);
    expect(hostPlayer?.nickname).toBe('Ada');
    expect(await readMe(new Browser())).toBeNull();
  });

  it('still plays a seat with its token alone, with no session cookie', async () => {
    const host = new Browser();
    const seated = await hostAs(host, 'Ada');
    const response = await new Browser().request('GET', `/api/games/${seated.code}`);
    expect(response.status).toBe(200);
    expect(seated.seatToken).not.toBeNull();
  });
});

describe('a guest keeps the same identity with a passkey', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('registers a passkey on the guest, then signs in to the same player on another phone', async () => {
    const phone = new Browser();
    const seated = await hostAs(phone, 'Ada');
    const guest = await readMe(phone);
    const authenticator = createPasskey();
    const kept = await readPlayer(await registerPasskey(phone, authenticator));
    expect(kept).toMatchObject({ id: guest?.id, isGuest: false, signInMethods: ['passkey'] });

    const otherPhone = new Browser();
    const signedIn = await readPlayer(await signInWithPasskey(otherPhone, authenticator));
    expect(signedIn.id).toBe(guest?.id);
    expect(await listSeatPlayers(seated.code)).toEqual([guest?.id]);
  });

  it('moves the seats and groups of a second guest onto the passkey owner, and drops that guest', async () => {
    const phone = new Browser();
    await phone.request('POST', '/api/accounts/guest', { nickname: 'Ada' });
    const authenticator = createPasskey();
    const owner = await readPlayer(await registerPasskey(phone, authenticator));

    const laptop = new Browser();
    const seated = await hostAs(laptop, 'Ada');
    const secondGuest = await readMe(laptop);
    await addGroupMember('group-1', secondGuest?.id ?? '');
    await addGroupMember('group-2', secondGuest?.id ?? '');
    await addGroupMember('group-2', owner.id);

    const signedIn = await readPlayer(await signInWithPasskey(laptop, authenticator));
    expect(signedIn.id).toBe(owner.id);
    expect(await listSeatPlayers(seated.code)).toEqual([owner.id]);
    expect(await listGroupMembers('group-1')).toEqual([owner.id]);
    expect(await listGroupMembers('group-2')).toEqual([owner.id]);
    expect(await countUsers(secondGuest?.id ?? '')).toBe(0);
  });

  it('keeps one seat per player when a guest signs in to a player already at the table', async () => {
    const phone = new Browser();
    const seated = await hostAs(phone, 'Ada');
    const authenticator = createPasskey();
    const owner = await readPlayer(await registerPasskey(phone, authenticator));
    const laptop = new Browser();
    const second = await joinAs(laptop, seated.code, 'Ada');
    const other = await hostAs(laptop, 'Ada');

    await signInWithPasskey(laptop, authenticator);

    expect(await listSeatPlayers(seated.code)).toEqual([owner.id, null]);
    expect(await listSeatPlayers(other.code)).toEqual([owner.id]);
    expect(second.seatToken).not.toBeNull();
  });

  it('starts a guest for a visitor who creates a passkey before any game', async () => {
    const browser = new Browser();
    const kept = await readPlayer(await registerPasskey(browser, createPasskey()));
    expect(kept).toMatchObject({ isGuest: false, signInMethods: ['passkey'] });
  });

  it('refuses a passkey answer that is not an assertion', async () => {
    const response = await new Browser().request('POST', '/api/accounts/sign-in/passkey', {
      response: { id: 'forged' },
    });
    expect(response.status).toBe(400);
    expect(await readRefusal(response)).toBe('passkey-refused');
  });

  it('refuses to store a passkey without a session', async () => {
    const response = await new Browser().request('POST', '/api/accounts/passkeys', {
      response: {},
    });
    expect(response.status).toBe(401);
    expect(await readRefusal(response)).toBe('session-required');
  });
});

describe('a guest keeps the same identity with an e-mail and a password', () => {
  beforeEach(async () => {
    await truncateAllTables();
    forgetRecordedAccountEmails();
  });

  it('moves the guest seats to the new account, sends the verification and verifies it', async () => {
    const browser = new Browser();
    const seated = await hostAs(browser, 'Ada');
    const guest = await readMe(browser);
    const signedUp = await readSignedUp(await signUp(browser, 'Ada@Example.org'));
    expect(signedUp.emailDelivery).toBe('sent');
    expect(signedUp.player).toMatchObject({
      isGuest: false,
      email: 'ada@example.org',
      isEmailVerified: false,
      signInMethods: ['password'],
    });
    expect(await listSeatPlayers(seated.code)).toEqual([signedUp.player.id]);
    expect(await countUsers(guest?.id ?? '')).toBe(0);
    expect(listRecordedAccountEmails().at(-1)?.to).toBe('ada@example.org');

    const verified = await browser.request('POST', '/api/accounts/email-verification', {
      token: readLinkToken(lastEmailText(), 'verify'),
    });
    expect(verified.status).toBe(200);
    expect((await readMe(browser))?.isEmailVerified).toBe(true);
  });

  it('keeps the player a guest with their seats when the sign-up e-mail cannot be sent, and says so', async () => {
    const phone = new Browser();
    const seated = await hostAs(phone, 'Ada');
    refuseNextAccountEmails();
    const signedUp = await readSignedUp(await signUp(phone, 'ada@example.org'));
    expect(signedUp.emailDelivery).toBe('refused');
    expect(signedUp.player).toMatchObject({ isGuest: true, email: null, signInMethods: [] });
    expect(await readMe(phone)).toMatchObject({ id: signedUp.player.id, isGuest: true });
    expect((await listSeatPlayers(seated.code))[0]).toBe(signedUp.player.id);
    forgetRecordedAccountEmails();
    const retried = await readSignedUp(await signUp(phone, 'ada@example.org'));
    expect(retried.player).toMatchObject({ isGuest: false, email: 'ada@example.org' });
  });

  it('refuses a second account on the same address', async () => {
    await signUp(new Browser(), 'ada@example.org');
    const response = await signUp(new Browser(), 'ada@example.org');
    expect(response.status).toBe(409);
    expect(await readRefusal(response)).toBe('email-taken');
  });

  it('signs in with the password, and refuses a wrong one', async () => {
    const created = await readSignedUp(await signUp(new Browser(), 'ada@example.org'));
    const wrong = await new Browser().request('POST', '/api/accounts/sign-in/password', {
      email: 'ada@example.org',
      password: 'not the password',
    });
    expect(wrong.status).toBe(401);
    expect(await readRefusal(wrong)).toBe('sign-in-refused');
    const right = await readPlayer(
      await new Browser().request('POST', '/api/accounts/sign-in/password', {
        email: 'ada@example.org',
        password: PASSWORD,
      }),
    );
    expect(right.id).toBe(created.player.id);
  });

  it('refuses sign-in from an address past its attempt budget, even with the right password, and still lets it sign up', async () => {
    await signUp(new Browser(), 'ada@example.org');
    const attempt = async (password: string) =>
      await new Browser().request('POST', '/api/accounts/sign-in/password', {
        email: 'ada@example.org',
        password,
      });
    for (let tried = 0; tried < SIGN_IN_BUDGET.maxAttempts; tried += 1) {
      expect((await attempt('not the password')).status).toBe(401);
    }
    const blocked = await attempt(PASSWORD);
    expect(blocked.status).toBe(429);
    expect(await readRefusal(blocked)).toBe('too-many-attempts');
    expect((await signUp(new Browser(), 'grace@example.org')).status).toBe(201);
  });

  it('admits only the last attempt of the budget when several sign-ins arrive at once', async () => {
    await signUp(new Browser(), 'ada@example.org');
    const attempt = async () =>
      await new Browser().request('POST', '/api/accounts/sign-in/password', {
        email: 'ada@example.org',
        password: 'not the password',
      });
    for (let tried = 1; tried < SIGN_IN_BUDGET.maxAttempts; tried += 1) {
      expect((await attempt()).status).toBe(401);
    }
    const responses = await runWithWritesToTableHeld(
      'account_attempt',
      SIGN_INS_AT_ONCE,
      async () => await Promise.all(Array.from({ length: SIGN_INS_AT_ONCE }, attempt)),
    );
    expect(
      responses.map((response) => response.status).toSorted((left, right) => left - right),
    ).toStrictEqual([401, 429, 429]);
  });

  it('resets a forgotten password through the link it sends', async () => {
    await signUp(new Browser(), 'ada@example.org');
    forgetRecordedAccountEmails();
    const asked = await new Browser().request('POST', '/api/accounts/password-reset/request', {
      email: 'ada@example.org',
    });
    expect(await readEmailDelivery(asked)).toBe('sent');
    const reset = await new Browser().request('POST', '/api/accounts/password-reset', {
      token: readLinkToken(lastEmailText(), 'reset'),
      password: NEW_PASSWORD,
    });
    expect(reset.status).toBe(200);
    const signedIn = await new Browser().request('POST', '/api/accounts/sign-in/password', {
      email: 'ada@example.org',
      password: NEW_PASSWORD,
    });
    expect(signedIn.status).toBe(200);
  });

  it('says so when the reset e-mail cannot be sent, and records the refusal', async () => {
    await signUp(new Browser(), 'ada@example.org');
    refuseNextAccountEmails();
    const events = await captureWideEvents(async () => {
      const asked = await new Browser().request('POST', '/api/accounts/password-reset/request', {
        email: 'ada@example.org',
      });
      expect(await readEmailDelivery(asked)).toBe('refused');
    });
    expect(events).toContain('"account.email_kind":"password-reset"');
    expect(events).toContain('"account.email_refused":"MessageRejected"');
  });

  it('records the kind and the message id of the e-mail a sign-up sends', async () => {
    const events = await captureWideEvents(async () => {
      await signUp(new Browser(), 'ada@example.org');
    });
    expect(events).toContain('"account.email_kind":"verification"');
    expect(events).toContain('"account.email_message_id":"recorded-1"');
  });

  it('answers the same to a reset asked for an unknown address, and sends nothing', async () => {
    const asked = await new Browser().request('POST', '/api/accounts/password-reset/request', {
      email: 'nobody@example.org',
    });
    expect(await readEmailDelivery(asked)).toBe('none');
    expect(listRecordedAccountEmails()).toEqual([]);
  });

  it('refuses a reset or a verification link that is not one', async () => {
    const reset = await new Browser().request('POST', '/api/accounts/password-reset', {
      token: 'forged',
      password: NEW_PASSWORD,
    });
    expect(await readRefusal(reset)).toBe('link-expired');
    const verified = await new Browser().request('POST', '/api/accounts/email-verification', {
      token: 'forged',
    });
    expect(await readRefusal(verified)).toBe('link-expired');
  });

  it('sends the verification again to a player who has not verified, and to nobody else', async () => {
    const browser = new Browser();
    await signUp(browser, 'ada@example.org');
    expect(
      await readEmailDelivery(
        await browser.request('POST', '/api/accounts/email-verification/resend'),
      ),
    ).toBe('sent');
    const guest = new Browser();
    await guest.request('POST', '/api/accounts/guest', {});
    expect(
      await readEmailDelivery(
        await guest.request('POST', '/api/accounts/email-verification/resend'),
      ),
    ).toBe('none');
  });
});

describe('the profile and the session', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('changes the nickname and the colour, and seats the player in that colour', async () => {
    const browser = new Browser();
    await browser.request('POST', '/api/accounts/guest', {});
    const changed = await readPlayer(
      await browser.request('PATCH', '/api/me', { nickname: 'Théo', colour: 'green' }),
    );
    expect(changed).toMatchObject({ nickname: 'Théo', colour: 'green' });
    const host = new Browser();
    const seated = await hostAs(host, 'Ada');
    await joinAs(browser, seated.code, 'Théo');
    const game = await browser.request('GET', `/api/games/${seated.code}`);
    expect(JSON.stringify(await game.json())).toContain('"colour":"green"');
  });

  it('refuses a profile change without a session', async () => {
    const response = await new Browser().request('PATCH', '/api/me', { nickname: 'Théo' });
    expect(response.status).toBe(401);
  });

  it('signs out, after which the browser is nobody', async () => {
    const browser = new Browser();
    await signUp(browser, 'ada@example.org');
    const signedOut = await browser.request('POST', '/api/accounts/sign-out');
    expect(signedOut.status).toBe(200);
    expect(await readMe(browser)).toBeNull();
  });

  it('answers no Google client and refuses a Google sign-in when none is configured', async () => {
    const config = await new Browser().request('GET', '/api/accounts/config');
    expect(await config.json()).toEqual({ googleClientId: null });
    const response = await new Browser().request('POST', '/api/accounts/sign-in/google', {
      idToken: 'token',
    });
    expect(response.status).toBe(409);
    expect(await readRefusal(response)).toBe('google-unavailable');
  });
});

import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { pirateAvatarSchema, suggestAvatar } from '@domain/pirate-avatar.core';
import {
  copyAccountsIntoAccountHandling,
  countRows,
  holdGameRow,
  holdWritesToTable,
  readRows,
  runWritersWhileHeld,
  seedLegacyMember,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  createAGame,
  readError,
  reachRound,
  readGameEnvelope,
  request,
  seatId,
  TABLE_OF_FOUR,
  writeEntry,
} from '../../../test/game-utils';
import {
  createSoftwareAuthenticator,
  type KeyAlgorithm,
  type SoftwareAuthenticator,
} from '@borso/shared/account-handling/software-authenticator.test-utils';

const RELYING_PARTY_ID = 'localhost';
const SITE_ORIGIN = 'http://localhost:5178';
const SESSION_COOKIE_NAME = 'skull_king_session';
const SESSION_LIFETIME_MILLISECONDS = 30 * 86_400_000;
const CHALLENGE_LIFETIME_MILLISECONDS = 300_000;
const CHALLENGE_ISSUED_AT = Date.parse('2026-11-22T20:00:00.000Z');
const LEGACY_REGISTERED_AT = new Date('2026-11-23T20:00:00.000Z');

function isSignedWith(setCookie: string, secret: string): boolean {
  const encodedValue = setCookie.split(';')[0]?.split('=').slice(1).join('=') ?? '';
  const value = decodeURIComponent(encodedValue);
  const separator = value.lastIndexOf('.');
  const signature = createHmac('sha256', secret).update(value.slice(0, separator)).digest('base64');
  return separator > 0 && value.slice(separator + 1) === signature;
}

async function loadColdAccountHandling() {
  vi.resetModules();
  return await import('./account-handling.adapter');
}

const accountSchema = z
  .object({ id: z.string(), name: z.string(), icon: z.string(), color: z.string() })
  .strict();
const accountEnvelopeSchema = z.object({ account: accountSchema.nullable() }).strict();
const optionsEnvelopeSchema = z.object({
  options: z.object({
    challenge: z.string(),
    authenticatorSelection: z.object({ residentKey: z.string() }).optional(),
  }),
});
const myGamesSchema = z
  .object({
    games: z.array(
      z
        .object({
          joinCode: z.string(),
          phase: z.string(),
          currentRound: z.number(),
          openedAt: z.iso.datetime(),
          players: z.array(
            z
              .object({
                seat: z.number(),
                icon: z.string(),
                color: z.string(),
                avatar: pirateAvatarSchema,
                accountId: z.string().nullable(),
              })
              .strict(),
          ),
          myRank: z.number().nullable(),
          winnerSeats: z.array(z.number()),
        })
        .strict(),
    ),
  })
  .strict();
const counterRowsSchema = z.array(z.object({ counter: z.number() }));
const usernameRowsSchema = z.array(z.object({ username: z.string() }));
const wideEventSchema = z.looseObject({
  'account.sign_in_failed': z.string().optional(),
  'account.credential_copied': z.boolean().optional(),
});

interface Ceremony {
  readonly challenge: string;
  readonly residentKey: string | undefined;
  readonly cookie: string;
}

function readCookies(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0] ?? '')
    .filter((cookie) => !cookie.endsWith('='))
    .join('; ');
}

function readSessionCookie(response: Response): string {
  const session = readCookies(response)
    .split('; ')
    .find((cookie) => cookie.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (session === undefined) throw new Error('no session cookie was set');
  return session;
}

async function readAccount(response: Response) {
  const body: unknown = await response.json();
  return accountEnvelopeSchema.parse(body).account;
}

async function startCeremony(path: string, body: unknown = {}): Promise<Ceremony> {
  const response = await request('POST', path, body);
  const envelope: unknown = await response.json();
  const { options } = optionsEnvelopeSchema.parse(envelope);
  return {
    challenge: options.challenge,
    residentKey: options.authenticatorSelection?.residentKey,
    cookie: readCookies(response),
  };
}

function registrationAnswering(
  ceremony: Ceremony,
  authenticator: SoftwareAuthenticator,
  name: string,
) {
  return async () =>
    await request(
      'POST',
      '/api/accounts/registration',
      {
        name,
        icon: 'skull',
        color: 'gold',
        response: authenticator.register(ceremony.challenge, SITE_ORIGIN),
      },
      { cookie: ceremony.cookie, origin: SITE_ORIGIN },
    );
}

async function register(
  name = 'Hugo',
  authenticator = createSoftwareAuthenticator(RELYING_PARTY_ID),
) {
  const ceremony = await startCeremony('/api/accounts/registration/options', { name });
  const response = await registrationAnswering(ceremony, authenticator, name)();
  return { response, cookie: readSessionCookie(response), authenticator };
}

async function signIn(authenticator: SoftwareAuthenticator): Promise<Response> {
  const ceremony = await startCeremony('/api/accounts/sign-in/options');
  return await request(
    'POST',
    '/api/accounts/sign-in',
    { response: authenticator.authenticate(ceremony.challenge, SITE_ORIGIN) },
    { cookie: ceremony.cookie, origin: SITE_ORIGIN },
  );
}

async function readCounter(credentialId: string): Promise<number | undefined> {
  const rows = await readRows('SELECT counter FROM auth_passkey WHERE credential_id = $1', [
    credentialId,
  ]);
  return counterRowsSchema.parse(rows)[0]?.counter;
}

function signCookieAsBeforeTheSwitch(accountId: string, hmacKey: Buffer, nowMillis: number) {
  const sessionClaims = Buffer.from(
    JSON.stringify({
      accountId,
      issuedAt: nowMillis,
      expiresAt: nowMillis + SESSION_LIFETIME_MILLISECONDS,
    }),
  ).toString('base64url');
  const signature = createHmac('sha256', hmacKey).update(sessionClaims).digest('base64url');
  return `${SESSION_COOKIE_NAME}=${sessionClaims}.${signature}`;
}

function readWideEvents(written: readonly unknown[][]) {
  return written
    .map((call) => call[0])
    .filter((chunk): chunk is string => typeof chunk === 'string')
    .flatMap((chunk) => chunk.split('\n'))
    .filter((line) => line.startsWith('{'))
    .map((line) => wideEventSchema.parse(JSON.parse(line)));
}

async function readMyGames(cookie: string) {
  const response = await request('GET', '/api/accounts/me/games', undefined, { cookie });
  const body: unknown = await response.json();
  return myGamesSchema.parse(body).games;
}

async function waitForTheClockToMove(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 5);
  });
}

// @FollowsBlueprint test-back-e2e
describe('passkey accounts, end to end', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('creates an account with a passkey and signs it in with a lasting, cross-site cookie', async () => {
    const { response, cookie } = await register();
    const setCookie = response.headers.getSetCookie().join('\n');
    const account = await readAccount(response);

    expect(response.status).toBe(201);
    expect(account).toMatchObject({ name: 'Hugo', icon: 'skull', color: 'gold' });
    expect(setCookie).toMatch(/skull_king_session=[^;]+;.*HttpOnly/iu);
    expect(setCookie).toMatch(/skull_king_session=[^;]+;.*Secure/iu);
    expect(setCookie).toMatch(/skull_king_session=[^;]+;.*SameSite=None/iu);
    expect(setCookie).toMatch(/skull_king_session=[^;]+;.*Max-Age=2592000/iu);
    expect(setCookie).toMatch(/skull_king_session=[^;]+;.*Path=\//iu);
    const signedInAccount = await request('GET', '/api/accounts/me', undefined, { cookie });
    expect((await readAccount(signedInAccount))?.name).toBe('Hugo');
    const usernames = await readRows('SELECT username FROM auth_user WHERE id = $1', [
      account?.id ?? '',
    ]);
    expect(usernameRowsSchema.parse(usernames)).toEqual([
      { username: `Hugo-${account?.id ?? ''}` },
    ]);
  });

  it('asks the phone for a discoverable passkey, so signing in needs no name', async () => {
    const ceremony = await startCeremony('/api/accounts/registration/options', { name: 'Hugo' });

    expect(ceremony.residentKey).toBe('required');
  });

  it('creates no account when its first passkey cannot be stored', async () => {
    const { authenticator } = await register('Hugo');
    const ceremony = await startCeremony('/api/accounts/registration/options', { name: 'Léa' });

    const reused = await registrationAnswering(ceremony, authenticator, 'Léa')();

    expect(reused.status).toBe(500);
    expect(await countRows('SELECT count(*) FROM account', [])).toBe(1);
    expect(await countRows('SELECT count(*) FROM auth_user', [])).toBe(1);
    expect(await countRows('SELECT count(*) FROM auth_passkey', [])).toBe(1);
  });

  it('answers no account to a guest, and to a cookie it did not sign', async () => {
    await register();

    const guest = await request('GET', '/api/accounts/me');
    const forged = await request('GET', '/api/accounts/me', undefined, {
      cookie: `${SESSION_COOKIE_NAME}=forged.signature`,
    });

    expect(await readAccount(guest)).toBeNull();
    expect(await readAccount(forged)).toBeNull();
  });

  it('reads a session cookie signed before the switch as a guest', async () => {
    const accountId = randomUUID();
    const hmacKey = randomBytes(32);
    const authenticator = createSoftwareAuthenticator(RELYING_PARTY_ID);
    await seedLegacyMember({
      accountId,
      name: 'Hugo',
      credentialId: authenticator.credentialId,
      cosePublicKey: authenticator.cosePublicKey,
      counter: 0,
      createdAt: LEGACY_REGISTERED_AT,
    });
    await copyAccountsIntoAccountHandling();

    const before = await request('GET', '/api/accounts/me', undefined, {
      cookie: signCookieAsBeforeTheSwitch(accountId, hmacKey, Date.now()),
    });

    expect(await readAccount(before)).toBeNull();
  });

  it.each<[KeyAlgorithm]>([['ES256'], ['RS256']])(
    'signs in with a %s passkey registered before the switch, and its counter rises',
    async (algorithm) => {
      const accountId = randomUUID();
      const authenticator = createSoftwareAuthenticator(RELYING_PARTY_ID, algorithm);
      await seedLegacyMember({
        accountId,
        name: 'Hugo',
        credentialId: authenticator.credentialId,
        cosePublicKey: authenticator.cosePublicKey,
        counter: 0,
        createdAt: LEGACY_REGISTERED_AT,
      });
      await copyAccountsIntoAccountHandling();

      const signedIn = await signIn(authenticator);
      const signedInAccount = await request('GET', '/api/accounts/me', undefined, {
        cookie: readSessionCookie(signedIn),
      });

      expect(signedIn.status).toBe(200);
      expect(await readAccount(signedInAccount)).toEqual({
        id: accountId,
        name: 'Hugo',
        icon: 'skull',
        color: 'gold',
      });
      expect(await readCounter(authenticator.credentialId)).toBe(1);
    },
  );

  it('signs in again with the same passkey, asking for no name', async () => {
    const { response: registered, authenticator } = await register();
    const account = await readAccount(registered);

    const signedIn = await signIn(authenticator);
    const signedInAccount = await request('GET', '/api/accounts/me', undefined, {
      cookie: readSessionCookie(signedIn),
    });

    expect(signedIn.status).toBe(200);
    expect((await readAccount(signedInAccount))?.id).toBe(account?.id);
    expect(await readCounter(authenticator.credentialId)).toBe(1);
  });

  it('refuses a passkey it does not know, and a challenge it never issued', async () => {
    const stranger = createSoftwareAuthenticator(RELYING_PARTY_ID);
    const unknown = await signIn(stranger);
    const registrationOptions = await startCeremony('/api/accounts/registration/options', {
      name: 'Hugo',
    });
    const replayed = await registrationAnswering(
      { ...registrationOptions, cookie: '' },
      createSoftwareAuthenticator(RELYING_PARTY_ID),
      'Hugo',
    )();
    const signInOptions = await startCeremony('/api/accounts/sign-in/options');
    const wrongKind = await registrationAnswering(
      signInOptions,
      createSoftwareAuthenticator(RELYING_PARTY_ID),
      'Hugo',
    )();
    const garbled = await request('POST', '/api/accounts/sign-in', { response: 'not-a-passkey' });

    expect(unknown.status).toBe(400);
    expect(await readError(unknown)).toBe('passkey-not-verified');
    expect(await readError(replayed)).toBe('passkey-not-verified');
    expect(await readError(wrongKind)).toBe('passkey-not-verified');
    expect(garbled.status).toBe(400);
    expect(await readError(garbled)).toBe('passkey-not-verified');
  });

  it('records a refused sign-in, and whether its passkey was copied at the switch', async () => {
    const authenticator = createSoftwareAuthenticator(RELYING_PARTY_ID);
    const impostor = createSoftwareAuthenticator(RELYING_PARTY_ID);
    await seedLegacyMember({
      accountId: randomUUID(),
      name: 'Hugo',
      credentialId: authenticator.credentialId,
      cosePublicKey: impostor.cosePublicKey,
      counter: 0,
      createdAt: LEGACY_REGISTERED_AT,
    });
    await copyAccountsIntoAccountHandling();
    const written = vi.spyOn(process.stdout, 'write').mockReturnValue(true);

    const refused = await signIn(authenticator);

    expect(refused.status).toBe(400);
    expect(readWideEvents(written.mock.calls)).toContainEqual(
      expect.objectContaining({
        'account.sign_in_failed': 'passkey',
        'account.credential_copied': true,
      }),
    );
  });

  it('refuses a challenge answered once its five minutes are over', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(CHALLENGE_ISSUED_AT);
      const expiring = await startCeremony('/api/accounts/registration/options', { name: 'Hugo' });
      vi.setSystemTime(CHALLENGE_ISSUED_AT + CHALLENGE_LIFETIME_MILLISECONDS + 1);
      const late = await registrationAnswering(
        expiring,
        createSoftwareAuthenticator(RELYING_PARTY_ID),
        'Hugo',
      )();
      const fresh = await startCeremony('/api/accounts/registration/options', { name: 'Hugo' });
      vi.setSystemTime(CHALLENGE_ISSUED_AT + 2 * CHALLENGE_LIFETIME_MILLISECONDS);
      const inTime = await registrationAnswering(
        fresh,
        createSoftwareAuthenticator(RELYING_PARTY_ID),
        'Hugo',
      )();

      expect(late.status).toBe(400);
      expect(await readError(late)).toBe('passkey-not-verified');
      expect(inTime.status).toBe(201);
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers a challenge once when two phones send it at the same instant', async () => {
    const { authenticator } = await register();
    const ceremony = await startCeremony('/api/accounts/sign-in/options');
    const assertion = authenticator.authenticate(ceremony.challenge, SITE_ORIGIN);
    const sendSignIn = async () =>
      await request(
        'POST',
        '/api/accounts/sign-in',
        { response: assertion },
        { cookie: ceremony.cookie, origin: SITE_ORIGIN },
      );

    const answers = await Promise.all([sendSignIn(), sendSignIn()]);
    const statuses = answers
      .map((answer) => answer.status)
      .toSorted((first, second) => first - second);
    const refused = answers.find((answer) => answer.status !== 200);

    expect(statuses).toEqual([200, 400]);
    expect(refused === undefined ? null : await readError(refused)).toBe('passkey-not-verified');
  });

  it('signs out by clearing the cookie and ending the session', async () => {
    const { cookie } = await register();

    const response = await request('POST', '/api/accounts/sign-out', undefined, {
      cookie,
      origin: SITE_ORIGIN,
    });
    const afterwards = await request('GET', '/api/accounts/me', undefined, { cookie });

    expect(await readAccount(response)).toBeNull();
    expect(response.headers.getSetCookie().join('\n')).toMatch(/skull_king_session=;.*Max-Age=0/iu);
    expect(await readAccount(afterwards)).toBeNull();
  });

  it('signs a guest out without a session to end', async () => {
    const response = await request('POST', '/api/accounts/sign-out');

    expect(response.status).toBe(200);
    expect(await readAccount(response)).toBeNull();
  });

  it('refuses the list of games to a guest', async () => {
    const response = await request('GET', '/api/accounts/me/games');

    expect(response.status).toBe(401);
    expect(await readError(response)).toBe('session-required');
  });

  it('lists the games created or opened while signed in, newest first, with my rank', async () => {
    const { cookie } = await register();
    const created = await readGameEnvelope(
      await request('POST', '/api/games', { players: TABLE_OF_FOUR }, { cookie }),
    );
    const hugo = seatId(created, 0);
    await request('POST', `/api/games/${created.joinCode}/players/${hugo}/claim`, undefined, {
      cookie,
    });
    await writeEntry(created.joinCode, 1, hugo, { bid: 1, isMissed: true, tricks: 0 });
    await writeEntry(created.joinCode, 1, seatId(created, 1), { bid: 0 });
    const openedLater = await createAGame();
    const unseen = await createAGame();
    await waitForTheClockToMove();

    await request('GET', `/api/games/${openedLater.joinCode}`, undefined, { cookie });
    const games = await readMyGames(cookie);

    expect(games.map((game) => game.joinCode)).toEqual([openedLater.joinCode, created.joinCode]);
    expect(games.map((game) => game.joinCode)).not.toContain(unseen.joinCode);
    expect(games[0]?.myRank).toBeNull();
    expect(games.map((game) => game.winnerSeats)).toEqual([[], []]);
    expect(games[1]?.myRank).toBe(4);
    expect(games[1]?.players[0]).toEqual({
      seat: 0,
      icon: 'skull',
      color: 'gold',
      avatar: suggestAvatar(0),
      accountId: expect.any(String),
    });
  });

  it('lists a game a signed-in phone writes to, claims a seat in or asks a rematch of', async () => {
    const { cookie } = await register();
    const written = await createAGame();
    const claimed = await createAGame();
    const finished = await createAGame();
    await reachRound(finished, 10, 'finished');

    await request(
      'PUT',
      `/api/games/${written.joinCode}/rounds/1`,
      { isKrakenPlayed: true },
      { cookie },
    );
    await request(
      'POST',
      `/api/games/${claimed.joinCode}/players/${seatId(claimed, 0)}/claim`,
      undefined,
      { cookie },
    );
    const rematch = await readGameEnvelope(
      await request('POST', `/api/games/${finished.joinCode}/rematch`, undefined, { cookie }),
    );
    const listed = (await readMyGames(cookie)).map((game) => game.joinCode);

    expect(new Set(listed)).toEqual(
      new Set([written.joinCode, claimed.joinCode, finished.joinCode, rematch.joinCode]),
    );
  });

  it('moves a game back to the top of the list when it is opened again', async () => {
    const { cookie } = await register();
    const older = await readGameEnvelope(
      await request('POST', '/api/games', { players: TABLE_OF_FOUR }, { cookie }),
    );
    await waitForTheClockToMove();
    const newer = await readGameEnvelope(
      await request('POST', '/api/games', { players: TABLE_OF_FOUR }, { cookie }),
    );
    await waitForTheClockToMove();
    const before = (await readMyGames(cookie)).map((game) => game.joinCode);

    await request('GET', `/api/games/${older.joinCode}`, undefined, { cookie });
    const after = (await readMyGames(cookie)).map((game) => game.joinCode);

    expect(before).toEqual([newer.joinCode, older.joinCode]);
    expect(after).toEqual([older.joinCode, newer.joinCode]);
  });

  it('names the winning seat of a finished game in the list', async () => {
    const { cookie } = await register();
    const created = await readGameEnvelope(
      await request('POST', '/api/games', { players: TABLE_OF_FOUR }, { cookie }),
    );

    await reachRound(created, 10, 'finished');
    const [finished] = await readMyGames(cookie);

    expect(finished?.phase).toBe('finished');
    expect(finished?.winnerSeats).toEqual([0]);
  });

  it('links the seat a signed-in creator marks as theirs to their account, and no other', async () => {
    const { response, cookie } = await register();
    const [hugo, ...others] = TABLE_OF_FOUR;
    const created = await request(
      'POST',
      '/api/games',
      { players: [{ ...hugo, isMe: true }, ...others] },
      { cookie },
    );
    const game = await readGameEnvelope(created);

    expect(created.status).toBe(201);
    expect(game.players.map((player) => player.accountId)).toEqual([
      (await readAccount(response))?.id,
      null,
      null,
      null,
    ]);
    expect((await readMyGames(cookie))[0]?.myRank).toBe(1);
  });

  it('creates a guest game with a seat marked as theirs and links nobody', async () => {
    const [hugo, ...others] = TABLE_OF_FOUR;
    const created = await request('POST', '/api/games', {
      players: [{ ...hugo, isMe: true }, ...others],
    });
    const game = await readGameEnvelope(created);

    expect(created.status).toBe(201);
    expect(game.players.map((player) => player.accountId)).toEqual([null, null, null, null]);
  });

  it('links a seat to the account, and refuses a seat another account holds', async () => {
    const hugo = await register('Hugo');
    const lea = await register('Léa');
    const created = await createAGame();
    const seat = seatId(created, 0);
    const claimPath = `/api/games/${created.joinCode}/players/${seat}/claim`;

    const claimed = await readGameEnvelope(
      await request('POST', claimPath, undefined, { cookie: hugo.cookie }),
    );
    const again = await request('POST', claimPath, undefined, { cookie: hugo.cookie });
    const taken = await request('POST', claimPath, undefined, { cookie: lea.cookie });
    const guest = await request('POST', claimPath);

    expect(claimed.players[0]?.accountId).toBe((await readAccount(hugo.response))?.id);
    expect(claimed.players[1]?.accountId).toBeNull();
    expect(again.status).toBe(200);
    expect(taken.status).toBe(409);
    expect(await readError(taken)).toBe('seat-taken');
    expect(guest.status).toBe(401);
    expect(await readError(guest)).toBe('session-required');
  });

  it('carries every seat link over to the rematch', async () => {
    const hugo = await register('Hugo');
    const created = await createAGame();
    await request(
      'POST',
      `/api/games/${created.joinCode}/players/${seatId(created, 0)}/claim`,
      undefined,
      { cookie: hugo.cookie },
    );
    await reachRound(created, 10, 'finished');

    const rematch = await readGameEnvelope(
      await request('POST', `/api/games/${created.joinCode}/rematch`),
    );

    expect(rematch.players.map((player) => player.accountId)).toEqual([
      (await readAccount(hugo.response))?.id,
      null,
      null,
      null,
    ]);
  });

  it('agrees on one signing secret when the first two claims write it at the same instant', async () => {
    const firstInstance = await loadColdAccountHandling();
    const secondInstance = await loadColdAccountHandling();

    const answers = await runWritersWhileHeld(
      holdWritesToTable('auth_signing_secret'),
      async () => await firstInstance.startPasskeySignIn(),
      async () => await secondInstance.startPasskeySignIn(),
    );

    expect(answers.map((answer) => typeof answer.body.challenge)).toEqual(['string', 'string']);
    expect(await countRows('SELECT count(*) FROM auth_signing_secret', [])).toBe(1);
    const [stored] = z
      .array(z.object({ secret: z.string() }))
      .parse(await readRows('SELECT secret FROM auth_signing_secret', []));
    const isSignedByStoredSecret = answers.map((answer) =>
      answer.cookies.some((cookie) => isSignedWith(cookie, stored?.secret ?? '')),
    );
    expect(isSignedByStoredSecret).toEqual([true, true]);
  });

  it('gives a seat to the first of two accounts claiming it at the same instant', async () => {
    const hugo = await register('Hugo');
    const lea = await register('Léa');
    const created = await createAGame();
    const seat = seatId(created, 0);
    const claimPath = `/api/games/${created.joinCode}/players/${seat}/claim`;

    const [first, second] = await runWritersWhileHeld(
      holdGameRow(created.joinCode),
      async () => await request('POST', claimPath, undefined, { cookie: hugo.cookie }),
      async () => await request('POST', claimPath, undefined, { cookie: lea.cookie }),
    );
    const hugoId = (await readAccount(hugo.response))?.id ?? '';

    expect(first.status).toBe(200);
    expect(second.status).toBe(409);
    expect(await readError(second)).toBe('seat-taken');
    expect(
      await countRows('SELECT count(*) FROM player WHERE id = $1 AND account_id = $2', [
        seat,
        hugoId,
      ]),
    ).toBe(1);
  });

  it('lets the site, and only the site, send its cookie across origins', async () => {
    const fromSite = await request('GET', '/api/health', undefined, { origin: SITE_ORIGIN });
    const fromElsewhere = await request('GET', '/api/health', undefined, {
      origin: 'https://attacker.example',
    });

    expect(fromSite.headers.get('access-control-allow-origin')).toBe(SITE_ORIGIN);
    expect(fromSite.headers.get('access-control-allow-credentials')).toBe('true');
    expect(fromElsewhere.headers.get('access-control-allow-origin')).toBeNull();
  });
});

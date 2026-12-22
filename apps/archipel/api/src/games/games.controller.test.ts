import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Browser, hostAs, joinAs, openOwnSeatAs } from '../../../test/account-utils';
import {
  countIssuedTokens,
  countRecords,
  finishGame,
  listSeatDepartures,
  listTokenHashes,
  readGameRow,
  readGameRowVersion,
  readKeptGame,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  CLASSIC_SETTINGS,
  hostAGame,
  joinTheGame,
  readAnswer,
  readError,
  readGameView,
  readSeatToken,
  request,
  startTheGame,
} from '../../../test/game-utils';

const BOT = { level: 'solid', style: 'builder' } as const;
const CONCURRENT_JOINS = 3;
const CONCURRENT_CLAIMS = 2;

// @FollowsBlueprint test-back-e2e
describe('games controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('hosts a game at seat 0 in red and hands back a seat token stored only as its hash', async () => {
    const hosted = await hostAGame();
    const token = readSeatToken(hosted);
    expect(hosted.code).toMatch(/^[A-Z0-9]{5}$/u);
    expect(hosted.status).toBe('lobby');
    expect(hosted.hostSeat).toBe(0);
    expect(hosted.table).toStrictEqual([
      { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', bot: null, isReady: false },
    ]);
    expect(hosted.view.viewer).toStrictEqual({ kind: 'seat', seat: 0 });
    expect(await listTokenHashes(hosted.code)).toStrictEqual([
      createHash('sha256').update(token).digest('hex'),
    ]);
  });

  it('refuses settings outside the ranges the lobby offers', async () => {
    const response = await request('POST', '/api/games', {
      body: { nickname: 'Ada', settings: { ...CLASSIC_SETTINGS, pointTarget: 2 } },
    });
    expect(response.status).toBe(400);
    expect(await readError(response)).toBe('value-out-of-range');
  });

  it('seats a joining player at the next open seat in a free colour', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code.toLowerCase(), 'Bob');
    expect(joined.seatToken).not.toBeNull();
    expect(joined.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });
    expect(joined.table.map((seat) => [seat.seat, seat.nickname, seat.colour])).toStrictEqual([
      [0, 'Ada', 'red'],
      [1, 'Bob', 'blue'],
    ]);
  });

  it('lets a late arrival watch as a spectator once every seat is taken', async () => {
    const hosted = await hostAGame();
    await joinTheGame(hosted.code, 'Bob');
    const late = await joinTheGame(hosted.code, 'Cleo');
    expect(late.seatToken).toBeNull();
    expect(late.view.viewer).toStrictEqual({ kind: 'spectator' });
    expect(late.view.ownHand).toBeNull();
    expect(late.table).toHaveLength(2);
  });

  it('gives the last open seat to one of several guests joining at once, and the others watch', async () => {
    const hosted = await hostAGame();
    const joins = await runWithWritesToTableHeld(
      'game',
      CONCURRENT_JOINS,
      async () =>
        await Promise.all(
          ['Bob', 'Cleo', 'Dan'].map(async (nickname) => await joinTheGame(hosted.code, nickname)),
        ),
    );
    expect(joins.filter((joined) => joined.seatToken !== null)).toHaveLength(1);
    expect(joins.map((joined) => joined.view.viewer.kind).toSorted()).toStrictEqual([
      'seat',
      'spectator',
      'spectator',
    ]);
    expect(await listTokenHashes(hosted.code)).toHaveLength(2);
    expect((await readGameView(hosted.code)).table.map((seat) => seat.seat)).toStrictEqual([0, 1]);
  });

  it('lets a guest opening the link of a started game watch as a spectator', async () => {
    const hosted = await hostAGame();
    await joinTheGame(hosted.code, 'Bob');
    const started = await startTheGame(hosted.code, readSeatToken(hosted));
    expect(started.status).toBe('live');
    const late = await joinTheGame(hosted.code, 'Cleo');
    expect(late.seatToken).toBeNull();
    expect(late.view.viewer).toStrictEqual({ kind: 'spectator' });
    expect(late.table).toHaveLength(2);
    expect(late.view.revision).toBe(started.view.revision);
    expect(await listTokenHashes(hosted.code)).toHaveLength(2);
  });

  it('gives one seat to one player who claims twice at the same moment, and both answers open it', async () => {
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 4 } });
    const bob = new Browser();
    await bob.request('POST', '/api/accounts/guest', { nickname: 'Bob' });
    const claims = await runWithWritesToTableHeld(
      'game',
      CONCURRENT_CLAIMS,
      async () =>
        await Promise.all([joinAs(bob, hosted.code, 'Bob'), joinAs(bob, hosted.code, 'Bob')]),
    );
    const tokens = claims.map(readSeatToken);
    expect(new Set(tokens).size).toBe(CONCURRENT_CLAIMS);
    const seen = await Promise.all(
      tokens.map(async (token) => await readGameView(hosted.code, token)),
    );
    expect(seen.map((game) => game.view.viewer)).toStrictEqual([
      { kind: 'seat', seat: 1 },
      { kind: 'seat', seat: 1 },
    ]);
    expect(seen[0]?.table.map((seat) => [seat.seat, seat.nickname])).toStrictEqual([
      [0, 'Ada'],
      [1, 'Bob'],
    ]);
  });

  it('opens the seat a player already holds on their second device, in the lobby and in a live game, and keeps the first device seated', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const hosted = await hostAs(ada, 'Ada');
    const joined = await joinAs(bob, hosted.code, 'Bob');
    const inLobby = await openOwnSeatAs(bob, hosted.code);
    await startTheGame(hosted.code, readSeatToken(hosted));
    const inPlay = await openOwnSeatAs(bob, hosted.code);
    const joinedAgain = await joinAs(bob, hosted.code, 'Bob');
    const tokens = [joined, inLobby, inPlay, joinedAgain].map(readSeatToken);
    expect(new Set(tokens).size).toBe(tokens.length);
    for (const token of tokens) {
      const seen = await readGameView(hosted.code, token);
      expect(seen.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });
      expect(seen.view.ownHand).not.toBeNull();
    }
    expect((await readGameView(hosted.code)).table).toHaveLength(2);
  });

  it('opens no seat for a player who holds none, nor for a reader without a session', async () => {
    const hosted = await hostAs(new Browser(), 'Ada');
    const cleo = new Browser();
    await cleo.request('POST', '/api/accounts/guest', { nickname: 'Cleo' });
    for (const reader of [cleo, new Browser()]) {
      const opened = await openOwnSeatAs(reader, hosted.code);
      expect(opened.seatToken).toBeNull();
      expect(opened).toMatchObject({ view: { viewer: { kind: 'spectator' } } });
    }
    expect(await countIssuedTokens(hosted.code)).toBe(0);
    const unknown = await cleo.request('POST', '/api/games/ZZZZZ/seats/me');
    expect(unknown.status).toBe(404);
  });

  it('writes nothing to the game row for a reader who holds no seat', async () => {
    const hosted = await hostAs(new Browser(), 'Ada');
    const cleo = new Browser();
    await cleo.request('POST', '/api/accounts/guest', { nickname: 'Cleo' });
    const before = await readGameRowVersion(hosted.code);
    for (const reader of [cleo, new Browser()]) await openOwnSeatAs(reader, hosted.code);
    expect(await readGameRowVersion(hosted.code)).toBe(before);
  });

  it('drops the tokens of a freed seat, so the second device does not open the seat of the next guest', async () => {
    const hosted = await hostAs(new Browser(), 'Ada');
    const bob = new Browser();
    await joinAs(bob, hosted.code, 'Bob');
    const second = readSeatToken(await openOwnSeatAs(bob, hosted.code));
    const left = await request('DELETE', `/api/games/${hosted.code}/seats/me`, { token: second });
    expect(left.status).toBe(204);
    expect(await countIssuedTokens(hosted.code)).toBe(0);
    await joinTheGame(hosted.code, 'Cleo');
    const seen = await readGameView(hosted.code, second);
    expect(seen.view.viewer).toStrictEqual({ kind: 'spectator' });
  });

  it('leaves no token behind when a seat is opened on a second device while the first one leaves', async () => {
    const hosted = await hostAs(new Browser(), 'Ada');
    const bob = new Browser();
    const first = readSeatToken(await joinAs(bob, hosted.code, 'Bob'));
    await runWithWritesToTableHeld(
      'game',
      CONCURRENT_CLAIMS,
      async () =>
        await Promise.all([
          request('DELETE', `/api/games/${hosted.code}/seats/me`, { token: first }),
          openOwnSeatAs(bob, hosted.code),
        ]),
    );
    expect((await readGameView(hosted.code)).table).toHaveLength(1);
    expect(await countIssuedTokens(hosted.code)).toBe(0);
  });

  it('keeps the second device seated in the rematch', async () => {
    const hosted = await hostAs(new Browser(), 'Ada');
    const bob = new Browser();
    await joinAs(bob, hosted.code, 'Bob');
    const second = readSeatToken(await openOwnSeatAs(bob, hosted.code));
    await finishGame(hosted.code);
    const answer = await request('POST', `/api/games/${hosted.code}/rematch`, {
      token: readSeatToken(hosted),
    });
    const rematch = z.object({ code: z.string() }).parse(await answer.json());
    const seen = await readGameView(rematch.code, second);
    expect(seen.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });
  });

  it('answers 404 for a code no game carries', async () => {
    const response = await request('GET', '/api/games/ZZZZZ');
    expect(response.status).toBe(404);
    expect(await readError(response)).toBe('game-not-found');
  });

  it('shows a reader without a token the spectator view', async () => {
    const hosted = await hostAGame();
    const watched = await readGameView(hosted.code);
    expect(watched.view.viewer).toStrictEqual({ kind: 'spectator' });
    const mine = await readGameView(hosted.code, readSeatToken(hosted));
    expect(mine.view.viewer).toStrictEqual({ kind: 'seat', seat: 0 });
  });

  it('lets any seat change its colour, unless another seat wears it', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const guestToken = readSeatToken(joined);
    const taken = await request('PATCH', `/api/games/${hosted.code}/lobby`, {
      token: guestToken,
      body: { colour: 'red' },
    });
    expect(taken.status).toBe(409);
    expect(await readError(taken)).toBe('colour-taken');
    const changed = await readAnswer(
      await request('PATCH', `/api/games/${hosted.code}/lobby`, {
        token: guestToken,
        body: { colour: 'green' },
      }),
    );
    expect(changed.table[1]?.colour).toBe('green');
  });

  it('lets a guest say they are ready in the lobby and take it back', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    expect(joined.table[1]?.isReady).toBe(false);
    const sayReady = async (isReady: boolean) =>
      await readAnswer(
        await request('PATCH', `/api/games/${hosted.code}/lobby`, {
          token: readSeatToken(joined),
          body: { ready: isReady },
        }),
      );
    expect((await sayReady(true)).table.map((seat) => seat.isReady)).toStrictEqual([false, true]);
    expect((await sayReady(false)).table[1]?.isReady).toBe(false);
  });

  it('frees the seat of a guest who leaves the lobby, so the host sees it open and the guest holds no seat', async () => {
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
    const joined = await joinTheGame(hosted.code, 'Bob');
    const left = await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
      token: readSeatToken(joined),
    });
    expect(left.status).toBe(204);
    const seen = await readGameView(hosted.code, readSeatToken(hosted));
    expect(seen.table.map((seat) => seat.nickname)).toStrictEqual(['Ada']);
    const asGuest = await readGameView(hosted.code, readSeatToken(joined));
    expect(asGuest.view.viewer).toStrictEqual({ kind: 'spectator' });
    const again = await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
      token: readSeatToken(joined),
    });
    expect(again.status).toBe(401);
    const late = await joinTheGame(hosted.code, 'Cleo');
    expect(late.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });
    expect(await listSeatDepartures(hosted.code)).toStrictEqual([
      { seatIndex: 1, nickname: 'Bob', hasLeftAt: true },
    ]);
  });

  it('frees the seat of a host who leaves the lobby and hands the host to the oldest remaining human', async () => {
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 4 },
      bots: [{ seat: 3, ...BOT }],
    });
    const bob = await joinTheGame(hosted.code, 'Bob');
    const cleo = await joinTheGame(hosted.code, 'Cleo');
    const left = await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
      token: readSeatToken(hosted),
    });
    expect(left.status).toBe(204);
    const seen = await readGameView(hosted.code, readSeatToken(cleo));
    expect(seen.status).toBe('lobby');
    expect(seen.hostSeat).toBe(1);
    expect(seen.table.map((seat) => [seat.seat, seat.nickname])).toStrictEqual([
      [1, 'Bob'],
      [2, 'Cleo'],
      [3, ''],
    ]);
    const asFormerHost = await readGameView(hosted.code, readSeatToken(hosted));
    expect(asFormerHost.view.viewer).toStrictEqual({ kind: 'spectator' });
    expect(await listSeatDepartures(hosted.code)).toStrictEqual([
      { seatIndex: 0, nickname: 'Ada', hasLeftAt: true },
    ]);
    const robots = { bots: [{ seat: 3, ...BOT }] };
    const byCleo = await request('PATCH', `/api/games/${hosted.code}/lobby`, {
      token: readSeatToken(cleo),
      body: robots,
    });
    expect(await readError(byCleo)).toBe('not-host');
    const byBob = await request('PATCH', `/api/games/${hosted.code}/lobby`, {
      token: readSeatToken(bob),
      body: robots,
    });
    expect(byBob.status).toBe(200);
  });

  it('closes a lobby once its last human leaves, so its link answers as a game that no longer exists', async () => {
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 3 },
      bots: [{ seat: 2, ...BOT }],
    });
    const records = await countRecords(hosted.code);
    const left = await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
      token: readSeatToken(hosted),
    });
    expect(left.status).toBe(204);
    expect(await readKeptGame(hosted.code)).toStrictEqual({ isClosed: true, seats: 2, records });
    const gone = await request('GET', `/api/games/${hosted.code}`);
    expect(gone.status).toBe(404);
    expect(await readError(gone)).toBe('game-not-found');
    const joined = await request('POST', `/api/games/${hosted.code}/seats`, {
      body: { nickname: 'Bob' },
    });
    expect(joined.status).toBe(404);
  });

  it('closes the lobby when its last two humans leave at the same moment, whichever goes first', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const leaves = await runWithWritesToTableHeld(
      'game',
      2,
      async () =>
        await Promise.all(
          [hosted, joined].map(
            async (seated) =>
              await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
                token: readSeatToken(seated),
              }),
          ),
        ),
    );
    expect(leaves.map((response) => response.status)).toStrictEqual([204, 204]);
    const gone = await request('GET', `/api/games/${hosted.code}`);
    expect(gone.status).toBe(404);
    const kept = await readKeptGame(hosted.code);
    const departures = await listSeatDepartures(hosted.code);
    expect(kept?.isClosed).toBe(true);
    expect((kept?.seats ?? 0) + departures.length).toBe(2);
  });

  it('lets the host open a new rematch once the lobby of the first one closed', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const hostToken = readSeatToken(hosted);
    await finishGame(hosted.code);
    const codeSchema = z.object({ code: z.string() });
    const openRematch = async () =>
      codeSchema.parse(
        await (
          await request('POST', `/api/games/${hosted.code}/rematch`, { token: hostToken })
        ).json(),
      ).code;
    const first = await openRematch();
    for (const token of [hostToken, readSeatToken(joined)]) {
      await request('DELETE', `/api/games/${first}/seats/me`, { token });
    }
    expect((await readGameView(hosted.code)).rematchCode).toBeNull();
    expect((await readKeptGame(first))?.isClosed).toBe(true);
    const firstLink = await request('GET', `/api/games/${first}`);
    expect(firstLink.status).toBe(404);
    const second = await openRematch();
    expect(second).not.toBe(first);
    expect((await readGameView(second, hostToken)).hostSeat).toBe(0);
  });

  it('keeps a guest seated once the game has started', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    await startTheGame(hosted.code, readSeatToken(hosted));
    const left = await request('DELETE', `/api/games/${hosted.code}/seats/me`, {
      token: readSeatToken(joined),
    });
    expect(left.status).toBe(409);
    expect(await readError(left)).toBe('not-in-lobby');
  });

  it('gives a colour to one of two seats picking it at once, and refuses the other', async () => {
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
    const guests = [await joinTheGame(hosted.code, 'Bob'), await joinTheGame(hosted.code, 'Cleo')];
    const picks = await runWithWritesToTableHeld(
      'game',
      guests.length,
      async () =>
        await Promise.all(
          guests.map(
            async (guest) =>
              await request('PATCH', `/api/games/${hosted.code}/lobby`, {
                token: readSeatToken(guest),
                body: { colour: 'green' },
              }),
          ),
        ),
    );
    expect(
      picks.map((response) => response.status).toSorted((left, right) => left - right),
    ).toStrictEqual([200, 409]);
    const colours = (await readGameView(hosted.code)).table.map((seat) => seat.colour);
    expect(colours.filter((colour) => colour === 'green')).toHaveLength(1);
  });

  it('lets only the host change the settings and the bots', async () => {
    const hosted = await hostAGame();
    const joined = await joinTheGame(hosted.code, 'Bob');
    const response = await request('PATCH', `/api/games/${hosted.code}/lobby`, {
      token: readSeatToken(joined),
      body: { settings: { ...CLASSIC_SETTINGS, pointTarget: 12 } },
    });
    expect(response.status).toBe(403);
    expect(await readError(response)).toBe('not-host');
    const anonymous = await request('PATCH', `/api/games/${hosted.code}/lobby`, {
      body: { colour: 'green' },
    });
    expect(anonymous.status).toBe(401);
  });

  it('seats bots by level on open seats and replaces them on each change', async () => {
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 3 },
      bots: [{ seat: 2, ...BOT }],
    });
    expect(hosted.table[1]).toStrictEqual({
      seat: 2,
      kind: 'bot',
      nickname: '',
      colour: 'orange',
      bot: BOT,
      isReady: false,
    });
    const changed = await readAnswer(
      await request('PATCH', `/api/games/${hosted.code}/lobby`, {
        token: readSeatToken(hosted),
        body: {
          settings: { ...CLASSIC_SETTINGS, seatCount: 4, pointTarget: 12 },
          bots: [{ seat: 3, level: 'beginner', style: 'merchant' }],
        },
      }),
    );
    expect(changed.table.map((seat) => [seat.seat, seat.kind])).toStrictEqual([
      [0, 'human'],
      [3, 'bot'],
    ]);
    expect(changed.view.settings).toMatchObject({ seatCount: 4, pointTarget: 12 });
  });

  it('gives each seat the colour of its place, so the seats step, the lobby and the robots sheet agree', async () => {
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 4 },
      bots: [
        { seat: 1, ...BOT },
        { seat: 3, ...BOT },
      ],
    });
    const joined = await joinTheGame(hosted.code, 'Bob');
    expect(joined.table.map((seat) => [seat.seat, seat.kind, seat.colour])).toStrictEqual([
      [0, 'human', 'red'],
      [1, 'bot', 'blue'],
      [2, 'human', 'orange'],
      [3, 'bot', 'white'],
    ]);
    const changed = await readAnswer(
      await request('PATCH', `/api/games/${hosted.code}/lobby`, {
        token: readSeatToken(hosted),
        body: {
          bots: [
            { seat: 1, level: 'expert', style: 'merchant' },
            { seat: 3, ...BOT },
          ],
        },
      }),
    );
    expect(changed.table.map((seat) => [seat.seat, seat.colour])).toStrictEqual([
      [0, 'red'],
      [1, 'blue'],
      [2, 'orange'],
      [3, 'white'],
    ]);
  });

  it('refuses a bot on a human seat and a seat count that drops a seated player', async () => {
    const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, seatCount: 3 } });
    await joinTheGame(hosted.code, 'Bob');
    const onHuman = await request('PATCH', `/api/games/${hosted.code}/lobby`, {
      token: readSeatToken(hosted),
      body: { bots: [{ seat: 1, ...BOT }] },
    });
    expect(onHuman.status).toBe(409);
    expect(await readError(onHuman)).toBe('seat-not-open');
    const onHost = await request('POST', '/api/games', {
      body: { nickname: 'Ada', settings: CLASSIC_SETTINGS, bots: [{ seat: 0, ...BOT }] },
    });
    expect(onHost.status).toBe(409);
  });

  it('refuses the replay of a game still being played', async () => {
    const hosted = await hostAGame();
    const response = await request('GET', `/api/games/${hosted.code}/replay`);
    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('not-finished');
  });

  it('opens one rematch of a finished game for the host, with the same seats and settings', async () => {
    const hosted = await hostAGame({
      settings: { ...CLASSIC_SETTINGS, seatCount: 3 },
      bots: [{ seat: 2, ...BOT }],
    });
    const joined = await joinTheGame(hosted.code, 'Bob');
    const [hostToken, guestToken] = [readSeatToken(hosted), readSeatToken(joined)];
    const early = await request('POST', `/api/games/${hosted.code}/rematch`, { token: hostToken });
    expect(early.status).toBe(409);
    expect(await readError(early)).toBe('not-finished');
    await finishGame(hosted.code);
    const guest = await request('POST', `/api/games/${hosted.code}/rematch`, { token: guestToken });
    expect(guest.status).toBe(403);
    expect(await readError(guest)).toBe('not-host');
    const codeSchema = z.object({ code: z.string() });
    const [first, second] = await Promise.all(
      [0, 1].map(
        async () =>
          await request('POST', `/api/games/${hosted.code}/rematch`, { token: hostToken }),
      ),
    );
    expect([first?.status, second?.status]).toStrictEqual([201, 201]);
    const firstCode = codeSchema.parse(await first?.json()).code;
    expect(codeSchema.parse(await second?.json()).code).toBe(firstCode);
    expect(firstCode).not.toBe(hosted.code);
    const rematch = await readGameView(firstCode, guestToken);
    expect(rematch.status).toBe('lobby');
    expect(rematch.view.viewer).toStrictEqual({ kind: 'seat', seat: 1 });
    expect(rematch.table.map((seat) => [seat.seat, seat.kind, seat.nickname])).toStrictEqual([
      [0, 'human', 'Ada'],
      [1, 'human', 'Bob'],
      [2, 'bot', ''],
    ]);
    const [before, after] = await Promise.all([readGameRow(hosted.code), readGameRow(firstCode)]);
    const withoutSeed = (settings: string): unknown => ({
      ...z.looseObject({}).parse(JSON.parse(settings)),
      mapSeed: null,
    });
    expect(withoutSeed(after.settings)).toStrictEqual(withoutSeed(before.settings));
    expect(after.hostSeat).toBe(before.hostSeat);
    expect(after.mapSeed).not.toBe(before.mapSeed);
    expect((await readGameView(hosted.code)).rematchCode).toBe(firstCode);
  });
});

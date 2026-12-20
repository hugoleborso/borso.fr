import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { listTokenHashes, truncateAllTables } from '../../../test/database-utils';
import {
  CLASSIC_SETTINGS,
  hostAGame,
  joinTheGame,
  readAnswer,
  readError,
  readGameView,
  readSeatToken,
  request,
} from '../../../test/game-utils';

const BOT = { level: 'solid', style: 'builder' } as const;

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
      { seat: 0, kind: 'human', nickname: 'Ada', colour: 'red', bot: null },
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
      colour: 'blue',
      bot: BOT,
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
});

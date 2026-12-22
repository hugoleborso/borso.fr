import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Browser, readRefusal, seatOnePlayerTwice } from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { hostAGame, request } from '../../../test/game-utils';
import {
  finishSeatedGame,
  finishTwoSeatGame,
  readHistoryPage,
  seatTwo,
} from '../../../test/history-utils';
import { pickIndexAtRandom } from '../play/random-outcome.adapter';
import { usePickIndex } from '../play/random-outcome.setup';
import { HISTORY_PAGE_SIZE } from './history.service';

const statisticsSchema = z.object({
  code: z.string(),
  mode: z.string(),
  seats: z.array(z.looseObject({ nickname: z.string(), points: z.number().nullable() })),
  statistics: z.looseObject({
    rollCount: z.number(),
    winner: z.number().nullable(),
    finalPoints: z.array(z.number()),
    dice: z.array(z.object({ sum: z.number(), rolled: z.number(), expected: z.number() })),
    keyMoments: z.array(z.looseObject({ kind: z.string() })),
  }),
});

// @FollowsBlueprint test-back-e2e
describe('history controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    usePickIndex(() => 0);
  });

  afterEach(() => {
    usePickIndex(pickIndexAtRandom);
  });

  it('answers an empty history to a reader without a session, who sat at no table', async () => {
    const response = await request('GET', '/api/me/history');
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ games: [], next: null });
  });

  it('still refuses a cursor it did not write to a reader without a session', async () => {
    const response = await request('GET', '/api/me/history?cursor=forged');
    expect(response.status).toBe(400);
  });

  it('lists the games a guest sat in, newest first, with the table and the final points', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const running = await seatTwo(ada, bob);
    const page = await readHistoryPage(bob);
    expect(page.next).toBeNull();
    expect(page.games.map((game) => [game.code, game.status, game.ownSeat])).toStrictEqual([
      [running.code, 'lobby', 1],
      [finished.code, 'finished', 1],
    ]);
    const [, last] = page.games;
    expect(last?.seats.map((seat) => [seat.nickname, seat.kind])).toStrictEqual([
      ['Ada', 'human'],
      ['Bob', 'human'],
    ]);
    expect(last?.winner).not.toBeNull();
    expect(last?.seats.every((seat) => seat.points === 2)).toBe(true);
  });

  it('lists a game once for a player an older game seated twice, at their first seat', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const table = await seatTwo(ada, bob);
    await seatOnePlayerTwice(table.code);
    const page = await readHistoryPage(ada);
    expect(page.games.map((game) => [game.code, game.ownSeat])).toStrictEqual([[table.code, 0]]);
  });

  it('lists no lobby its player left, whether the seat was freed or the lobby closed', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const table = await seatTwo(ada, bob);
    const leave = async (token: string) =>
      await request('DELETE', `/api/games/${table.code}/seats/me`, { token });
    expect((await leave(table.tokens[1])).status).toBe(204);
    expect((await readHistoryPage(bob)).games).toStrictEqual([]);
    expect((await readHistoryPage(ada)).games.map((game) => game.code)).toStrictEqual([table.code]);
    expect((await leave(table.tokens[0])).status).toBe(204);
    expect((await readHistoryPage(ada)).games).toStrictEqual([]);
  });

  it('puts a game first once it finishes after a newer game was opened', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const older = await seatTwo(ada, bob);
    const newer = await seatTwo(ada, bob);
    await finishSeatedGame(older);
    const page = await readHistoryPage(ada);
    expect(page.games.map((game) => game.code)).toStrictEqual([older.code, newer.code]);
  });

  it('shows a player none of the games they did not sit in', async () => {
    const [ada, bob, cleo] = [new Browser(), new Browser(), new Browser()];
    await seatTwo(ada, bob);
    await seatTwo(cleo, new Browser());
    const page = await readHistoryPage(ada);
    expect(page.games).toHaveLength(1);
    expect((await readHistoryPage(cleo)).games).toHaveLength(1);
    expect(page.games[0]?.code).not.toBe((await readHistoryPage(cleo)).games[0]?.code);
  });

  it('pages a long history with a cursor until the last game', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const codes: string[] = [];
    for (let game = 0; game <= HISTORY_PAGE_SIZE; game += 1) {
      codes.push((await seatTwo(ada, bob)).code);
    }
    const first = await readHistoryPage(ada);
    expect(first.games).toHaveLength(HISTORY_PAGE_SIZE);
    expect(first.next).not.toBeNull();
    const second = await readHistoryPage(ada, first.next ?? '');
    expect(second.next).toBeNull();
    expect([...first.games, ...second.games].map((game) => game.code)).toStrictEqual(
      codes.toReversed(),
    );
  });

  it('refuses a cursor it did not write', async () => {
    const ada = new Browser();
    await hostAGame();
    await seatTwo(ada, new Browser());
    const response = await ada.request('GET', '/api/me/history?cursor=bm90LWEtY3Vyc29y');
    expect(response.status).toBe(400);
    expect(await readRefusal(response)).toBe('value-out-of-range');
  });

  it('computes the statistics of a finished game from its log', async () => {
    const finished = await finishTwoSeatGame(new Browser(), new Browser());
    const response = await request('GET', `/api/games/${finished.code}/statistics`);
    expect(response.status).toBe(200);
    const body: unknown = await response.json();
    const answer = statisticsSchema.parse(body);
    expect(answer.code).toBe(finished.code);
    expect(answer.statistics.rollCount).toBe(0);
    expect(answer.statistics.finalPoints).toStrictEqual([2, 2]);
    expect(answer.statistics.dice).toHaveLength(11);
    expect(answer.statistics.keyMoments.at(-1)?.kind).toBe('victory');
    expect(answer.seats.map((seat) => [seat.nickname, seat.points])).toStrictEqual([
      ['Ada', 2],
      ['Bob', 2],
    ]);
  });

  it('refuses the statistics of a game still being played and of a code no game carries', async () => {
    const running = await seatTwo(new Browser(), new Browser());
    const early = await request('GET', `/api/games/${running.code}/statistics`);
    expect(early.status).toBe(409);
    expect(await readRefusal(early)).toBe('not-finished');
    const unknown = await request('GET', '/api/games/ZZZZZ/statistics');
    expect(unknown.status).toBe(404);
    expect(await readRefusal(unknown)).toBe('game-not-found');
  });
});

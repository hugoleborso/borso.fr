import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { Browser, joinAs, readRefusal } from '../../../test/account-utils';
import { runWithWritesToTableHeld, truncateAllTables } from '../../../test/database-utils';
import { request } from '../../../test/game-utils';
import {
  finishTwoSeatGame,
  readGroupAnswer,
  readGroupList,
  readHistoryPage,
  readLeaderboardAnswer,
  seatTwo,
} from '../../../test/history-utils';
import { pickIndexAtRandom } from '../play/random-outcome.adapter';
import { usePickIndex } from '../play/random-outcome.setup';

const UNKNOWN_GROUP = '6f1c2b8e-4d3a-4f5b-9c7d-1e2f3a4b5c6d';
const startedSchema = z.looseObject({ code: z.string(), seatToken: z.string().nullable() });

async function createGroupFromGame(browser: Browser, code: string) {
  const response = await browser.request('POST', '/api/groups', {
    name: 'Les Bâtisseurs',
    fromGame: code,
  });
  expect(response.status).toBe(201);
  return await readGroupAnswer(response);
}

// @FollowsBlueprint test-back-e2e
describe('groups controller (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    usePickIndex(() => 0);
  });

  afterEach(() => {
    usePickIndex(pickIndexAtRandom);
  });

  it('answers no group to a reader without a session, who belongs to none', async () => {
    const response = await request('GET', '/api/groups');
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({ groups: [] });
  });

  it('refuses every other group route to a reader without a session', async () => {
    for (const [method, path] of [
      ['POST', '/api/groups'],
      ['GET', `/api/groups/${UNKNOWN_GROUP}`],
      ['GET', `/api/groups/${UNKNOWN_GROUP}/leaderboard`],
      ['POST', `/api/groups/${UNKNOWN_GROUP}/games`],
      ['DELETE', `/api/groups/${UNKNOWN_GROUP}/members/me`],
    ] as const) {
      const response = await request(
        method,
        path,
        method === 'POST' ? { body: { name: 'Famille' } } : {},
      );
      expect(response.status).toBe(401);
    }
  });

  it('keeps the human seats of a finished table as the members of a new group, guests included', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const group = await createGroupFromGame(ada, finished.code);
    expect(group.name).toBe('Les Bâtisseurs');
    expect(group.members.map((member) => [member.nickname, member.isYou])).toStrictEqual([
      ['Ada', true],
      ['Bob', false],
    ]);
    expect(group.gamesPlayed).toBe(1);
    const [listed] = await readGroupList(bob);
    expect(listed?.id).toBe(group.id);
    expect((await readHistoryPage(bob)).games[0]?.groupId).toBe(group.id);
  });

  it('keeps one group per table, so a second group asked from the same game answers the first', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const first = await createGroupFromGame(ada, finished.code);
    const second = await createGroupFromGame(bob, finished.code);
    expect(second.id).toBe(first.id);
    expect((await readGroupList(ada)).map((group) => group.id)).toStrictEqual([first.id]);
  });

  it('names the group of a finished game in the game and its statistics, so no screen offers a second one', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const groupOf = z.object({ groupId: z.string().nullable() });
    const before = groupOf.parse(
      await (await request('GET', `/api/games/${finished.code}`)).json(),
    );
    expect(before.groupId).toBeNull();
    const group = await createGroupFromGame(ada, finished.code);
    const game = groupOf.parse(await (await request('GET', `/api/games/${finished.code}`)).json());
    const statistics = groupOf.parse(
      await (await request('GET', `/api/games/${finished.code}/statistics`)).json(),
    );
    expect(game.groupId).toBe(group.id);
    expect(statistics.groupId).toBe(group.id);
  });

  it('offers a group in the statistics only to a reader the group routes accept', async () => {
    const [ada, bob, carl, stranger] = [new Browser(), new Browser(), new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    await seatTwo(carl, new Browser());
    const offerOf = async (browser: Browser) => {
      const response = await browser.request('GET', `/api/games/${finished.code}/statistics`);
      const body: unknown = await response.json();
      return z.object({ groupOffer: z.enum(['make', 'open']).nullable() }).parse(body).groupOffer;
    };
    const offersBefore = await Promise.all([ada, bob, carl, stranger].map(offerOf));
    expect(offersBefore).toStrictEqual(['make', 'make', null, null]);
    const group = await createGroupFromGame(ada, finished.code);
    const offersAfter = await Promise.all([ada, bob, carl, stranger].map(offerOf));
    expect(offersAfter).toStrictEqual(['open', 'open', null, null]);
    await bob.request('DELETE', `/api/groups/${group.id}/members/me`);
    expect(await offerOf(bob)).toBeNull();
  });

  it('keeps one group per table when two players ask for it at the same moment', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const groups = await runWithWritesToTableHeld(
      'game',
      2,
      async () =>
        await Promise.all(
          [ada, bob].map(async (player) => await createGroupFromGame(player, finished.code)),
        ),
    );
    expect(new Set(groups.map((group) => group.id)).size).toBe(1);
    expect(await readGroupList(bob)).toHaveLength(1);
  });

  it('creates a group from scratch with its creator alone', async () => {
    const ada = new Browser();
    await seatTwo(ada, new Browser());
    const response = await ada.request('POST', '/api/groups', { name: 'Pause déj' });
    const group = await readGroupAnswer(response);
    expect(group.members.map((member) => member.nickname)).toStrictEqual(['Ada']);
    expect(group.gamesPlayed).toBe(0);
    expect(group.liveGame).toBeNull();
  });

  it('refuses a group made from a table the creator did not sit at, still playing or unknown', async () => {
    const [ada, bob, cleo] = [new Browser(), new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const running = await seatTwo(cleo, new Browser());
    const stranger = await cleo.request('POST', '/api/groups', {
      name: 'X',
      fromGame: finished.code,
    });
    expect(stranger.status).toBe(401);
    expect(await readRefusal(stranger)).toBe('not-a-player');
    const early = await cleo.request('POST', '/api/groups', { name: 'X', fromGame: running.code });
    expect(early.status).toBe(409);
    expect(await readRefusal(early)).toBe('not-finished');
    const unknown = await cleo.request('POST', '/api/groups', { name: 'X', fromGame: 'ZZZZZ' });
    expect(unknown.status).toBe(404);
    expect(await readRefusal(unknown)).toBe('game-not-found');
  });

  it('shows a group, its leaderboard and its games to its members only', async () => {
    const [ada, bob, cleo] = [new Browser(), new Browser(), new Browser()];
    const group = await createGroupFromGame(ada, (await finishTwoSeatGame(ada, bob)).code);
    await seatTwo(cleo, new Browser());
    for (const path of [`/api/groups/${group.id}`, `/api/groups/${group.id}/leaderboard`]) {
      const refused = await cleo.request('GET', path);
      expect(refused.status).toBe(403);
      expect(await readRefusal(refused)).toBe('not-a-member');
    }
    for (const [method, path] of [
      ['POST', `/api/groups/${group.id}/games`],
      ['DELETE', `/api/groups/${group.id}/members/me`],
    ] as const) {
      const refused = await cleo.request(method, path);
      expect(refused.status).toBe(403);
    }
    const unknown = await ada.request('GET', `/api/groups/${UNKNOWN_GROUP}`);
    expect(unknown.status).toBe(404);
    expect(await readRefusal(unknown)).toBe('group-not-found');
    const invalid = await ada.request('GET', '/api/groups/not-a-uuid');
    expect(invalid.status).toBe(400);
  });

  it('ranks the members from the finished games of the group', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const group = await createGroupFromGame(ada, finished.code);
    const board = await readLeaderboardAnswer(
      await bob.request('GET', `/api/groups/${group.id}/leaderboard`),
    );
    expect(board.rows.map((row) => [row.rank, row.gamesPlayed, row.totalPoints])).toStrictEqual([
      [1, 1, 2],
      [2, 1, 2],
    ]);
    expect(board.rows.reduce((wins, row) => wins + row.wins, 0)).toBe(1);
    expect(board.rows.find((row) => row.isYou)?.nickname).toBe('Bob');
    expect(board.games.map((game) => game.code)).toStrictEqual([finished.code]);
    expect(board.games[0]?.winner?.nickname).toBe(board.rows[0]?.nickname);
  });

  it('starts a group game that every member finds on the group without a link', async () => {
    const [ada, bob, cleo] = [new Browser(), new Browser(), new Browser()];
    const group = await createGroupFromGame(ada, (await finishTwoSeatGame(ada, bob)).code);
    const response = await ada.request('POST', `/api/groups/${group.id}/games`);
    expect(response.status).toBe(201);
    const body: unknown = await response.json();
    const started = startedSchema.parse(body);
    expect(started.seatToken).not.toBeNull();
    const seen = await readGroupAnswer(await bob.request('GET', `/api/groups/${group.id}`));
    expect(seen.liveGame).toMatchObject({ code: started.code, status: 'lobby' });
    await joinAs(cleo, started.code, 'Cleo');
    const [joined] = await readGroupList(cleo);
    expect(joined?.id).toBe(group.id);
    expect(joined?.members.map((member) => member.nickname)).toStrictEqual(['Ada', 'Bob', 'Cleo']);
  });

  it('drops a group game from the group once its lobby closes, and makes no group from it', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const group = await createGroupFromGame(ada, (await finishTwoSeatGame(ada, bob)).code);
    const body: unknown = await (await ada.request('POST', `/api/groups/${group.id}/games`)).json();
    const started = startedSchema.parse(body);
    const left = await request('DELETE', `/api/games/${started.code}/seats/me`, {
      token: started.seatToken ?? '',
    });
    expect(left.status).toBe(204);
    const seen = await readGroupAnswer(await bob.request('GET', `/api/groups/${group.id}`));
    expect(seen.liveGame).toBeNull();
    const fromClosed = await ada.request('POST', '/api/groups', {
      name: 'Les Bâtisseurs',
      fromGame: started.code,
    });
    expect(fromClosed.status).toBe(404);
    expect(await readRefusal(fromClosed)).toBe('game-not-found');
  });

  it('keeps the rematch of a group game in the group', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const finished = await finishTwoSeatGame(ada, bob);
    const group = await createGroupFromGame(ada, finished.code);
    const rematch = await request('POST', `/api/games/${finished.code}/rematch`, {
      token: finished.tokens[0],
    });
    const body: unknown = await rematch.json();
    const { code } = z.object({ code: z.string() }).parse(body);
    const seen = await readGroupAnswer(await bob.request('GET', `/api/groups/${group.id}`));
    expect(seen.liveGame?.code).toBe(code);
  });

  it('lets a member leave a group, which then hides it from them', async () => {
    const [ada, bob] = [new Browser(), new Browser()];
    const group = await createGroupFromGame(ada, (await finishTwoSeatGame(ada, bob)).code);
    const left = await bob.request('DELETE', `/api/groups/${group.id}/members/me`);
    expect(left.status).toBe(200);
    expect(await readGroupList(bob)).toHaveLength(0);
    const after = await bob.request('GET', `/api/groups/${group.id}`);
    expect(after.status).toBe(403);
    const [kept] = await readGroupList(ada);
    expect(kept?.members.map((member) => member.nickname)).toStrictEqual(['Ada']);
  });
});

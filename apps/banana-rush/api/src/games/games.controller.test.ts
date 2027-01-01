import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  countGames,
  listConnectionIds,
  listJoinCodesOfUnfinishedGames,
  listRoundOpenings,
  listSeatOrders,
  listTokenHashes,
  openConnectionsForConcurrentRequests,
  runLastBidsReadingEachOther,
  runWithWritesToTableHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  askForARematch,
  bid,
  claimMySeat,
  type GameSnapshot,
  gameViewSchema,
  hostAGame,
  joinTheGame,
  readError,
  readGameEnvelope,
  readGameView,
  readRounds,
  request,
  type SeatedSnapshot,
  startTheGame,
  stashOf,
} from '../../../test/game-utils';
import { GONE_STATUS_CODE } from '@borso/shared/realtime/broadcast';
import { useConnectionPoster } from '@borso/shared/realtime/connection-poster';
import { buildSocketReply } from '../realtime/realtime.service';
import { buildJoinCode } from './join-code.utils';

const broadcastSchema = z.object({ kind: z.literal('game'), game: gameViewSchema });

vi.mock(import('./join-code.utils'), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, buildJoinCode: vi.fn(original.buildJoinCode) };
});

/**
 * @Blueprint test-back-e2e-whole-game
 * @BlueprintName Back End End To End Test Of A Whole Game
 * @BlueprintUsage Use for a controller whose routes only make sense in sequence, where asserting one route at a time would prove nothing about the rules.
 * @BlueprintDescription Truncates the tables before each case and drives the real application through its own HTTP routes, in the order a player would, so the assertions are about the game rather than about a handler. Every response is read through the Zod envelope in the fixtures, so a changed shape fails here rather than reaching a case untyped. The refusals get one case each and assert the code the interface will translate, not a sentence, which is what keeps the API free of a language.
 */
describe('a game of Banana Rush, end to end', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('seats the host in a lobby holding a four letter code', async () => {
    const seated = await hostAGame();

    expect(seated.game.joinCode).toHaveLength(4);
    expect(seated.game.status).toBe('lobby');
    expect(seated.game.players).toHaveLength(1);
    expect(seated.game.players[0]?.isHost).toBe(true);
    expect(seated.game.players[0]?.stashBananas).toBe(10);
    expect(seated.game.crateBananas).toBe(10);
    expect(seated.game.freeSeats).toBe(3);
    expect(seated.playerToken).not.toBe('');
  });

  it('seats a second player who arrives with the code', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    expect(guest.game.players).toHaveLength(2);
    expect(guest.game.freeSeats).toBe(2);
    expect(guest.playerId).not.toBe(host.playerId);
  });

  it('stores only a digest of each player token, never the token itself', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    const stored = await listTokenHashes(host.game.joinCode);

    expect(stored).toEqual(
      [host.playerToken, guest.playerToken].map((token) =>
        createHash('sha256').update(token).digest('hex'),
      ),
    );
    expect(stored).not.toContain(host.playerToken);
    expect(stored).not.toContain(guest.playerToken);
  });

  it('accepts the code typed in lower case', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.game.joinCode.toLowerCase(), 'Zoe', 'lemur');

    expect(guest.game.players).toHaveLength(2);
  });

  it('plays the round the rules were explained with, and lands on 15 and 15', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);

    await bid(host.game.joinCode, host.playerToken, 30);
    const resolved = await bid(host.game.joinCode, guest.playerToken, 25);

    expect(stashOf(resolved, host.playerId)).toBe(15);
    expect(stashOf(resolved, guest.playerId)).toBe(15);
    expect(resolved.crateBananas).toBe(15);
    expect(resolved.currentRound).toBe(2);
    expect(resolved.lastRound?.outcomes).toHaveLength(2);
  });

  it('busts the highest bidder and cascades, landing on 0, 18 and 12', async () => {
    const host = await hostAGame();
    const second = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    const third = await joinTheGame(host.game.joinCode, 'Sam', 'gibbon');
    await startTheGame(host.game.joinCode, host.playerToken);

    await bid(host.game.joinCode, host.playerToken, 90);
    await bid(host.game.joinCode, second.playerToken, 10);
    const resolved = await bid(host.game.joinCode, third.playerToken, 8);

    expect(stashOf(resolved, host.playerId)).toBe(0);
    expect(stashOf(resolved, second.playerId)).toBe(18);
    expect(stashOf(resolved, third.playerId)).toBe(12);
    expect(resolved.crateBananas).toBe(18);
    expect(resolved.lastRound?.outcomes.find((outcome) => outcome.busted)?.playerId).toBe(
      host.playerId,
    );
  });

  it('resolves a round once when its two last bids arrive at the same moment', async () => {
    const host = await hostAGame();
    const joinCode = host.game.joinCode;
    const guest = await joinTheGame(joinCode, 'Zoe', 'lemur');
    await startTheGame(joinCode, host.playerToken);
    await openConnectionsForConcurrentRequests();
    const firstBidAt = new Date();
    vi.useFakeTimers({ toFake: ['Date'], now: firstBidAt });
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await runLastBidsReadingEachOther(
      async () => await bid(joinCode, host.playerToken, 30),
      async () => {
        vi.setSystemTime(firstBidAt.getTime() + 1_000);
        return await bid(joinCode, guest.playerToken, 25);
      },
    );

    const written = write.mock.calls.map(([line]) => String(line));
    write.mockRestore();
    vi.useRealTimers();
    expect(written.filter((line) => line.includes('"round.is_resolved":true'))).toHaveLength(2);
    const [opening, ...others] = await listRoundOpenings(joinCode);
    expect(others).toEqual([]);
    expect(opening?.nextRoundOpenedAt).toEqual(opening?.resolvedAt);
    const resolved = await readGameView(joinCode);
    expect(resolved.currentRound).toBe(2);
    expect(resolved.crateBananas).toBe(15);
    expect(resolved.players.map((player) => player.stashBananas)).toEqual([15, 15]);
  });

  it('keeps a bid secret from the other players until the round resolves', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);
    await bid(host.game.joinCode, host.playerToken, 30);

    const asGuest = await readGameView(host.game.joinCode, guest.playerToken);
    const asHost = await readGameView(host.game.joinCode, host.playerToken);

    expect(asGuest.players.find((player) => player.id === host.playerId)?.hasBid).toBe(true);
    expect(asGuest.viewerBid).toBeNull();
    expect(asGuest.players.every((player) => !Object.hasOwn(player, 'bid'))).toBe(true);
    expect(asHost.viewerBid).toBe(30);
  });

  it('ends the game when a player reaches the winning score', async () => {
    const host = await hostAGame({ winningScore: 100, maxPlayers: 2 });
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);

    let latest = host.game;
    for (let round = 0; round < 12; round += 1) {
      await bid(host.game.joinCode, host.playerToken, 2);
      latest = await bid(host.game.joinCode, guest.playerToken, 1);
      if (latest.status === 'finished') break;
    }

    expect(latest.status).toBe('finished');
    expect(latest.winnerIds).toEqual([host.playerId]);
  });
});

function byAscendingStatus(left: number, right: number): number {
  return left - right;
}

describe('the refusals a player can hit', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('refuses a code that matches no game', async () => {
    const response = await request('GET', '/api/games/ZZZZ');

    expect(response.status).toBe(404);
    expect(await readError(response)).toBe('game-not-found');
  });

  it('refuses a player arriving at a full table', async () => {
    const host = await hostAGame({ maxPlayers: 2 });
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    const response = await request('POST', `/api/games/${host.game.joinCode}/players`, {
      body: { nickname: 'Sam', avatar: 'gibbon' },
    });

    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('game-full');
  });

  it('seats exactly as many players as the table holds when they all arrive at once', async () => {
    const host = await hostAGame({ maxPlayers: 3 });
    await openConnectionsForConcurrentRequests();

    const arrivals = await Promise.all(
      ['lemur', 'gibbon', 'macaque', 'mandrill'].map((avatar) =>
        request('POST', `/api/games/${host.game.joinCode}/players`, {
          body: { nickname: avatar, avatar },
        }),
      ),
    );

    expect(arrivals.map((response) => response.status).toSorted(byAscendingStatus)).toEqual([
      201, 201, 409, 409,
    ]);
    expect(await listSeatOrders(host.game.joinCode)).toEqual([0, 1, 2]);
  });

  it('seats one of two players who pick the same monkey at the same moment', async () => {
    const host = await hostAGame();
    await openConnectionsForConcurrentRequests();

    const arrivals = await Promise.all(
      ['Zoe', 'Sam'].map((nickname) =>
        request('POST', `/api/games/${host.game.joinCode}/players`, {
          body: { nickname, avatar: 'lemur' },
        }),
      ),
    );

    expect(arrivals.map((response) => response.status).toSorted(byAscendingStatus)).toEqual([
      201, 409,
    ]);
    expect(await listSeatOrders(host.game.joinCode)).toEqual([0, 1]);
  });

  it('refuses a monkey somebody already picked', async () => {
    const host = await hostAGame();

    const response = await request('POST', `/api/games/${host.game.joinCode}/players`, {
      body: { nickname: 'Zoe', avatar: 'chimp' },
    });

    expect(await readError(response)).toBe('avatar-taken');
  });

  it('refuses a player arriving after the game started', async () => {
    const host = await hostAGame();
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);

    const response = await request('POST', `/api/games/${host.game.joinCode}/players`, {
      body: { nickname: 'Sam', avatar: 'gibbon' },
    });

    expect(await readError(response)).toBe('already-started');
  });

  it('never seats a player whose arrival overlaps the host starting the game', async () => {
    const host = await hostAGame();
    const joinCode = host.game.joinCode;
    await joinTheGame(joinCode, 'Zoe', 'lemur');
    await openConnectionsForConcurrentRequests();

    const [arrival, start] = await runWithWritesToTableHeld(
      'game',
      2,
      async () =>
        await Promise.all([
          request('POST', `/api/games/${joinCode}/players`, {
            body: { nickname: 'Sam', avatar: 'gibbon' },
          }),
          request('POST', `/api/games/${joinCode}/start`, { token: host.playerToken }),
        ]),
    );

    const started = await readGameEnvelope(start);
    const isSeatedAtTheStart = started.players.some((player) => player.nickname === 'Sam');
    expect(started.status).toBe('playing');
    expect(arrival.status === 201).toBe(isSeatedAtTheStart);
    expect((await readGameView(joinCode)).players).toHaveLength(started.players.length);
  });

  it('starts the game once when the host taps start twice at the same instant', async () => {
    const host = await hostAGame();
    const joinCode = host.game.joinCode;
    await joinTheGame(joinCode, 'Zoe', 'lemur');
    await openConnectionsForConcurrentRequests();

    const starts = await runWithWritesToTableHeld(
      'game',
      2,
      async () =>
        await Promise.all([
          request('POST', `/api/games/${joinCode}/start`, { token: host.playerToken }),
          request('POST', `/api/games/${joinCode}/start`, { token: host.playerToken }),
        ]),
    );

    expect(starts.map((start) => start.status).toSorted(byAscendingStatus)).toEqual([200, 409]);
    const refused = starts.find((start) => start.status === 409);
    expect(refused === undefined ? null : await readError(refused)).toBe('not-in-lobby');
  });

  it('refuses a start from anybody but the host', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    const response = await request('POST', `/api/games/${host.game.joinCode}/start`, {
      token: guest.playerToken,
    });

    expect(response.status).toBe(403);
    expect(await readError(response)).toBe('not-host');
  });

  it('refuses a start with nobody else at the table', async () => {
    const host = await hostAGame();

    const response = await request('POST', `/api/games/${host.game.joinCode}/start`, {
      token: host.playerToken,
    });

    expect(await readError(response)).toBe('not-enough-players');
  });

  it('refuses a start from somebody holding no token at all', async () => {
    const host = await hostAGame();

    const response = await request('POST', `/api/games/${host.game.joinCode}/start`);

    expect(response.status).toBe(401);
    expect(await readError(response)).toBe('not-a-player');
  });

  it('refuses a second bid in the same round', async () => {
    const host = await hostAGame();
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);
    await bid(host.game.joinCode, host.playerToken, 5);

    const response = await request('POST', `/api/games/${host.game.joinCode}/bids`, {
      token: host.playerToken,
      body: { amount: 7 },
    });

    expect(await readError(response)).toBe('already-bid');
  });

  it('refuses a bid while the game is still in the lobby', async () => {
    const host = await hostAGame();

    const response = await request('POST', `/api/games/${host.game.joinCode}/bids`, {
      token: host.playerToken,
      body: { amount: 5 },
    });

    expect(await readError(response)).toBe('not-playing');
  });

  it('refuses a bid above the maximum before it reaches the game', async () => {
    const host = await hostAGame();
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);

    const response = await request('POST', `/api/games/${host.game.joinCode}/bids`, {
      token: host.playerToken,
      body: { amount: 1_000 },
    });

    expect(response.status).toBe(400);
  });

  it('refuses to resolve a round whose timer has not run out', async () => {
    const host = await hostAGame({ roundTimerSeconds: 60 });
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);

    const response = await request('POST', `/api/games/${host.game.joinCode}/resolve`, {
      token: host.playerToken,
    });

    expect(await readError(response)).toBe('round-still-open');
  });
});

async function playUntilSomebodyWins(
  host: SeatedSnapshot,
  guest: SeatedSnapshot,
): Promise<GameSnapshot> {
  let latest = host.game;
  for (let round = 0; round < 12; round += 1) {
    await bid(host.game.joinCode, host.playerToken, 2);
    latest = await bid(host.game.joinCode, guest.playerToken, 1);
    if (latest.status === 'finished') break;
  }
  return latest;
}

describe('reading a finished game round by round', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('tells nothing about a game where no round has resolved', async () => {
    const host = await hostAGame();

    expect(await readRounds(host.game.joinCode)).toEqual([]);
  });

  it('tells every round that was played, oldest first', async () => {
    const host = await hostAGame({ winningScore: 100, maxPlayers: 2 });
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);
    const finished = await playUntilSomebodyWins(host, guest);

    const rounds = await readRounds(host.game.joinCode);

    expect(finished.status).toBe('finished');
    expect(rounds.map((round) => round.roundNumber)).toEqual(
      rounds.map((round, index) => index + 1),
    );
    expect(rounds).toHaveLength(finished.currentRound - 1);
  });

  it('tells what each player bid in each round and what it did to their stash', async () => {
    const host = await hostAGame({ winningScore: 100, maxPlayers: 2 });
    const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);
    await playUntilSomebodyWins(host, guest);

    const [firstRound] = await readRounds(host.game.joinCode);

    expect(firstRound?.crateBefore).toBe(10);
    expect(firstRound?.outcomes.map((outcome) => [outcome.playerId, outcome.bid])).toEqual([
      [host.playerId, 2],
      [guest.playerId, 1],
    ]);
    expect(
      firstRound?.outcomes.find((outcome) => outcome.playerId === host.playerId),
    ).toMatchObject({ stashBefore: 10, crateWon: 10, tariffPaid: 1, stashAfter: 19 });
  });

  it('refuses a code that matches no game', async () => {
    const response = await request('GET', '/api/games/ZZZZ/rounds');

    expect(response.status).toBe(404);
    expect(await readError(response)).toBe('game-not-found');
  });
});

async function reachTheEnd(): Promise<{
  host: SeatedSnapshot;
  guest: SeatedSnapshot;
  finished: GameSnapshot;
}> {
  const host = await hostAGame({ winningScore: 100, maxPlayers: 2 });
  const guest = await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
  await startTheGame(host.game.joinCode, host.playerToken);
  const finished = await playUntilSomebodyWins(host, guest);
  return { host, guest, finished };
}

describe('playing again with the same group', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('announces a new table on the finished game rather than resetting it', async () => {
    const { host, finished } = await reachTheEnd();

    const announced = await askForARematch(host.game.joinCode, host.playerToken);

    expect(announced.status).toBe('finished');
    expect(announced.rematchJoinCode).not.toBeNull();
    expect(announced.rematchJoinCode).not.toBe(host.game.joinCode);
    expect(await readRounds(host.game.joinCode)).toHaveLength(finished.currentRound - 1);
  });

  it('seats the same group again, with the opening stash and nobody playing yet', async () => {
    const { host } = await reachTheEnd();

    const announced = await askForARematch(host.game.joinCode, host.playerToken);
    const rematch = await readGameView(announced.rematchJoinCode ?? '');

    expect(rematch.status).toBe('lobby');
    expect(rematch.maxPlayers).toBe(2);
    expect(rematch.winningScore).toBe(100);
    expect(rematch.players.map((player) => [player.nickname, player.avatar])).toEqual([
      ['Hugo', 'chimp'],
      ['Zoe', 'lemur'],
    ]);
    expect(rematch.players.map((player) => player.stashBananas)).toEqual([10, 10]);
    expect(rematch.players.map((player) => player.isHost)).toEqual([true, false]);
  });

  it('answers the same table to a host who taps twice', async () => {
    const { host } = await reachTheEnd();

    const first = await askForARematch(host.game.joinCode, host.playerToken);
    const second = await askForARematch(host.game.joinCode, host.playerToken);

    expect(second.rematchJoinCode).toBe(first.rematchJoinCode);
  });

  it('opens one table when the host taps twice at the same instant', async () => {
    const { host } = await reachTheEnd();
    await openConnectionsForConcurrentRequests();
    const gamesBefore = await countGames();

    const answers = await runWithWritesToTableHeld(
      'game',
      2,
      async () =>
        await Promise.all([
          askForARematch(host.game.joinCode, host.playerToken),
          askForARematch(host.game.joinCode, host.playerToken),
        ]),
    );

    expect(await countGames()).toBe(gamesBefore + 1);
    expect(answers[1].rematchJoinCode).toBe(answers[0].rematchJoinCode);
  });

  it('hands each phone its own seat, in exchange for the token it already held', async () => {
    const { host, guest } = await reachTheEnd();
    await askForARematch(host.game.joinCode, host.playerToken);

    const hostSeat = await claimMySeat(host.game.joinCode, host.playerToken);
    const guestSeat = await claimMySeat(host.game.joinCode, guest.playerToken);

    expect(hostSeat.playerId).not.toBe(guestSeat.playerId);
    expect(hostSeat.playerToken).not.toBe(guestSeat.playerToken);
    expect(hostSeat.playerToken).not.toBe(host.playerToken);
    expect(hostSeat.game.viewerId).toBe(hostSeat.playerId);
    expect(hostSeat.game.players.find((player) => player.id === hostSeat.playerId)?.avatar).toBe(
      'chimp',
    );
    expect(guestSeat.game.players.find((player) => player.id === guestSeat.playerId)?.avatar).toBe(
      'lemur',
    );
  });

  it('never puts anybody token in what every phone receives', async () => {
    const { host } = await reachTheEnd();

    const announced = await askForARematch(host.game.joinCode, host.playerToken);
    const rematch = await readGameView(announced.rematchJoinCode ?? '');

    expect(JSON.stringify(announced)).not.toContain(host.playerToken);
    expect(rematch.players.every((player) => !Object.hasOwn(player, 'playerToken'))).toBe(true);
  });

  it('lets the group play the rematch through', async () => {
    const { host, guest } = await reachTheEnd();
    const announced = await askForARematch(host.game.joinCode, host.playerToken);
    const hostSeat = await claimMySeat(host.game.joinCode, host.playerToken);
    const guestSeat = await claimMySeat(host.game.joinCode, guest.playerToken);
    const rematchCode = announced.rematchJoinCode ?? '';

    await startTheGame(rematchCode, hostSeat.playerToken);
    await bid(rematchCode, hostSeat.playerToken, 4);
    const afterARound = await bid(rematchCode, guestSeat.playerToken, 1);

    expect(afterARound.status).toBe('playing');
    expect(afterARound.lastRound?.roundNumber).toBe(1);
    expect(stashOf(afterARound, hostSeat.playerId)).toBe(17);
  });

  it('refuses a rematch of a game that is not over', async () => {
    const host = await hostAGame();
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    const response = await request('POST', `/api/games/${host.game.joinCode}/rematch`, {
      token: host.playerToken,
    });

    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('not-finished');
  });

  it('refuses a rematch asked for by anybody but the host', async () => {
    const { host, guest } = await reachTheEnd();

    const response = await request('POST', `/api/games/${host.game.joinCode}/rematch`, {
      token: guest.playerToken,
    });

    expect(response.status).toBe(403);
    expect(await readError(response)).toBe('not-host');
  });

  it('refuses a seat claim while no rematch has been announced', async () => {
    const { host } = await reachTheEnd();

    const response = await request('POST', `/api/games/${host.game.joinCode}/seat`, {
      token: host.playerToken,
    });

    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('no-rematch');
  });

  it('refuses a seat claim from somebody who never sat at the finished table', async () => {
    const { host } = await reachTheEnd();
    await askForARematch(host.game.joinCode, host.playerToken);

    const response = await request('POST', `/api/games/${host.game.joinCode}/seat`, {
      token: 'a-token-nobody-was-given',
    });

    expect(response.status).toBe(401);
    expect(await readError(response)).toBe('not-a-player');
  });
});

describe('handing out join codes', () => {
  const SAME_CODE = 'AAAA';

  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.mocked(buildJoinCode).mockReset();
  });

  function drawTheSameCodeFor(codes: number): void {
    for (let index = 0; index < codes; index += 1) {
      vi.mocked(buildJoinCode).mockReturnValueOnce(SAME_CODE);
    }
  }

  it('gives two games created at the same instant two different codes', async () => {
    drawTheSameCodeFor(2);
    await openConnectionsForConcurrentRequests();

    const hosts = await runWithWritesToTableHeld(
      'game',
      2,
      async () => await Promise.all([hostAGame(), hostAGame({ avatar: 'lemur' })]),
    );

    expect(hosts[0].game.joinCode).not.toBe(hosts[1].game.joinCode);
    expect(await countGames()).toBe(2);
    expect(new Set(await listJoinCodesOfUnfinishedGames()).size).toBe(2);
  });

  it('hands the code of a finished game to the next game that draws it', async () => {
    drawTheSameCodeFor(1);
    const { host } = await reachTheEnd();
    drawTheSameCodeFor(1);

    const next = await hostAGame();

    expect(next.game.joinCode).toBe(host.game.joinCode);
  });

  it('announces a rematch that drew the finished game code to the finished table', async () => {
    drawTheSameCodeFor(1);
    const { host, guest } = await reachTheEnd();
    drawTheSameCodeFor(1);

    const announced = await askForARematch(host.game.joinCode, host.playerToken);

    expect(announced.joinCode).toBe(host.game.joinCode);
    expect(announced.status).toBe('finished');
    expect(announced.rematchJoinCode).not.toBe(host.game.joinCode);
    const guestSeat = await claimMySeat(host.game.joinCode, guest.playerToken);
    expect(guestSeat.game.joinCode).toBe(announced.rematchJoinCode);
    expect(guestSeat.game.status).toBe('lobby');
  });

  it('keeps a finished game once its code goes to the next game that draws it', async () => {
    drawTheSameCodeFor(1);
    await reachTheEnd();
    drawTheSameCodeFor(1);

    await hostAGame();

    expect(await countGames()).toBe(2);
  });

  it('never hands out the code of a game still being played', async () => {
    drawTheSameCodeFor(1);
    const first = await hostAGame();
    drawTheSameCodeFor(1);

    const second = await hostAGame();

    expect(second.game.joinCode).not.toBe(first.game.joinCode);
  });
});

describe('the live channel', () => {
  const delivered: string[] = [];

  beforeEach(async () => {
    await truncateAllTables();
    delivered.length = 0;
  });

  afterEach(() => {
    useConnectionPoster({ postToConnection: () => Promise.resolve(undefined) });
  });

  it('pushes the game a write answers to every phone connected to that game', async () => {
    const host = await hostAGame();
    const elsewhere = await hostAGame();
    const connections = [
      { connectionId: 'phone-1', code: host.game.joinCode },
      { connectionId: 'phone-2', code: host.game.joinCode },
      { connectionId: 'phone-elsewhere', code: elsewhere.game.joinCode },
    ];
    for (const { connectionId, code } of connections) {
      await buildSocketReply({
        requestContext: { connectionId, routeKey: '$connect' },
        queryStringParameters: { code },
      });
    }
    const messages: { readonly connectionId: string; readonly data: string }[] = [];
    useConnectionPoster({
      postToConnection: ({ ConnectionId, Data }) => {
        messages.push({ connectionId: ConnectionId, data: Data });
        return Promise.resolve(undefined);
      },
    });

    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    const stored = await readGameView(host.game.joinCode);
    expect(messages.map((message) => message.connectionId).toSorted()).toEqual([
      'phone-1',
      'phone-2',
    ]);
    for (const message of messages) {
      expect(broadcastSchema.parse(JSON.parse(message.data))).toEqual({
        kind: 'game',
        game: stored,
      });
    }
  });

  it('forgets a phone that has gone away, and still pushes to the others', async () => {
    const host = await hostAGame();
    for (const connectionId of ['phone-gone', 'phone-here']) {
      await buildSocketReply({
        requestContext: { connectionId, routeKey: '$connect' },
        queryStringParameters: { code: host.game.joinCode },
      });
    }
    useConnectionPoster({
      postToConnection: ({ ConnectionId }) => {
        if (ConnectionId === 'phone-gone') {
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- API Gateway rejects a gone connection with this plain metadata object, not an Error
          return Promise.reject({ $metadata: { httpStatusCode: GONE_STATUS_CODE } });
        }
        delivered.push(ConnectionId);
        return Promise.resolve(undefined);
      },
    });

    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');

    expect(delivered).toEqual(['phone-here']);
    expect(await listConnectionIds()).toEqual(['phone-here']);
  });
});

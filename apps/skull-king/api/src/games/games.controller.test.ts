import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { suggestAvatar } from '@domain/pirate-avatar.core';
import { NO_BONUS } from '@domain/scoring.core';
import {
  abortCommitsUpdatingColumn,
  countRows,
  holdGameRow,
  holdWritesToTable,
  readRows,
  runWritersWhileHeld,
  truncateAllTables,
} from '../../../test/database-utils';
import {
  createAGame,
  entryOf,
  gameViewSchema,
  movePhase,
  readError,
  readGameEnvelope,
  reachRound,
  readGameView,
  request,
  seatId,
  TABLE_OF_FOUR,
  writeEntry,
} from '../../../test/game-utils';
import { GONE_STATUS_CODE } from '../realtime/broadcast.adapter';
import { useConnectionPoster } from '../realtime/connection-poster.setup';
import { insertGameUnlessCodeTaken, runInOneTransaction } from './games.repository';
import { buildSocketReply } from '../realtime/realtime.service';
import { answerSocketEvent } from '../main.websocket';

const broadcastSchema = z.object({ kind: z.literal('game'), game: gameViewSchema });

const UNKNOWN_PLAYER_ID = '0f8fad5b-d9cb-469f-a165-70867728950e';

// @FollowsBlueprint test-back-e2e-whole-game
describe('a game of Skull King, end to end', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('creates a game in round one, bidding, with the players seated in order', async () => {
    const response = await request('POST', '/api/games', { players: TABLE_OF_FOUR });
    const game = await readGameEnvelope(response);

    expect(response.status).toBe(201);
    expect(game.joinCode).toMatch(/^[A-HJ-NP-Z]{4}$/u);
    expect(game.phase).toBe('bidding');
    expect(game.currentRound).toBe(1);
    expect(game.players.map((player) => [player.seat, player.name, player.icon])).toEqual([
      [0, 'Hugo', 'skull'],
      [1, 'Léa', 'bird'],
      [2, 'Max', 'anchor'],
      [3, 'Inès', 'crown'],
    ]);
  });

  it('reads the view by its code in any case, with defaults for every unwritten cell', async () => {
    const created = await createAGame();
    const game = await readGameView(created.joinCode.toLowerCase());

    expect(game.rounds).toHaveLength(1);
    expect(game.rounds[0]?.cardCount).toBe(1);
    expect(game.rounds[0]?.isKrakenPlayed).toBe(false);
    expect(game.rounds[0]?.entries).toEqual(
      created.players.map((player) => ({
        playerId: player.id,
        bid: 0,
        bidAdjustment: 0,
        rascalBet: 0,
        isMissed: false,
        tricks: null,
        bonuses: NO_BONUS,
      })),
    );
  });

  it('refuses an unknown code', async () => {
    const response = await request('GET', '/api/games/ZZZZ');

    expect(response.status).toBe(404);
    expect(await readError(response)).toBe('game-not-found');
  });

  it('refuses a table of one, with the out of range code', async () => {
    const alone = await request('POST', '/api/games', { players: TABLE_OF_FOUR.slice(0, 1) });

    expect(alone.status).toBe(400);
    expect(await readError(alone)).toBe('value-out-of-range');
  });

  it.each([
    { hasExpansion: false, deck: 70 },
    { hasExpansion: true, deck: 93 },
  ])(
    'seats one player per card of a deck of $deck, and refuses one more',
    async ({ hasExpansion, deck }) => {
      const [hugo] = TABLE_OF_FOUR;
      const full = await createAGame(
        Array.from({ length: deck }, () => hugo),
        { hasExpansion },
      );
      const crowd = await request('POST', '/api/games', {
        players: Array.from({ length: deck + 1 }, () => hugo),
        hasExpansion,
      });

      expect(full.players).toHaveLength(deck);
      expect(full.rounds[0]?.cardCount).toBe(1);
      expect(crowd.status).toBe(400);
      expect(await readError(crowd)).toBe('value-out-of-range');
    },
  );

  it('keeps the expansion a game was created with, whatever a later write asks', async () => {
    const created = await createAGame(TABLE_OF_FOUR, { hasExpansion: true });
    const without = await createAGame();
    const path = `/api/games/${created.joinCode}`;
    const hugo = seatId(created, 0);

    const attempts = await Promise.all([
      request('PUT', `${path}/phase`, { round: 1, phase: 'scoring', hasExpansion: false }),
      request('PUT', `${path}/rounds/1`, { isKrakenPlayed: true, hasExpansion: false }),
      request('PATCH', `${path}/players/${hugo}`, { name: 'Anna', hasExpansion: false }),
      writeEntry(created.joinCode, 1, hugo, { bid: 1, hasExpansion: false }),
    ]);
    const moved = await reachRound(created, 2, 'bidding');

    expect(attempts.map((attempt) => attempt.status)).toEqual([400, 400, 400, 400]);
    expect([created.hasExpansion, moved.hasExpansion]).toEqual([true, true]);
    expect((await readGameView(created.joinCode)).hasExpansion).toBe(true);
    expect((await readGameView(without.joinCode)).hasExpansion).toBe(false);
  });

  it('reads a game stored before the expansion as one without it', async () => {
    const created = await createAGame(TABLE_OF_FOUR, { hasExpansion: true });
    await readRows('UPDATE game SET has_expansion = NULL WHERE join_code = $1', [created.joinCode]);

    expect((await readGameView(created.joinCode)).hasExpansion).toBe(false);
  });

  it.each([true, false])(
    'says on the wide event of a creation whether the game has the expansion: %s',
    async (hasExpansion) => {
      const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
      try {
        await createAGame(TABLE_OF_FOUR, { hasExpansion });
        const events = write.mock.calls.map(([line]): unknown => JSON.parse(String(line)));

        expect(events).toContainEqual(
          expect.objectContaining({ 'game.players': 4, 'game.has_expansion': hasExpansion }),
        );
      } finally {
        write.mockRestore();
      }
    },
  );

  it('takes the four cards of the expansion and a seventh pirate only in a game that has it', async () => {
    const withExpansion = await createAGame(TABLE_OF_FOUR, { hasExpansion: true });
    const without = await createAGame();
    const counts = {
      expansionEight: 4,
      expansionSeven: 4,
      firstMateCaptured: 1,
      seaMonsterByDavyJones: 3,
      pirateBySkullKing: 7,
    };

    const taken = await readGameEnvelope(
      await writeEntry(withExpansion.joinCode, 1, seatId(withExpansion, 0), {
        bonuses: counts,
        seenBonuses: NO_BONUS,
      }),
    );
    for (const [kind, count] of Object.entries(counts)) {
      const refused = await writeEntry(without.joinCode, 1, seatId(without, 0), {
        bonuses: { [kind]: count },
        seenBonuses: { [kind]: 0 },
      });
      expect(refused.status).toBe(400);
      expect(await readError(refused)).toBe('value-out-of-range');
    }

    expect(entryOf(taken, 1, seatId(withExpansion, 0)).bonuses).toEqual({ ...NO_BONUS, ...counts });
    const untouched = await readGameView(without.joinCode);
    expect(entryOf(untouched, 1, seatId(without, 0)).bonuses).toEqual(NO_BONUS);
  });

  it('refuses a card written without the count its author saw', async () => {
    const created = await createAGame();
    const hugo = seatId(created, 0);

    const blind = await writeEntry(created.joinCode, 1, hugo, { bonuses: { loot: 1 } });
    const blindClear = await writeEntry(created.joinCode, 1, hugo, { bonuses: null });

    expect([blind.status, blindClear.status]).toEqual([400, 400]);
    expect(await readError(blind)).toBe('value-out-of-range');
    expect(await readError(blindClear)).toBe('value-out-of-range');
  });

  it('refuses a cell written without the value its author saw', async () => {
    const created = await createAGame();
    const hugo = seatId(created, 0);

    for (const change of [{ bid: 1 }, { isMissed: true }, { tricks: 1 }, { rascalBet: 10 }]) {
      const blind = await writeEntry(created.joinCode, 1, hugo, { ...change, seen: {} });
      expect(blind.status).toBe(400);
      expect(await readError(blind)).toBe('value-out-of-range');
    }
  });

  it('keeps two writes to different cells of the same round', async () => {
    const created = await createAGame();
    await reachRound(created, 3, 'bidding');
    const hugo = seatId(created, 0);
    const lea = seatId(created, 1);

    await Promise.all([
      writeEntry(created.joinCode, 3, hugo, { bid: 2 }),
      writeEntry(created.joinCode, 3, lea, { bid: 1 }),
      writeEntry(created.joinCode, 3, hugo, { bonuses: { loot: 1 }, seenBonuses: { loot: 0 } }),
    ]);
    const game = await readGameView(created.joinCode);

    expect(entryOf(game, 3, hugo)).toEqual({
      playerId: hugo,
      bid: 2,
      bidAdjustment: 0,
      rascalBet: 0,
      isMissed: false,
      tricks: null,
      bonuses: { ...NO_BONUS, loot: 1 },
    });
    expect(entryOf(game, 3, lea).bid).toBe(1);
  });

  it('answers each entry write with the fresh view, and clears a value written as null', async () => {
    const created = await createAGame();
    await reachRound(created, 2, 'bidding');
    const max = seatId(created, 2);

    const written = await readGameEnvelope(
      await writeEntry(created.joinCode, 2, max, {
        bid: 1,
        isMissed: true,
        tricks: 2,
        bonuses: { standardFourteen: 3, skullKingByMermaid: 1 },
        seenBonuses: { standardFourteen: 0, skullKingByMermaid: 0 },
      }),
    );
    const cleared = await readGameEnvelope(
      await writeEntry(created.joinCode, 2, max, {
        isMissed: false,
        tricks: null,
        seen: { bid: 1, bidAdjustment: 0, isMissed: true, tricks: 2 },
        bonuses: null,
        seenBonuses: { ...NO_BONUS, standardFourteen: 3, skullKingByMermaid: 1 },
      }),
    );

    expect(entryOf(written, 2, max)).toEqual({
      playerId: max,
      bid: 1,
      bidAdjustment: 0,
      rascalBet: 0,
      isMissed: true,
      tricks: 2,
      bonuses: { ...NO_BONUS, standardFourteen: 3, skullKingByMermaid: 1 },
    });
    expect(entryOf(cleared, 2, max)).toEqual({
      playerId: max,
      bid: 1,
      bidAdjustment: 0,
      rascalBet: 0,
      isMissed: false,
      tricks: null,
      bonuses: NO_BONUS,
    });
  });

  it('corrects an entry of an earlier round', async () => {
    const created = await createAGame();
    await reachRound(created, 4, 'bidding');
    const ines = seatId(created, 3);

    const game = await readGameEnvelope(await writeEntry(created.joinCode, 1, ines, { bid: 0 }));

    expect(entryOf(game, 1, ines).bid).toBe(0);
  });

  it('refuses an entry for a round the table has not reached', async () => {
    const created = await createAGame();

    const response = await writeEntry(created.joinCode, 2, seatId(created, 0), { bid: 1 });

    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('round-not-played');
  });

  it('refuses a bid or tricks above the cards dealt', async () => {
    const created = await createAGame();
    await reachRound(created, 2, 'bidding');

    const bid = await writeEntry(created.joinCode, 2, seatId(created, 0), { bid: 3 });
    const tricks = await writeEntry(created.joinCode, 2, seatId(created, 0), { tricks: 3 });
    const bonus = await writeEntry(created.joinCode, 2, seatId(created, 0), {
      bonuses: { blackFourteen: 2 },
      seenBonuses: { blackFourteen: 0 },
    });

    expect(bid.status).toBe(400);
    expect(await readError(bid)).toBe('value-out-of-range');
    expect(await readError(tricks)).toBe('value-out-of-range');
    expect(await readError(bonus)).toBe('value-out-of-range');
  });

  it('refuses an entry for a player of another game', async () => {
    const created = await createAGame();

    const response = await writeEntry(created.joinCode, 1, UNKNOWN_PLAYER_ID, { bid: 1 });

    expect(response.status).toBe(404);
    expect(await readError(response)).toBe('player-not-found');
  });

  it('records the kraken for a played round, and refuses it for a later one', async () => {
    const created = await createAGame();

    const played = await readGameEnvelope(
      await request('PUT', `/api/games/${created.joinCode}/rounds/1`, { isKrakenPlayed: true }),
    );
    const later = await request('PUT', `/api/games/${created.joinCode}/rounds/2`, {
      isKrakenPlayed: true,
    });

    expect(played.rounds[0]?.isKrakenPlayed).toBe(true);
    expect(later.status).toBe(409);
    expect(await readError(later)).toBe('round-not-played');
  });

  it('moves the phase idempotently, so two phones pressing play land on the same state', async () => {
    const created = await createAGame();

    await reachRound(created, 1, 'scoring');

    const [first, second] = await Promise.all([
      movePhase(created.joinCode, 2, 'bidding'),
      movePhase(created.joinCode, 2, 'bidding'),
    ]);
    const game = await readGameView(created.joinCode);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(game.currentRound).toBe(2);
    expect(game.phase).toBe('bidding');
    expect(game.rounds.map((round) => round.number)).toEqual([1, 2]);
  });

  it('finishes the game after the last round, and refuses to finish it earlier', async () => {
    const created = await createAGame();

    await reachRound(created, 10, 'scoring');

    const early = await movePhase(created.joinCode, 9, 'finished');
    const finished = await readGameEnvelope(await movePhase(created.joinCode, 10, 'finished'));

    expect(early.status).toBe(400);
    expect(await readError(early)).toBe('value-out-of-range');
    expect(finished.phase).toBe('finished');
    expect(finished.rounds).toHaveLength(10);
  });

  it('refuses to score a round while a bid was cleared', async () => {
    const created = await createAGame();
    await writeEntry(created.joinCode, 1, seatId(created, 0), { bid: null });

    const response = await movePhase(created.joinCode, 1, 'scoring');

    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('bids-missing');
    expect((await readGameView(created.joinCode)).phase).toBe('bidding');
  });

  it('refuses the next round while the tricks do not balance, and lets the table go back', async () => {
    const created = await createAGame();
    for (const player of created.players) {
      await writeEntry(created.joinCode, 1, player.id, { bid: 0 });
    }
    await movePhase(created.joinCode, 1, 'scoring');

    const forward = await movePhase(created.joinCode, 2, 'bidding');
    const back = await movePhase(created.joinCode, 1, 'bidding');

    expect(forward.status).toBe(409);
    expect(await readError(forward)).toBe('tricks-unbalanced');
    expect(back.status).toBe(200);
  });

  it('stores a bid marked missed at once, and keeps the round open until its tricks are in', async () => {
    const created = await createAGame();
    const scoring = await reachRound(created, 1, 'scoring');
    const hugo = seatId(scoring, 0);
    const madeBid = entryOf(scoring, 1, hugo).bid ?? 0;

    const marked = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, { isMissed: true }),
    );
    const reread = await readGameView(created.joinCode);
    const blocked = await movePhase(created.joinCode, 2, 'bidding');
    const madeAgain = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, {
        isMissed: false,
        tricks: null,
        seen: { bid: madeBid, bidAdjustment: 0, isMissed: true, tricks: null },
      }),
    );
    const opened = await movePhase(created.joinCode, 2, 'bidding');

    expect(entryOf(marked, 1, hugo)).toMatchObject({ isMissed: true, tricks: null });
    expect(entryOf(reread, 1, hugo).isMissed).toBe(true);
    expect(blocked.status).toBe(409);
    expect(await readError(blocked)).toBe('tricks-unbalanced');
    expect(entryOf(madeAgain, 1, hugo)).toMatchObject({ bid: madeBid, isMissed: false });
    expect(opened.status).toBe(200);
  });

  it('expects one trick fewer for the kraken and for a white whale discard', async () => {
    const created = await createAGame();
    for (const player of created.players) {
      await writeEntry(created.joinCode, 1, player.id, { bid: 0 });
    }
    await movePhase(created.joinCode, 1, 'scoring');
    await request('PUT', `/api/games/${created.joinCode}/rounds/1`, { isKrakenPlayed: true });
    const second = await readGameEnvelope(await movePhase(created.joinCode, 2, 'bidding'));
    for (const player of second.players) {
      await writeEntry(created.joinCode, 2, player.id, { bid: player.seat === 0 ? 1 : 0 });
    }
    await movePhase(created.joinCode, 2, 'scoring');

    const unbalanced = await movePhase(created.joinCode, 3, 'bidding');
    const discarded = await readGameEnvelope(
      await request('PUT', `/api/games/${created.joinCode}/rounds/2`, {
        isWhiteWhaleDiscard: true,
      }),
    );
    const third = await movePhase(created.joinCode, 3, 'bidding');

    expect(await readError(unbalanced)).toBe('tricks-unbalanced');
    expect(discarded.rounds[1]).toMatchObject({ isKrakenPlayed: false, isWhiteWhaleDiscard: true });
    expect(discarded.rounds[0]).toMatchObject({ isKrakenPlayed: true, isWhiteWhaleDiscard: false });
    expect(third.status).toBe(200);
  });

  it('refuses to finish while a corrected earlier round no longer balances', async () => {
    const created = await createAGame();
    const lastRound = await reachRound(created, 10, 'scoring');
    await writeEntry(created.joinCode, 3, seatId(lastRound, 1), { isMissed: true, tricks: 2 });

    const response = await movePhase(created.joinCode, 10, 'finished');

    expect(response.status).toBe(409);
    expect(await readError(response)).toBe('tricks-unbalanced');
  });

  it('refuses a round write that changes nothing', async () => {
    const created = await createAGame();

    const response = await request('PUT', `/api/games/${created.joinCode}/rounds/1`, {});

    expect(response.status).toBe(400);
    expect(await readError(response)).toBe('value-out-of-range');
  });

  it('moves a bid with Harry the Giant, for one player of the round only', async () => {
    const created = await createAGame();
    const hugo = seatId(created, 0);
    const lea = seatId(created, 1);
    for (const player of created.players) {
      await writeEntry(created.joinCode, 1, player.id, { bid: 0 });
    }
    await movePhase(created.joinCode, 1, 'scoring');

    const unbalanced = await movePhase(created.joinCode, 2, 'bidding');
    const moved = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, { bidAdjustment: 1 }),
    );
    const second = await writeEntry(created.joinCode, 1, lea, { bidAdjustment: -1 });
    const balanced = await movePhase(created.joinCode, 2, 'bidding');
    const takenBack = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, {
        bidAdjustment: null,
        seen: { bidAdjustment: 1, isMissed: false },
      }),
    );

    expect(await readError(unbalanced)).toBe('tricks-unbalanced');
    expect(entryOf(moved, 1, hugo).bidAdjustment).toBe(1);
    expect(second.status).toBe(400);
    expect(await readError(second)).toBe('value-out-of-range');
    expect(balanced.status).toBe(200);
    expect(entryOf(takenBack, 1, hugo).bidAdjustment).toBe(0);
  });

  it('records one Rascal of Roatan bet per round, and refuses a second', async () => {
    const created = await createAGame();
    const hugo = seatId(created, 0);
    const lea = seatId(created, 1);

    const bet = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, { bid: 1, rascalBet: 20 }),
    );
    const raised = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, { rascalBet: 10, seen: { rascalBet: 20 } }),
    );
    const second = await writeEntry(created.joinCode, 1, lea, { rascalBet: 10 });
    const storedAfterRefusal = await readGameView(created.joinCode);
    const outOfRange = await writeEntry(created.joinCode, 1, lea, { rascalBet: 15 });
    const takenBack = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, hugo, { rascalBet: null, seen: { rascalBet: 10 } }),
    );
    const leaBets = await writeEntry(created.joinCode, 1, lea, { rascalBet: 20 });

    expect(entryOf(bet, 1, hugo)).toMatchObject({ bid: 1, rascalBet: 20 });
    expect(entryOf(raised, 1, hugo).rascalBet).toBe(10);
    expect(second.status).toBe(400);
    expect(await readError(second)).toBe('value-out-of-range');
    expect([
      entryOf(storedAfterRefusal, 1, hugo).rascalBet,
      entryOf(storedAfterRefusal, 1, lea).rascalBet,
    ]).toEqual([10, 0]);
    expect(await readError(outOfRange)).toBe('value-out-of-range');
    expect(entryOf(takenBack, 1, hugo).rascalBet).toBe(0);
    expect(leaBets.status).toBe(200);
  });

  it('changes a player’s name and mark', async () => {
    const created = await createAGame();
    const lea = seatId(created, 1);

    const game = await readGameEnvelope(
      await request('PATCH', `/api/games/${created.joinCode}/players/${lea}`, {
        name: ' Léane ',
        color: 'sky',
        seen: { name: 'Léa', color: 'ice' },
      }),
    );

    expect(game.players[1]).toEqual({
      id: lea,
      seat: 1,
      name: 'Léane',
      icon: 'bird',
      color: 'sky',
      avatar: suggestAvatar(1),
      accountId: null,
    });
  });

  it('dresses a seat created without a pirate as the pirate its seat suggests', async () => {
    const created = await createAGame();

    expect(created.players.map((player) => player.avatar)).toEqual(
      created.players.map((player) => suggestAvatar(player.seat)),
    );
  });

  it('keeps the pirate a seat was created with', async () => {
    const [hugo, ...others] = TABLE_OF_FOUR;
    const captain = { ...suggestAvatar(6), companion: 'parrot' } as const;

    const created = await createAGame([{ ...hugo, avatar: captain }, ...others]);

    expect(created.players[0]?.avatar).toEqual(captain);
  });

  it('changes a player’s pirate as a write that bumps the revision', async () => {
    const created = await createAGame();
    const lea = seatId(created, 1);
    const pirate = { ...suggestAvatar(1), headwear: 'tricorne', scar: 'eye' } as const;

    const game = await readGameEnvelope(
      await request('PATCH', `/api/games/${created.joinCode}/players/${lea}`, {
        avatar: pirate,
        seen: { avatar: suggestAvatar(1) },
      }),
    );

    expect(game.players[1]?.avatar).toEqual(pirate);
    expect(game.revision).toBe(created.revision + 1);
    expect((await readGameView(created.joinCode)).players[1]?.avatar).toEqual(pirate);
  });

  it('refuses a player field written without the one its author saw', async () => {
    const created = await createAGame();
    const path = `/api/games/${created.joinCode}/players/${seatId(created, 1)}`;

    const blind = await request('PATCH', path, { name: 'Anna', seen: { color: 'ice' } });

    expect(blind.status).toBe(400);
    expect(await readError(blind)).toBe('value-out-of-range');
  });

  it('refuses to change a player who is not at the table', async () => {
    const created = await createAGame();

    const response = await request(
      'PATCH',
      `/api/games/${created.joinCode}/players/${UNKNOWN_PLAYER_ID}`,
      { name: 'Ghost' },
    );

    expect(response.status).toBe(404);
    expect(await readError(response)).toBe('player-not-found');
  });

  it('starts a rematch with the same players, marks and pirates, once however many phones ask', async () => {
    const created = await createAGame();
    await reachRound(created, 10, 'finished');

    const response = await request('POST', `/api/games/${created.joinCode}/rematch`);
    const rematch = await readGameEnvelope(response);
    const again = await readGameEnvelope(
      await request('POST', `/api/games/${created.joinCode}/rematch`),
    );

    expect(response.status).toBe(201);
    expect(rematch.joinCode).not.toBe(created.joinCode);
    expect(rematch.phase).toBe('bidding');
    expect(rematch.currentRound).toBe(1);
    expect(
      rematch.players.map(({ seat, name, icon, color, avatar }) => ({
        seat,
        name,
        icon,
        color,
        avatar,
      })),
    ).toEqual(
      created.players.map(({ seat, name, icon, color, avatar }) => ({
        seat,
        name,
        icon,
        color,
        avatar,
      })),
    );
    expect(again.joinCode).toBe(rematch.joinCode);
    expect(rematch.rematchJoinCode).toBeNull();
    const finished = await readGameView(created.joinCode);
    expect(finished.phase).toBe('finished');
    expect(finished.rematchJoinCode).toBe(rematch.joinCode);
  });

  it.each([true, false])(
    'starts a rematch with the expansion of the game it follows: %s',
    async (hasExpansion) => {
      const created = await createAGame(TABLE_OF_FOUR, { hasExpansion });

      const rematch = await readGameEnvelope(
        await request('POST', `/api/games/${created.joinCode}/rematch`),
      );

      expect(rematch.joinCode).not.toBe(created.joinCode);
      expect(rematch.hasExpansion).toBe(hasExpansion);
    },
  );

  it('keeps a finished game for ever, with no route that deletes it', async () => {
    const created = await createAGame();
    await reachRound(created, 10, 'finished');

    const deletion = await request('DELETE', `/api/games/${created.joinCode}`);

    expect(deletion.status).toBe(404);
    expect(await countRows('SELECT count(*) FROM game', [])).toBe(1);
    expect(await countRows('SELECT count(*) FROM player', [])).toBe(4);
  });

  it('still opens a finished game by its code, since a code is never released', async () => {
    const created = await createAGame();
    await reachRound(created, 10, 'finished');

    const finished = await readGameView(created.joinCode);

    expect(finished.phase).toBe('finished');
    expect(
      await countRows('SELECT count(*) FROM join_code_claim WHERE join_code = $1', [
        created.joinCode,
      ]),
    ).toBe(1);
  });

  it('answers each write with a higher revision that holds every earlier write', async () => {
    const created = await createAGame();
    const [hugo, lea] = [seatId(created, 0), seatId(created, 1)];

    const first = await readGameEnvelope(await writeEntry(created.joinCode, 1, hugo, { bid: 1 }));
    const second = await readGameEnvelope(await writeEntry(created.joinCode, 1, lea, { bid: 0 }));
    const stored = await readGameView(created.joinCode);

    expect(second.revision).toBeGreaterThan(first.revision);
    expect([entryOf(second, 1, hugo).bid, entryOf(second, 1, lea).bid]).toEqual([1, 0]);
    expect(stored.revision).toBe(second.revision);
    expect(stored.revision).toBeGreaterThan(first.revision);
    expect([entryOf(stored, 1, hugo).bid, entryOf(stored, 1, lea).bid]).toEqual([1, 0]);
  });

  it('lands a write the database aborts seven times', async () => {
    const created = await createAGame();
    const conflict = await abortCommitsUpdatingColumn('game', 'revision', 7);

    try {
      const response = await writeEntry(created.joinCode, 1, seatId(created, 0), { bid: 1 });

      expect(response.status).toBe(200);
      expect(await conflict.countCommitsSeen()).toBe(8);
      expect(entryOf(await readGameView(created.joinCode), 1, seatId(created, 0)).bid).toBe(1);
    } finally {
      await conflict.remove();
    }
  });

  it('records the rematch when the database aborts its first commit, rather than failing', async () => {
    const created = await createAGame();
    const conflict = await abortCommitsUpdatingColumn('game', 'rematch_join_code', 1);

    try {
      const response = await request('POST', `/api/games/${created.joinCode}/rematch`);
      const rematch = await readGameEnvelope(response);

      expect(await conflict.countCommitsSeen()).toBe(2);
      expect(response.status).toBe(201);
      expect((await readGameView(created.joinCode)).rematchJoinCode).toBe(rematch.joinCode);
    } finally {
      await conflict.remove();
    }
  });
});

describe('two phones writing one game at the same instant', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('gives a join code to one of two games claiming it at once, and nothing to the other', async () => {
    const seated = TABLE_OF_FOUR.map((player, seat) => ({
      seat,
      name: player.name,
      icon: 'skull' as const,
      color: 'gold' as const,
    }));
    const claim = async () =>
      await runInOneTransaction(
        async (executor) =>
          await insertGameUnlessCodeTaken(executor, {
            joinCode: 'BRIG',
            phase: 'bidding',
            currentRound: 1,
            hasExpansion: false,
            players: seated,
            now: new Date(),
          }),
      );

    const games = await runWritersWhileHeld(holdWritesToTable('join_code_claim'), claim, claim);

    expect(games.filter((game) => game === null)).toHaveLength(1);
    expect(games.map((game) => game?.joinCode).filter((code) => code !== undefined)).toEqual([
      'BRIG',
    ]);
    expect(
      await countRows('SELECT count(*) FROM join_code_claim WHERE join_code = $1', ['BRIG']),
    ).toBe(1);
    expect(await countRows('SELECT count(*) FROM game WHERE join_code = $1', ['BRIG'])).toBe(1);
    expect(await countRows('SELECT count(*) FROM player', [])).toBe(4);
  });

  it('gives Harry the Giant to the first of two players asking for it at once', async () => {
    const created = await createAGame();
    const [hugo, lea] = [seatId(created, 0), seatId(created, 1)];

    const [first, second] = await runWritersWhileHeld(
      holdGameRow(created.joinCode),
      async () => await writeEntry(created.joinCode, 1, hugo, { bidAdjustment: 1 }),
      async () => await writeEntry(created.joinCode, 1, lea, { bidAdjustment: -1 }),
    );
    const game = await readGameView(created.joinCode);

    expect(first.status).toBe(200);
    expect(second.status).toBe(400);
    expect(await readError(second)).toBe('value-out-of-range');
    expect(entryOf(game, 1, hugo).bidAdjustment).toBe(1);
    expect(entryOf(game, 1, lea).bidAdjustment).toBe(0);
    expect(
      await countRows(
        'SELECT count(*) FROM round_entry WHERE round_number = 1 AND bid_adjustment <> 0',
        [],
      ),
    ).toBe(1);
  });

  it.each([
    { first: 'loot', second: 'expansionEight' },
    { first: 'expansionEight', second: 'loot' },
  ])(
    'keeps two cards of one player counted at the same instant, $first first',
    async ({ first, second }) => {
      const created = await createAGame(TABLE_OF_FOUR, { hasExpansion: true });
      const hugo = seatId(created, 0);
      const count = async (kind: string) =>
        await writeEntry(created.joinCode, 1, hugo, {
          bonuses: { [kind]: 1 },
          seenBonuses: { [kind]: 0 },
        });

      const answers = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await count(first),
        async () => await count(second),
      );
      const game = await readGameView(created.joinCode);

      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(entryOf(game, 1, hugo).bonuses).toEqual({ ...NO_BONUS, loot: 1, expansionEight: 1 });
    },
  );

  it.each([
    { first: 2, second: 0 },
    { first: 0, second: 2 },
  ])(
    'refuses the second of two changes of one card at the same instant, $first first',
    async ({ first, second }) => {
      const created = await createAGame();
      const hugo = seatId(created, 0);
      await writeEntry(created.joinCode, 1, hugo, {
        bonuses: { loot: 1 },
        seenBonuses: { loot: 0 },
      });
      const change = async (loot: number) =>
        await writeEntry(created.joinCode, 1, hugo, {
          bonuses: { loot },
          seenBonuses: { loot: 1 },
        });

      const [landed, refused] = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await change(first),
        async () => await change(second),
      );
      const game = await readGameView(created.joinCode);

      expect([landed.status, refused.status]).toEqual([200, 409]);
      expect(await readError(refused)).toBe('bonus-changed');
      expect(entryOf(game, 1, hugo).bonuses.loot).toBe(first);
    },
  );

  it.each([
    { first: { bid: 1 }, second: { tricks: 1, isMissed: true } },
    { first: { tricks: 1, isMissed: true }, second: { bid: 1 } },
  ])(
    'keeps the bid and the tricks of one player written at the same instant, $first first',
    async ({ first, second }) => {
      const created = await createAGame();
      const hugo = seatId(created, 0);

      const answers = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await writeEntry(created.joinCode, 1, hugo, first),
        async () => await writeEntry(created.joinCode, 1, hugo, second),
      );
      const game = await readGameView(created.joinCode);

      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(entryOf(game, 1, hugo)).toMatchObject({ bid: 1, isMissed: true, tricks: 1 });
    },
  );

  it.each([
    { first: { bid: 1 }, second: { bid: null }, code: 'bid-changed' },
    { first: { bid: null }, second: { bid: 1 }, code: 'bid-changed' },
    { first: { tricks: 1 }, second: { tricks: 0 }, code: 'tricks-changed' },
    { first: { tricks: 0 }, second: { tricks: 1 }, code: 'tricks-changed' },
    { first: { bidAdjustment: 1 }, second: { bidAdjustment: -1 }, code: 'ability-changed' },
    { first: { bidAdjustment: -1 }, second: { bidAdjustment: 1 }, code: 'ability-changed' },
    { first: { rascalBet: 10 }, second: { rascalBet: 20 }, code: 'ability-changed' },
    { first: { rascalBet: 20 }, second: { rascalBet: 10 }, code: 'ability-changed' },
  ])(
    'refuses the second of two changes of one cell at the same instant, $first first',
    async ({ first, second, code }) => {
      const created = await createAGame();
      const hugo = seatId(created, 0);

      const [landed, refused] = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await writeEntry(created.joinCode, 1, hugo, first),
        async () => await writeEntry(created.joinCode, 1, hugo, second),
      );
      const game = await readGameView(created.joinCode);

      expect([landed.status, refused.status]).toEqual([200, 409]);
      expect(await readError(refused)).toBe(code);
      expect(entryOf(game, 1, hugo)).toMatchObject(first);
    },
  );

  const TRICKS_TO_THE_BID = { isMissed: false, tricks: null };
  const THREE_TRICKS = { bid: 2, isMissed: true, tricks: 3 };

  it.each([
    { first: { bid: 3 }, second: TRICKS_TO_THE_BID, code: 'bid-changed', kept: [3, 0, 3] },
    { first: TRICKS_TO_THE_BID, second: { bid: 3 }, code: 'tricks-changed', kept: [2, 0, null] },
    {
      first: { bidAdjustment: 1 },
      second: TRICKS_TO_THE_BID,
      code: 'ability-changed',
      kept: [2, 1, 3],
    },
    {
      first: TRICKS_TO_THE_BID,
      second: { bidAdjustment: 1 },
      code: 'tricks-changed',
      kept: [2, 0, null],
    },
  ])(
    'refuses the second of tricks set to the bid and a change of that bid at the same instant, $first first',
    async ({ first, second, code, kept }) => {
      const created = await createAGame();
      await reachRound(created, 5, 'bidding');
      const hugo = seatId(created, 0);
      const counted = await readGameEnvelope(
        await writeEntry(created.joinCode, 5, hugo, THREE_TRICKS),
      );
      const { playerId: _hugo, bonuses: _none, ...seen } = entryOf(counted, 5, hugo);

      const [landed, refused] = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await writeEntry(created.joinCode, 5, hugo, { ...first, seen }),
        async () => await writeEntry(created.joinCode, 5, hugo, { ...second, seen }),
      );
      const entry = entryOf(await readGameView(created.joinCode), 5, hugo);

      expect([landed.status, refused.status]).toEqual([200, 409]);
      expect(await readError(refused)).toBe(code);
      expect([entry.bid, entry.bidAdjustment, entry.tricks]).toEqual(kept);
    },
  );

  it('takes the quick taps of one phone, each written with what the tap before it left', async () => {
    const created = await createAGame();
    await reachRound(created, 5, 'bidding');
    const hugo = seatId(created, 0);
    const taps = [
      { bid: 1 },
      { bid: 2 },
      { isMissed: true, tricks: 3 },
      { isMissed: false, tricks: null },
      { bidAdjustment: 1 },
      { bid: 3 },
    ];
    const {
      playerId: _hugo,
      bonuses: _none,
      ...unwritten
    } = entryOf(await readGameView(created.joinCode), 5, hugo);

    let seen: Readonly<Record<string, unknown>> = unwritten;
    const statuses: number[] = [];
    for (const tap of taps) {
      const answer = await writeEntry(created.joinCode, 5, hugo, { ...tap, seen });
      statuses.push(answer.status);
      seen = { ...seen, ...tap };
    }

    expect(statuses).toEqual(taps.map(() => 200));
    expect(entryOf(await readGameView(created.joinCode), 5, hugo)).toMatchObject(seen);
  });

  const SEEN_LEA = { name: 'Léa', icon: 'bird', color: 'ice', avatar: suggestAvatar(1) };

  it.each([
    { first: { name: 'Anna' }, second: { color: 'sky' } },
    { first: { color: 'sky' }, second: { name: 'Anna' } },
    { first: { avatar: suggestAvatar(6) }, second: { icon: 'crown' } },
    { first: { icon: 'crown' }, second: { avatar: suggestAvatar(6) } },
  ])(
    'keeps two fields of one player changed at the same instant, $first first',
    async ({ first, second }) => {
      const created = await createAGame();
      const path = `/api/games/${created.joinCode}/players/${seatId(created, 1)}`;

      const answers = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await request('PATCH', path, { ...first, seen: SEEN_LEA }),
        async () => await request('PATCH', path, { ...second, seen: SEEN_LEA }),
      );
      const game = await readGameView(created.joinCode);

      expect(answers.map((answer) => answer.status)).toEqual([200, 200]);
      expect(game.players[1]).toMatchObject({ ...SEEN_LEA, ...first, ...second });
    },
  );

  it.each([
    { first: { name: 'Anna' }, second: { name: 'Zoé' } },
    { first: { name: 'Zoé' }, second: { name: 'Anna' } },
    { first: { icon: 'crown' }, second: { icon: 'skull' } },
    { first: { icon: 'skull' }, second: { icon: 'crown' } },
    { first: { color: 'sky' }, second: { color: 'gold' } },
    { first: { color: 'gold' }, second: { color: 'sky' } },
    { first: { avatar: suggestAvatar(6) }, second: { avatar: suggestAvatar(7) } },
    { first: { avatar: suggestAvatar(7) }, second: { avatar: suggestAvatar(6) } },
  ])(
    'refuses the second of two changes of one player field at the same instant, $first first',
    async ({ first, second }) => {
      const created = await createAGame();
      const path = `/api/games/${created.joinCode}/players/${seatId(created, 1)}`;

      const [landed, refused] = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await request('PATCH', path, { ...first, seen: SEEN_LEA }),
        async () => await request('PATCH', path, { ...second, seen: SEEN_LEA }),
      );
      const game = await readGameView(created.joinCode);

      expect([landed.status, refused.status]).toEqual([200, 409]);
      expect(await readError(refused)).toBe('player-changed');
      expect(game.players[1]).toMatchObject({ ...SEEN_LEA, ...first });
    },
  );

  it('refuses to leave a round that a correction sent at the same instant unbalances', async () => {
    const created = await createAGame();
    const scoring = await reachRound(created, 1, 'scoring');

    const [correction, move] = await runWritersWhileHeld(
      holdGameRow(created.joinCode),
      async () =>
        await writeEntry(created.joinCode, 1, seatId(scoring, 0), { isMissed: true, tricks: 0 }),
      async () => await movePhase(created.joinCode, 2, 'bidding'),
    );
    const game = await readGameView(created.joinCode);

    expect(correction.status).toBe(200);
    expect(move.status).toBe(409);
    expect(await readError(move)).toBe('tricks-unbalanced');
    expect([game.currentRound, game.phase]).toEqual([1, 'scoring']);
  });

  it('keeps two writes to different cells sent at once, retrying the one the database aborts', async () => {
    const created = await createAGame();
    const [hugo, lea] = [seatId(created, 0), seatId(created, 1)];
    const conflict = await abortCommitsUpdatingColumn('game', 'revision', 1);

    try {
      const [first, second] = await runWritersWhileHeld(
        holdGameRow(created.joinCode),
        async () => await writeEntry(created.joinCode, 1, hugo, { bid: 1 }),
        async () => await writeEntry(created.joinCode, 1, lea, { bid: 0 }),
      );
      const game = await readGameView(created.joinCode);

      expect([first.status, second.status]).toEqual([200, 200]);
      expect(await conflict.countCommitsSeen()).toBe(3);
      expect([entryOf(game, 1, hugo).bid, entryOf(game, 1, lea).bid]).toEqual([1, 0]);
      expect(game.revision).toBe(2);
    } finally {
      await conflict.remove();
    }
  });

  it('starts one rematch however many phones ask at the same instant', async () => {
    const created = await createAGame();
    await reachRound(created, 10, 'finished');

    const answers = await runWritersWhileHeld(
      holdGameRow(created.joinCode),
      async () => await request('POST', `/api/games/${created.joinCode}/rematch`),
      async () => await request('POST', `/api/games/${created.joinCode}/rematch`),
    );
    const [first, second] = await Promise.all(answers.map(readGameEnvelope));

    expect(answers.map((answer) => answer.status)).toEqual([201, 201]);
    expect(second?.joinCode).toBe(first?.joinCode);
    expect(await countRows('SELECT count(*) FROM game', [])).toBe(2);
    expect(await countRows('SELECT count(*) FROM join_code_claim', [])).toBe(2);
    expect(await countRows('SELECT count(*) FROM player', [])).toBe(8);
  });
});

describe('the live channel', () => {
  const delivered: { readonly connectionId: string; readonly data: string }[] = [];

  beforeEach(async () => {
    await truncateAllTables();
    delivered.length = 0;
    useConnectionPoster({
      postToConnection: ({ ConnectionId, Data }) => {
        delivered.push({ connectionId: ConnectionId, data: Data });
        return Promise.resolve(undefined);
      },
    });
  });

  afterEach(() => {
    useConnectionPoster({ postToConnection: () => Promise.resolve(undefined) });
  });

  it('opens a connection for a game that exists and refuses an unknown code', async () => {
    const created = await createAGame();

    const opened = await buildSocketReply({
      requestContext: { connectionId: 'phone-1', routeKey: '$connect' },
      queryStringParameters: { code: created.joinCode.toLowerCase() },
    });
    const refused = await buildSocketReply({
      requestContext: { connectionId: 'phone-2', routeKey: '$connect' },
      queryStringParameters: { code: 'ZZZZ' },
    });

    expect(opened.statusCode).toBe(200);
    expect(refused.statusCode).toBe(400);
  });

  it('pushes the view a write answers to every connection of that game', async () => {
    const created = await createAGame();
    for (const connectionId of ['phone-1', 'phone-2']) {
      await buildSocketReply({
        requestContext: { connectionId, routeKey: '$connect' },
        queryStringParameters: { code: created.joinCode },
      });
    }

    const answered = await readGameEnvelope(
      await writeEntry(created.joinCode, 1, seatId(created, 0), { bid: 1 }),
    );

    expect(delivered.map((delivery) => delivery.connectionId).toSorted()).toEqual([
      'phone-1',
      'phone-2',
    ]);
    for (const delivery of delivered) {
      const message: unknown = JSON.parse(delivery.data);
      expect(message).toEqual({ kind: 'game', game: gameViewSchema.parse(answered) });
    }
  });

  it('pushes the notice of a change when the game is too large for one socket frame', async () => {
    const players = Array.from({ length: 40 }, (_, seat) => ({
      ...TABLE_OF_FOUR[seat % TABLE_OF_FOUR.length],
      name: `Éléonore ${seat}`,
    }));
    const created = await reachRound(await createAGame(players), 2, 'bidding');
    await buildSocketReply({
      requestContext: { connectionId: 'phone-1', routeKey: '$connect' },
      queryStringParameters: { code: created.joinCode },
    });

    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
    const response = await writeEntry(created.joinCode, 2, seatId(created, 39), { bid: 1 });
    const events = write.mock.calls.map(([line]): unknown => JSON.parse(String(line)));
    write.mockRestore();
    const answered = await readGameEnvelope(response);

    expect(events).toContainEqual(
      expect.objectContaining({ 'broadcast.connections': 1, 'broadcast.message': 'game-changed' }),
    );
    expect(response.status).toBe(200);
    expect(answered.revision).toBe(created.revision + 1);
    expect(entryOf(answered, 2, seatId(created, 39)).bid).toBe(1);
    expect(delivered.map((delivery): unknown => JSON.parse(delivery.data))).toEqual([
      { kind: 'game-changed', joinCode: created.joinCode, revision: answered.revision },
    ]);
  });

  it('ignores a command a phone sends on the socket, and leaves the stored game as it was', async () => {
    const created = await createAGame();
    await buildSocketReply({
      requestContext: { connectionId: 'phone-1', routeKey: '$connect' },
      queryStringParameters: { code: created.joinCode },
    });
    const before = await readGameView(created.joinCode);
    const commandOnTheSocket = {
      requestContext: { connectionId: 'phone-1', routeKey: '$default' },
      body: JSON.stringify({ joinCode: created.joinCode, playerId: seatId(created, 0), bid: 1 }),
    };

    const reply = await answerSocketEvent(commandOnTheSocket);

    const after = await readGameView(created.joinCode);
    expect(reply.statusCode).toBe(200);
    expect(after).toEqual({ ...before, readAt: after.readAt });
    expect(delivered).toEqual([]);
  });

  it('forgets a phone that has gone away, and still pushes to the others', async () => {
    const created = await createAGame();
    for (const connectionId of ['phone-gone', 'phone-here']) {
      await buildSocketReply({
        requestContext: { connectionId, routeKey: '$connect' },
        queryStringParameters: { code: created.joinCode },
      });
    }
    useConnectionPoster({
      postToConnection: ({ ConnectionId, Data }) => {
        if (ConnectionId === 'phone-gone') {
          // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors -- API Gateway rejects a gone connection with this plain metadata object, not an Error
          return Promise.reject({ $metadata: { httpStatusCode: GONE_STATUS_CODE } });
        }
        delivered.push({ connectionId: ConnectionId, data: Data });
        return Promise.resolve(undefined);
      },
    });

    const response = await writeEntry(created.joinCode, 1, seatId(created, 0), { bid: 1 });

    expect(response.status).toBe(200);
    expect(delivered.map((delivery) => delivery.connectionId)).toEqual(['phone-here']);
    expect(
      await countRows('SELECT count(*) FROM socket_connection WHERE connection_id = $1', [
        'phone-gone',
      ]),
    ).toBe(0);
    expect(await countRows('SELECT count(*) FROM socket_connection', [])).toBe(1);
  });

  it('tells the phones of a finished game where its rematch is', async () => {
    const created = await createAGame();
    await reachRound(created, 10, 'finished');
    await buildSocketReply({
      requestContext: { connectionId: 'phone-1', routeKey: '$connect' },
      queryStringParameters: { code: created.joinCode },
    });

    const rematch = await readGameEnvelope(
      await request('POST', `/api/games/${created.joinCode}/rematch`),
    );

    const pushed = delivered.map((delivery) => {
      const message: unknown = JSON.parse(delivery.data);
      return broadcastSchema.parse(message).game;
    });
    expect(pushed).toHaveLength(1);
    expect(pushed[0]?.joinCode).toBe(created.joinCode);
    expect(pushed[0]?.rematchJoinCode).toBe(rematch.joinCode);
  });
});

import { ZodError } from 'zod';
import { createInitialState } from '@domain/rules/initial-state.core';
import { describe, expect, it } from 'vitest';
import { makeBotSettings, playBotGame } from '../bots/bot-game.test-utils';
import {
  buildHistoryEntries,
  type PlayedGame,
  type PlayedSeat,
  readFinalScore,
  readSnapshot,
  type TableSeat,
} from './history-entry.core';

const SETTINGS = makeBotSettings({ seatCount: 2, pointTarget: 4 });
const FINISHED = playBotGame({
  settings: SETTINGS,
  profiles: [{ level: 'casual', style: 'builder' }],
  seed: 5,
  recordBudget: 2000,
}).final;

const STARTED = new Date('2026-12-20T21:10:00.000Z');
const ENDED = new Date('2026-12-20T21:52:00.000Z');

function makeGame(overrides: Partial<PlayedGame> = {}): PlayedGame {
  return {
    code: 'ABCDE',
    status: 'finished',
    settings: SETTINGS,
    snapshot: JSON.stringify(FINISHED),
    groupId: null,
    createdAt: STARTED,
    finishedAt: ENDED,
    ...overrides,
  };
}

function makeSeat(overrides: Partial<TableSeat> = {}): TableSeat {
  return {
    gameCode: 'ABCDE',
    seatIndex: 0,
    kind: 'human',
    nickname: 'Ada',
    colour: 'red',
    botLevel: null,
    ...overrides,
  };
}

const PLAYED: PlayedSeat = { gameCode: 'ABCDE', seatIndex: 1, playedAt: STARTED };

// @FollowsBlueprint test-pure-unit
describe('a history entry', () => {
  it('reads the stored snapshot back as the state it was written from', () => {
    expect(readSnapshot(JSON.stringify(FINISHED))).toStrictEqual(FINISHED);
  });

  it('reads the snapshot of a game started before declined terms were kept', () => {
    const { declinedTerms, ...older } = FINISHED;
    expect(readSnapshot(JSON.stringify(older))).toStrictEqual({ ...older, declinedTerms: [] });
    const kept = [{ seat: 1, give: { wood: 1 }, receive: { ore: 1 }, turn: 3 }];
    expect(readSnapshot(JSON.stringify({ ...older, declinedTerms: kept })).declinedTerms).toEqual(
      kept,
    );
    expect(declinedTerms).toBeInstanceOf(Array);
  });

  it('refuses a snapshot that is not a game state', () => {
    for (const stored of [
      '"text"',
      'null',
      '{"winner":null}',
      '{"seats":3,"winner":null}',
      '{"seats":[]}',
    ]) {
      expect(() => readSnapshot(stored)).toThrow(ZodError);
    }
  });

  it('scores a finished game from its snapshot and scores no game still running', () => {
    const score = readFinalScore(makeGame());
    expect(score?.winner).toBe(FINISHED.winner);
    expect(score?.points[FINISHED.winner ?? 0]).toBeGreaterThanOrEqual(SETTINGS.pointTarget);
    expect(readFinalScore(makeGame({ status: 'live' }))).toBeNull();
  });

  it('lists the table in seat order with each seat final points and the seat the reader sat in', () => {
    const [entry] = buildHistoryEntries(
      [PLAYED],
      [makeGame({ groupId: 'group-1' })],
      [
        makeSeat({ seatIndex: 1, kind: 'bot', nickname: '', colour: 'blue', botLevel: 'solid' }),
        makeSeat({ gameCode: 'OTHER', seatIndex: 0, nickname: 'Zoe' }),
        makeSeat(),
      ],
    );
    expect(entry).toMatchObject({
      code: 'ABCDE',
      status: 'finished',
      mode: 'classic',
      expansions: [],
      pointTarget: 4,
      startedAt: STARTED.toISOString(),
      finishedAt: ENDED.toISOString(),
      groupId: 'group-1',
      ownSeat: 1,
      winner: FINISHED.winner,
    });
    expect(entry?.seats.map((seat) => [seat.seat, seat.nickname, seat.botLevel])).toStrictEqual([
      [0, 'Ada', null],
      [1, '', 'solid'],
    ]);
    expect(entry?.seats.every((seat) => typeof seat.points === 'number')).toBe(true);
  });

  it('shows a game still running without points, winner or end', () => {
    const [entry] = buildHistoryEntries(
      [PLAYED],
      [
        makeGame({
          status: 'live',
          snapshot: JSON.stringify(createInitialState(SETTINGS)),
          finishedAt: null,
        }),
      ],
      [makeSeat()],
    );
    expect(entry?.winner).toBeNull();
    expect(entry?.finishedAt).toBeNull();
    expect(entry?.seats[0]?.points).toBeNull();
  });

  it('keeps the order of the seats played and drops a seat whose game is gone', () => {
    const listedGames = buildHistoryEntries(
      [{ ...PLAYED, gameCode: 'NEWER' }, { ...PLAYED, gameCode: 'GONE' }, PLAYED],
      [makeGame(), makeGame({ code: 'NEWER' })],
      [],
    );
    expect(listedGames.map((entry) => entry.code)).toStrictEqual(['NEWER', 'ABCDE']);
  });
});

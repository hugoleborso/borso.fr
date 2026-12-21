import { mulberry32 } from '@borso/shared/random/seeded-generator';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  listStoredRecords,
  type StoredRecordRow,
  truncateAllTables,
} from '../../../test/database-utils';
import { z } from 'zod';
import {
  advance,
  CLASSIC_SETTINGS,
  type GameSnapshot,
  hostAGame,
  play,
  readAnswer,
  readSeatToken,
  startTheGame,
} from '../../../test/game-utils';
import { buildSocketReply } from '../realtime/socket.service';
import { TAKEOVER_GRACE_MILLISECONDS } from '@domain/rules/deadline.core';
import { BOT_THINK_MILLISECONDS } from './due-work.core';
import { pickIndexAtRandom } from './random-outcome.adapter';
import { usePickIndex } from './random-outcome.setup';

const START_MOMENT = new Date('2026-12-20T10:00:00.000Z');
const WAKE_STEP_MILLISECONDS = BOT_THINK_MILLISECONDS + 1000;
const WAKE_BUDGET = 900;
const LONG_GAME_TIMEOUT = 240_000;
const HIGHEST_POINT_TARGET = 20;
const SETUP_WAKES = 12;

type Draw = `${string}:${string}`;

type BeforeLeaving = (code: string, token: string, started: GameSnapshot) => Promise<GameSnapshot>;

interface BotTable {
  readonly settings: Record<string, unknown>;
  readonly seed: number;
  readonly wanted: readonly Draw[];
  readonly beforeLeaving?: BeforeLeaving;
}

const boardSchema = z.object({
  board: z.object({
    tiles: z.array(z.object({ id: z.number(), face: z.looseObject({ kind: z.string() }) })),
    vertices: z.array(z.object({ id: z.number(), tiles: z.array(z.number()) })),
  }),
});

function buildVerticesBesideHiddenTiles(answer: GameSnapshot): Set<number> {
  const { board } = boardSchema.parse(answer.view);
  const hidden = new Set(
    board.tiles.filter((tile) => tile.face.kind === 'hidden').map((tile) => tile.id),
  );
  return new Set(
    board.vertices
      .filter((vertex) => vertex.tiles.some((tile) => hidden.has(tile)))
      .map((vertex) => vertex.id),
  );
}

const settleBesideHiddenTile: BeforeLeaving = async (code, token, started) => {
  let answer = started;
  let moment = START_MOMENT.getTime();
  for (let wake = 0; wake < SETUP_WAKES; wake += 1) {
    const beside = buildVerticesBesideHiddenTiles(answer);
    const settlement = answer.view.legalActions.find(
      (action) => action.type === 'place-settlement' && beside.has(action.vertex),
    );
    if (settlement !== undefined) {
      return await readAnswer(await play(code, token, settlement, answer.view.revision));
    }
    moment += WAKE_STEP_MILLISECONDS;
    vi.setSystemTime(moment);
    answer = await advance(code, answer.view.revision, token);
  }
  throw new Error('the host never had a settlement beside a hidden tile to place');
};

const BOTS = [
  { seat: 1, level: 'casual', style: 'merchant' },
  { seat: 2, level: 'beginner', style: 'builder' },
] as const;

const ANY_ENTRY = '*';

function buildDrawSet(rows: readonly StoredRecordRow[]): Set<Draw> {
  return new Set(
    rows.flatMap((row) =>
      row.outcomeKeys.flatMap((key): Draw[] => [`${row.entryType}:${key}`, `${ANY_ENTRY}:${key}`]),
    ),
  );
}

function listMissing(rows: readonly StoredRecordRow[], wanted: readonly Draw[]): Draw[] {
  const drawn = buildDrawSet(rows);
  return wanted.filter((draw) => !drawn.has(draw));
}

async function leaveTheTable(code: string, token: string): Promise<void> {
  await buildSocketReply({
    requestContext: { connectionId: `host-of-${code}`, routeKey: '$connect' },
    queryStringParameters: { code, token },
  });
  await buildSocketReply({
    requestContext: { connectionId: `host-of-${code}`, routeKey: '$disconnect' },
  });
}

async function playWithBotsOnly(table: BotTable): Promise<readonly StoredRecordRow[]> {
  const random = mulberry32(table.seed);
  usePickIndex((size) => Math.floor(random() * size));
  vi.setSystemTime(START_MOMENT);
  const hosted = await hostAGame({
    settings: { ...CLASSIC_SETTINGS, seatCount: 3, ...table.settings },
    bots: BOTS,
  });
  const token = readSeatToken(hosted);
  const started = await startTheGame(hosted.code, token);
  let answer = (await table.beforeLeaving?.(hosted.code, token, started)) ?? started;
  const left = Date.now();
  await leaveTheTable(hosted.code, token);
  let moment = left + TAKEOVER_GRACE_MILLISECONDS + 1;
  for (let wake = 0; wake < WAKE_BUDGET; wake += 1) {
    vi.setSystemTime(moment);
    answer = await advance(hosted.code, answer.view.revision, token);
    const rows = await listStoredRecords(hosted.code);
    if (listMissing(rows, table.wanted).length === 0 || answer.status === 'finished') return rows;
    moment += WAKE_STEP_MILLISECONDS;
  }
  return await listStoredRecords(hosted.code);
}

// @FollowsBlueprint test-back-e2e
describe('a game played by bots alone through advance (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
    vi.useFakeTimers({ toFake: ['Date'] });
  });

  afterEach(() => {
    usePickIndex(pickIndexAtRandom);
    vi.useRealTimers();
  });

  it(
    'draws the first seat, the dice, a development card and a stolen card in classic',
    async () => {
      const wanted: Draw[] = [
        'game-started:firstSeat',
        'roll:dice',
        'buy-development-card:developmentCard',
        'steal:stolenCards',
      ];
      const rows = await playWithBotsOnly({
        settings: { pointTarget: HIGHEST_POINT_TARGET },
        seed: 11,
        wanted,
      });
      expect(listMissing(rows, wanted)).toStrictEqual([]);
      expect(rows.find((row) => row.entryType === 'seat-taken-over')?.actorKind).toBe('clock');
      expect(rows.some((row) => row.actorKind === 'bot')).toBe(true);
      expect(rows.slice(1).some((row) => row.actorKind === 'seat')).toBe(false);
    },
    LONG_GAME_TIMEOUT,
  );

  it(
    'reveals hidden tiles at sea',
    async () => {
      const wanted: Draw[] = ['roll:dice', '*:revealedTiles'];
      const rows = await playWithBotsOnly({
        settings: { expansions: ['sea'], pointTarget: HIGHEST_POINT_TARGET },
        seed: 12,
        wanted,
        beforeLeaving: settleBesideHiddenTile,
      });
      expect(listMissing(rows, wanted)).toStrictEqual([]);
    },
    LONG_GAME_TIMEOUT,
  );

  it(
    'draws the event die and progress cards with the dice in a cities game',
    async () => {
      const wanted: Draw[] = ['roll:dice', 'roll:eventDie', 'roll:progressCards'];
      const rows = await playWithBotsOnly({
        settings: { expansions: ['cities'], pointTarget: HIGHEST_POINT_TARGET },
        seed: 13,
        wanted,
      });
      expect(listMissing(rows, wanted)).toStrictEqual([]);
    },
    LONG_GAME_TIMEOUT,
  );

  it(
    'rolls on the rush clock and draws a stolen card in a rush',
    async () => {
      const wanted: Draw[] = ['rush-rolled:dice', 'steal:stolenCards'];
      const rows = await playWithBotsOnly({
        settings: { mode: 'rush', rushClockSeconds: 20, pointTarget: HIGHEST_POINT_TARGET },
        seed: 14,
        wanted,
      });
      expect(listMissing(rows, wanted)).toStrictEqual([]);
    },
    LONG_GAME_TIMEOUT,
  );

  it(
    'draws the event die, progress cards and hidden tiles in a rush with both expansions',
    async () => {
      const wanted: Draw[] = [
        'rush-rolled:dice',
        'rush-rolled:eventDie',
        'rush-rolled:progressCards',
        '*:revealedTiles',
      ];
      const rows = await playWithBotsOnly({
        settings: {
          mode: 'rush',
          rushClockSeconds: 20,
          expansions: ['sea', 'cities'],
          pointTarget: HIGHEST_POINT_TARGET,
        },
        seed: 15,
        wanted,
      });
      expect(listMissing(rows, wanted)).toStrictEqual([]);
    },
    LONG_GAME_TIMEOUT,
  );
});

import type { Action } from '@domain/action.types';
import type { TileId, VertexId } from '@domain/board/board.types';
import { requireTile } from '@domain/board/board-graph.core';
import { isLandTile, isSeaTile } from '@domain/board/coast.core';
import type { GameState } from '@domain/game-state.types';
import { startBlockerMove } from '@domain/rules/blocker.core';
import { startTurn } from '@domain/rules/turn-flow.core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { rewriteSnapshot, truncateAllTables } from '../../../test/database-utils';
import {
  advance,
  CLASSIC_SETTINGS,
  type GameSnapshot,
  hostAGame,
  joinTheGame,
  play,
  readAnswer,
  readGameView,
  readSeatToken,
  startTheGame,
} from '../../../test/game-utils';

const MOVER = 0;
const VICTIM = 1;
const START_MOMENT = new Date('2026-12-20T10:00:00.000Z');

interface Table {
  readonly code: string;
  readonly token: string;
}

async function openTable(
  expansions: readonly string[],
  rewrite: (state: GameState) => GameState,
): Promise<Table> {
  const hosted = await hostAGame({ settings: { ...CLASSIC_SETTINGS, expansions, seatCount: 3 } });
  await joinTheGame(hosted.code, 'Bob');
  await joinTheGame(hosted.code, 'Eve');
  const token = readSeatToken(hosted);
  await startTheGame(hosted.code, token);
  await rewriteSnapshot(hosted.code, (state) =>
    rewrite({
      ...startTurn({ ...state, setup: null }, MOVER, 1, START_MOMENT.toISOString()),
      phase: 'main',
      turn: { seat: MOVER, number: 1, hasRolled: true, buildWindow: null },
      seats: state.seats.map((seat) => ({
        ...seat,
        hand: { wool: 1 },
        developmentCards: { knight: 1 },
      })),
    }),
  );
  return { code: hosted.code, token };
}

function getLandSpot(state: GameState): { tile: TileId; vertex: VertexId } {
  for (const vertex of state.board.vertices) {
    const tile = vertex.tiles.find(
      (candidate) => candidate !== state.blocker && isLandTile(requireTile(state.board, candidate)),
    );
    if (tile !== undefined) return { tile, vertex: vertex.id };
  }
  throw new Error('no land beside a corner');
}

function settleBeside(state: GameState, seats: readonly number[]): GameState {
  const { vertex } = getLandSpot(state);
  return {
    ...state,
    buildings: seats.map((seat) => ({ vertex, seat, kind: 'settlement' })),
  };
}

function moveOnto(answer: GameSnapshot, blocker: 'blocker' | 'pirate', tile: TileId): Action {
  const move = answer.view.legalActions.find(
    (action) =>
      action.type === 'move-blocker' && action.blocker === blocker && action.tile === tile,
  );
  if (move === undefined) throw new Error(`the ${blocker} cannot reach tile ${tile}`);
  return move;
}

async function act({ code, token }: Table, action: Action): Promise<GameSnapshot> {
  const response = await play(code, token, action, 1);
  expect(response.status).toBe(200);
  return await readAnswer(response);
}

function listLastEntries(answer: GameSnapshot, count: number) {
  return answer.log.slice(-count).map(({ actor, action }) => ({ actor, action }));
}

// @FollowsBlueprint test-back-e2e
describe('a steal with one possible victim (back-e2e)', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const STOLEN = {
    actor: { kind: 'seat', seat: MOVER },
    action: { type: 'steal', victim: VICTIM },
  };

  it('is made at once after a knight moved the blocker, as its own record', async () => {
    const spot: { tile: TileId } = { tile: -1 };
    const table = await openTable([], (state) => {
      spot.tile = getLandSpot(state).tile;
      return settleBeside(state, [VICTIM, MOVER]);
    });
    const knight = await act(table, { type: 'play-development-card', card: { kind: 'knight' } });
    const moved = await act(table, moveOnto(knight, 'blocker', spot.tile));
    expect(listLastEntries(moved, 2)).toMatchObject([
      { action: { type: 'move-blocker', tile: spot.tile } },
      STOLEN,
    ]);
    expect(moved.view.phase).toBe('main');
    expect(moved.view.ownHand?.hand).toMatchObject({ wool: 2 });
    expect(moved.log.map((record) => record.revision)).toStrictEqual(
      moved.log.map((_, index) => index + 1),
    );
  });

  it('is made at once after the pirate landed beside one ship', async () => {
    const spot: { tile: TileId } = { tile: -1 };
    const table = await openTable(['sea'], (state) => {
      const { sea } = state;
      if (sea === null) throw new Error('no sea in a sea game');
      for (const edge of state.board.edges) {
        const tile = edge.tiles.find(
          (candidate) => candidate !== sea.pirate && isSeaTile(requireTile(state.board, candidate)),
        );
        if (tile !== undefined) {
          spot.tile = tile;
          return startBlockerMove(
            { ...state, sea: { ...sea, ships: [{ edge: edge.id, seat: VICTIM }] } },
            MOVER,
          );
        }
      }
      throw new Error('no edge beside the sea');
    });
    const waiting = await readGameView(table.code, table.token);
    const moved = await act(table, moveOnto(waiting, 'pirate', spot.tile));
    expect(listLastEntries(moved, 2)).toMatchObject([
      { action: { type: 'move-blocker', blocker: 'pirate' } },
      STOLEN,
    ]);
    expect(moved.view.phase).toBe('main');
  });

  it('is left to the player when two can be robbed', async () => {
    const spot: { tile: TileId } = { tile: -1 };
    const table = await openTable([], (state) => {
      spot.tile = getLandSpot(state).tile;
      return startBlockerMove(settleBeside(state, [VICTIM, 2]), MOVER);
    });
    const waiting = await readGameView(table.code, table.token);
    const moved = await act(table, moveOnto(waiting, 'blocker', spot.tile));
    expect(listLastEntries(moved, 1)).toMatchObject([{ action: { type: 'move-blocker' } }]);
    expect(moved.view.phase).toBe('awaiting-decisions');
  });

  it('is made by the first wake of a game that was already waiting for it, and its deadline asks for that wake', async () => {
    const table = await openTable([], (state) => ({
      ...state,
      phase: 'awaiting-decisions',
      pending: [{ kind: 'steal', seat: MOVER, victims: [VICTIM] }],
    }));
    const waiting = await readGameView(table.code, table.token);
    const [deadline] = waiting.view.deadlines;
    expect(deadline).toMatchObject({ kind: 'forced-steal', seat: MOVER });
    expect(Date.parse(deadline?.at ?? '')).toBeLessThanOrEqual(Date.now());
    const woken = await advance(table.code, waiting.view.revision, table.token);
    expect(listLastEntries(woken, 1)).toMatchObject([STOLEN]);
    expect(woken.view.phase).toBe('main');
  });
});

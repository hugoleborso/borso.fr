import {
  MOMENT,
  makeLobby,
  makeMainPhase,
  makeRecord,
  refusalOf,
} from '@domain/rules/game-fixture.test-utils';
import type { GameState } from '@domain/game-state.types';
import { describe, expect, it } from 'vitest';
import { BOT_REST_MILLISECONDS } from './bot-pace.core';
import type { LoadedGame } from '../games/game-answer.core';
import {
  appendToLoaded,
  applyEntry,
  type DraftContext,
  reuseLoaded,
  selectGameStatus,
} from './record-draft.core';

const CONTEXT: DraftContext = {
  records: [],
  revisionSeen: 3,
  at: MOMENT,
  pick: (size) => size - 1,
};

function readyToRoll(): GameState {
  return {
    ...makeMainPhase(0),
    phase: 'roll',
    turn: { seat: 0, number: 1, hasRolled: false, buildWindow: null },
    revision: 7,
  };
}

// @FollowsBlueprint test-pure-unit
describe('applyEntry', () => {
  it('builds the record at the next revision with the drawn outcome, then reduces it', () => {
    const drawn = applyEntry(readyToRoll(), { kind: 'seat', seat: 0 }, { type: 'roll' }, CONTEXT);
    if (drawn.kind !== 'applied') throw new Error(drawn.kind);
    expect(drawn.record).toStrictEqual({
      revision: 8,
      actor: { kind: 'seat', seat: 0 },
      action: { type: 'roll' },
      outcome: { dice: [6, 6] },
      at: MOMENT,
      revisionSeen: 3,
    });
    expect(drawn.state.revision).toBe(8);
    expect(drawn.state.diceHistory.at(-1)?.dice).toStrictEqual([6, 6]);
  });

  it('refuses before drawing when the seat may not play the action', () => {
    const state = readyToRoll();
    const refused = applyEntry(
      state,
      { kind: 'seat', seat: 1 },
      { type: 'roll' },
      {
        ...CONTEXT,
        pick: () => {
          throw new Error('drew for a refused action');
        },
      },
    );
    expect(refused).toStrictEqual({
      kind: 'refused',
      refusal: refusalOf(state, 1, { type: 'roll' }),
    });
    expect(refusalOf(state, 1, { type: 'roll' })).not.toBeNull();
  });

  it('refuses a seat action the clock tries to play', () => {
    expect(
      applyEntry(makeMainPhase(0), { kind: 'clock' }, { type: 'end-turn' }, CONTEXT),
    ).toStrictEqual({ kind: 'refused', refusal: 'seat-not-yours' });
  });

  it('applies a server event for the clock', () => {
    const drawn = applyEntry(
      makeMainPhase(0),
      { kind: 'clock' },
      { type: 'seat-taken-over', seat: 1, reason: 'turn-timer' },
      CONTEXT,
    );
    if (drawn.kind !== 'applied') throw new Error(drawn.kind);
    expect(drawn.record.outcome).toBeNull();
    expect(drawn.state.seats[1]?.controller).toStrictEqual({
      kind: 'taken-over',
      reason: 'turn-timer',
      since: MOMENT,
    });
  });

  it('writes no second move of a bot before the first has rested, whoever asks for it', () => {
    const state = makeMainPhase(1);
    const bot = { kind: 'bot', seat: 1 } as const;
    const first = makeRecord(state, bot, { type: 'end-turn' });
    const writeAfter = (milliseconds: number) =>
      applyEntry(
        state,
        bot,
        { type: 'end-turn' },
        {
          ...CONTEXT,
          records: [first],
          at: new Date(Date.parse(MOMENT) + milliseconds).toISOString(),
        },
      );
    expect(writeAfter(0)).toStrictEqual({ kind: 'too-soon' });
    expect(writeAfter(BOT_REST_MILLISECONDS - 1)).toStrictEqual({ kind: 'too-soon' });
    expect(writeAfter(BOT_REST_MILLISECONDS).kind).toBe('applied');
  });

  it('passes on the refusal the reducer gives once the entry was prepared', () => {
    const finished: GameState = { ...makeMainPhase(0), phase: 'finished' };
    expect(
      applyEntry(
        finished,
        { kind: 'clock' },
        { type: 'seat-taken-over', seat: 1, reason: 'turn-timer' },
        CONTEXT,
      ),
    ).toStrictEqual({ kind: 'refused', refusal: 'game-finished' });
  });
});

describe('selectGameStatus', () => {
  it('reads the stored status from the phase', () => {
    expect(selectGameStatus(makeLobby())).toBe('lobby');
    expect(selectGameStatus(makeMainPhase())).toBe('live');
    expect(selectGameStatus({ ...makeMainPhase(), phase: 'finished' })).toBe('finished');
  });
});

describe('appendToLoaded', () => {
  it('adds the record and carries the new revision and status', () => {
    const lobby = makeLobby();
    const loaded: LoadedGame = {
      game: {
        code: 'ABCDE',
        status: 'lobby',
        revision: 0,
        snapshot: JSON.stringify(lobby),
        hostSeat: 0,
        settings: lobby.settings,
        rematchCode: null,
        groupId: null,
      },
      records: [],
      state: lobby,
    };
    const main = { ...makeMainPhase(), revision: 1 };
    const record = makeRecord(lobby, { kind: 'clock' }, { type: 'game-started', roster: [] });
    expect(appendToLoaded(loaded, main, record)).toStrictEqual({
      game: { ...loaded.game, revision: 1, status: 'live' },
      records: [record],
      state: main,
    });
  });
});

describe('reuseLoaded', () => {
  const lobby = makeLobby();
  const game = {
    code: 'ABCDE',
    status: 'lobby',
    revision: 0,
    snapshot: JSON.stringify(lobby),
    hostSeat: 0,
    settings: lobby.settings,
    rematchCode: null,
    groupId: null,
  } as const;
  const loaded: LoadedGame = { game, records: [], state: lobby };

  it('keeps the state an earlier commit of the request loaded while the revision has not moved', () => {
    const moved = { ...game, hostSeat: 1 };
    expect(reuseLoaded(loaded, moved)).toStrictEqual({ ...loaded, game: moved });
  });

  it('asks for a fresh load when another request appended a record, or nothing was loaded', () => {
    expect(reuseLoaded(loaded, { ...game, revision: 1 })).toBeNull();
    expect(reuseLoaded(null, game)).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import type { ActionRecord } from '../action.types';
import type { GameSettings } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { IllegalStateError } from '../illegal-state.core';
import { reduceAll, reduceRecord } from '../reduce.core';
import { getEdgeBetween, makeRecord, makeSettings } from '../rules/game-fixture.test-utils';
import { createInitialState } from '../rules/initial-state.core';
import { selectSetupSeat } from '../rules/setup.core';
import { buildReplayView, foldReplay } from './replay-view.core';

const SPOTS: readonly (readonly [number, number])[] = [
  [30, 29],
  [12, 11],
  [41, 42],
  [3, 2],
];

function playShortGame(settings: GameSettings): {
  readonly initial: GameState;
  readonly records: ActionRecord[];
} {
  const initial = createInitialState(settings);
  const records: ActionRecord[] = [];
  const push = (state: GameState, record: ActionRecord): GameState => {
    const reduced = reduceRecord(state, record);
    if (reduced.kind === 'refused') throw new Error(reduced.refusal);
    records.push(record);
    return reduced.state;
  };
  const started = push(
    initial,
    makeRecord(
      initial,
      { kind: 'clock' },
      { type: 'game-started', roster: [{ kind: 'human' }, { kind: 'human' }] },
      { firstSeat: 0 },
    ),
  );
  SPOTS.reduce((state, [vertex, toward]) => {
    const seat = selectSetupSeat(state);
    const settled = push(
      state,
      makeRecord(state, { kind: 'seat', seat }, { type: 'place-settlement', vertex }),
    );
    return push(
      settled,
      makeRecord(
        settled,
        { kind: 'seat', seat },
        { type: 'place-road', edge: getEdgeBetween(settled, vertex, toward) },
      ),
    );
  }, started);
  return { initial, records };
}

const FINISHED_SETTINGS = makeSettings({ seatCount: 2, pointTarget: 2 });

// @FollowsBlueprint test-pure-unit
describe('foldReplay', () => {
  it('rebuilds the state at a revision from the records up to it', () => {
    const { initial, records } = playShortGame(FINISHED_SETTINGS);
    expect(foldReplay(initial, records, 3)).toStrictEqual(reduceAll(initial, records.slice(0, 3)));
    expect(foldReplay(initial, records, 3).revision).toBe(3);
    expect(foldReplay(initial, records, 0)).toBe(initial);
    expect(foldReplay(initial, records, records.length)).toStrictEqual(reduceAll(initial, records));
  });
});

describe('buildReplayView', () => {
  it('shows every hand of a finished game at the revision asked, with every record whole', () => {
    const { records } = playShortGame(FINISHED_SETTINGS);
    const view = buildReplayView({ code: 'ABCD', settings: FINISHED_SETTINGS, records }, 5);
    expect(view.revision).toBe(5);
    expect(view.state).toStrictEqual(
      reduceAll(createInitialState(FINISHED_SETTINGS), records.slice(0, 5)),
    );
    expect(view.records).toBe(records);
    const end = buildReplayView(
      { code: 'ABCD', settings: FINISHED_SETTINGS, records },
      records.length,
    );
    expect([end.state.phase, end.state.winner, end.state.seats[1]?.hand]).toEqual([
      'finished',
      0,
      { wheat: 3 },
    ]);
  });

  it('refuses a game still running, whose hands are still secret', () => {
    const running = makeSettings({ seatCount: 2, pointTarget: 3 });
    const { records } = playShortGame(running);
    expect(() => buildReplayView({ code: 'WXYZ', settings: running, records }, 2)).toThrow(
      new IllegalStateError('Game WXYZ is not finished, so it has no replay'),
    );
  });
});

import type { ActionRecord } from '@domain/action.types';
import { playCombinationGame } from '@domain/combinations/combination-game.test-utils';
import { reduceAll } from '@domain/reduce.core';
import { describe, expect, it } from 'vitest';
import {
  applyRecord,
  buildReplayTimeline,
  clampApplied,
  findTurnStart,
  readLastTurn,
  readStateAt,
  readTurnNumber,
} from './replay-timeline.core';

const GAME = playCombinationGame({ settings: {}, seed: 9, inspect: () => undefined });
const INITIAL = GAME.initial;
function buildTimeline() {
  return buildReplayTimeline(INITIAL, GAME.records, 10);
}

// @FollowsBlueprint test-pure-unit
describe('the timeline a replay steps through', () => {
  it('folds to the same state as the whole log at every step, from its nearest checkpoint', () => {
    for (const applied of [0, 1, 9, 10, 11, 37, GAME.records.length]) {
      expect(readStateAt(buildTimeline(), applied)).toStrictEqual(
        reduceAll(INITIAL, GAME.records.slice(0, applied)),
      );
    }
  });

  it('keeps one checkpoint per interval, the first being the state before any record', () => {
    expect(buildTimeline().checkpoints[0]).toBe(INITIAL);
    expect(buildTimeline().checkpoints).toHaveLength(Math.floor(GAME.records.length / 10) + 1);
    expect(buildTimeline().checkpoints[1]?.revision).toBe(10);
  });

  it('holds a step inside the log', () => {
    expect(clampApplied(buildTimeline(), -4)).toBe(0);
    expect(clampApplied(buildTimeline(), 2.6)).toBe(3);
    expect(clampApplied(buildTimeline(), 1e6)).toBe(GAME.records.length);
    expect(readStateAt(buildTimeline(), 1e6)).toStrictEqual(GAME.final);
  });

  it('marks where each turn starts, so a reader can jump to it', () => {
    const turns = buildTimeline().turnStarts.map((start) => start.turn);
    expect(turns).toStrictEqual(turns.toSorted((left, right) => left - right));
    expect(readLastTurn(buildTimeline())).toBe(readTurnNumber(GAME.final));
    const [, second] = buildTimeline().turnStarts;
    if (second === undefined) throw new Error('a finished game has turns');
    expect(findTurnStart(buildTimeline(), second.turn)).toBe(second.applied);
    expect(readTurnNumber(readStateAt(buildTimeline(), second.applied))).toBe(second.turn);
    expect(findTurnStart(buildTimeline(), 1e6)).toBe(GAME.records.length);
  });

  it('reads no turn in a log that never reached one', () => {
    const empty = buildReplayTimeline(INITIAL, []);
    expect(readLastTurn(empty)).toBe(0);
    expect(empty.turnStarts).toStrictEqual([]);
    expect(readTurnNumber(INITIAL)).toBe(0);
    expect(readStateAt(empty, 3)).toBe(INITIAL);
  });

  it('refuses a record the reducer refuses', () => {
    const [start] = GAME.records;
    if (start === undefined) throw new Error('a bot game starts with a record');
    const started = applyRecord(INITIAL, start);
    const early: ActionRecord = {
      ...start,
      revision: 2,
      actor: { kind: 'seat', seat: 0 },
      action: { type: 'end-turn' },
      outcome: null,
    };
    expect(() => applyRecord(started, early)).toThrow(/refused/u);
  });

  it('refuses a timeline that lost its first state', () => {
    expect(() => readStateAt({ ...buildTimeline(), checkpoints: [] }, 0)).toThrow(/first state/u);
  });
});

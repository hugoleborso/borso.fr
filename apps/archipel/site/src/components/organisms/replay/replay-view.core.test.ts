import type { ActionRecord } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import {
  findNextMark,
  findSeat,
  listAppliedCountsAfterRevisions,
  listSeatColours,
} from './replay-view.core';

const SEATS = [
  { seat: 1, nickname: 'Marc', botLevel: null, colour: 'white' },
  { seat: 0, nickname: 'Théo', botLevel: null, colour: 'red' },
] as const;

function recordAt(revision: number): ActionRecord {
  return {
    revision,
    actor: { kind: 'seat', seat: 0 },
    action: { type: 'end-turn' },
    outcome: null,
    at: '2026-12-01T10:00:00.000Z',
    revisionSeen: revision - 1,
  };
}

// @FollowsBlueprint test-pure-unit
describe('what the replay screen derives from a game', () => {
  it('orders the colours by seat for the board', () => {
    expect(listSeatColours(SEATS)).toStrictEqual(['red', 'white']);
  });

  it('finds the seat of a line, or none for the clock', () => {
    expect(findSeat(SEATS, 1)?.nickname).toBe('Marc');
    expect(findSeat(SEATS, null)).toBeNull();
  });

  it('places a mark right after each key revision and finds the next one', () => {
    const marks = listAppliedCountsAfterRevisions(
      [recordAt(1), recordAt(2), recordAt(3), recordAt(4)],
      [2, 4, 9],
    );
    expect(marks).toStrictEqual([2, 4]);
    expect(findNextMark(marks, 2)).toBe(4);
    expect(findNextMark(marks, 4)).toBeNull();
  });
});

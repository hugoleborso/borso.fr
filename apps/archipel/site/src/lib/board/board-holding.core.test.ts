import type { Action } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { readHeldChoice, readHeldMove } from './board-holding.core';
import { type BoardAddress, listBoardTargets } from './board-targets.core';

const VERTEX_ONE: BoardAddress = { kind: 'vertex', vertex: 1 };
const MOVE: Action = { type: 'move-defender', from: 1, to: 2 };
const PROMOTE: Action = { type: 'promote-defender', vertex: 1 };
const DISPLACE: Action = { type: 'displace-defender', from: 1, to: 2 };

function targetsOf(actions: readonly Action[], movingFrom: BoardAddress | null = null) {
  return listBoardTargets(actions, null, movingFrom);
}

function requireFirst<Item>([first]: readonly Item[]): Item {
  if (first === undefined) throw new Error('nothing to hold');
  return first;
}

// @FollowsBlueprint test-pure-unit
describe('readHeldMove', () => {
  const held = { moment: 'turn 4', from: VERTEX_ONE };

  it('keeps a move while its figure may still move, alone on its spot or with other actions', () => {
    expect(readHeldMove(held, 'turn 4', targetsOf([MOVE]))).toEqual(VERTEX_ONE);
    expect(readHeldMove(held, 'turn 4', targetsOf([PROMOTE, MOVE]))).toEqual(VERTEX_ONE);
    expect(readHeldMove(held, 'turn 4', targetsOf([{ ...MOVE, from: 3 }, MOVE]))).toEqual(
      VERTEX_ONE,
    );
  });

  it('forgets a move of another moment, and one its figure may no longer make', () => {
    expect(readHeldMove(held, 'turn 5', targetsOf([MOVE]))).toBeNull();
    expect(readHeldMove(held, 'turn 4', targetsOf([PROMOTE]))).toBeNull();
    expect(readHeldMove(held, 'turn 4', targetsOf([{ ...MOVE, from: 3 }]))).toBeNull();
    expect(readHeldMove(null, 'turn 4', targetsOf([MOVE]))).toBeNull();
  });
});

describe('readHeldChoice', () => {
  const target = requireFirst(targetsOf([PROMOTE, MOVE]));
  const held = { moment: 'turn 4', target };

  it('reads an open choice again among the targets of the new view', () => {
    const activate: Action = { type: 'activate-defender', vertex: 1 };
    const targets = targetsOf([{ ...PROMOTE, vertex: 7 }, PROMOTE, activate]);
    expect(readHeldChoice(held, 'turn 4', targets)?.actions).toEqual([PROMOTE, activate]);
  });

  it('forgets a choice of another moment, and one whose spot is no longer offered in its role', () => {
    expect(readHeldChoice(held, 'turn 5', [target])).toBeNull();
    expect(readHeldChoice(held, 'turn 4', targetsOf([MOVE]))).toBeNull();
    expect(readHeldChoice(held, 'turn 4', targetsOf([{ ...PROMOTE, vertex: 7 }]))).toBeNull();
    expect(readHeldChoice(null, 'turn 4', [target])).toBeNull();
  });

  it('keeps a choice between two moves to one spot', () => {
    const targets = targetsOf([MOVE, DISPLACE], VERTEX_ONE);
    const destination = targets.find((candidate) => candidate.role === 'move-destination');
    if (destination === undefined) throw new Error('no destination');
    expect(readHeldChoice({ moment: 'turn 4', target: destination }, 'turn 4', targets)).toBe(
      destination,
    );
  });
});

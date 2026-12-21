import type { Action } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import { readChoiceConcept, readChoiceLabelKey, readTargetLabelKey } from './board-labels.core';
import type { BoardTarget } from './board-targets.core';

const PIRATE: Action = { type: 'move-blocker', blocker: 'pirate', tile: 4 };
const ROBBER: Action = { type: 'move-blocker', blocker: 'blocker', tile: 4 };

function makeTarget(overrides: Partial<BoardTarget>): BoardTarget {
  return {
    address: { kind: 'vertex', vertex: 1 },
    actions: [],
    role: 'spot',
    labelType: 'place-city',
    canStartMove: false,
    ...overrides,
  };
}

// @FollowsBlueprint test-pure-unit
describe('readChoiceLabelKey', () => {
  it('names an action by its board action, and a pirate move apart from the robber', () => {
    expect(readChoiceLabelKey({ type: 'promote-defender', vertex: 1 })).toBe(
      'board.target.promote-defender',
    );
    expect(readChoiceLabelKey(ROBBER)).toBe('board.target.move-blocker');
    expect(readChoiceLabelKey(PIRATE)).toBe('board.target.move-pirate');
    expect(readChoiceLabelKey({ type: 'end-turn' })).toBe('board.moveTo');
  });
});

describe('readTargetLabelKey', () => {
  it('names a spot and a move source by their first action and a destination as a move', () => {
    expect(readTargetLabelKey(makeTarget({ actions: [] }))).toBe('board.target.place-city');
    expect(readTargetLabelKey(makeTarget({ actions: [PIRATE], labelType: 'move-blocker' }))).toBe(
      'board.target.move-pirate',
    );
    expect(
      readTargetLabelKey(
        makeTarget({
          actions: [{ type: 'move-ship', from: 1, to: 2 }],
          role: 'move-source',
          labelType: 'move-ship',
        }),
      ),
    ).toBe('board.target.move-ship');
    expect(readTargetLabelKey(makeTarget({ actions: [ROBBER], role: 'move-destination' }))).toBe(
      'board.moveTo',
    );
  });
});

describe('readChoiceConcept', () => {
  it('draws a progress card by its kind and any other action by its type', () => {
    expect(
      readChoiceConcept({ type: 'play-progress-card', card: { kind: 'blocker-sweep', tile: 2 } }),
    ).toBe('progress-card.blocker-sweep');
    expect(readChoiceConcept({ type: 'chase-blocker', defender: 3 })).toBe('action.chase-blocker');
  });
});

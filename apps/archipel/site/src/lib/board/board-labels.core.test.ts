import type { Action } from '@domain/action.types';
import { describe, expect, it } from 'vitest';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import {
  PAIRED_PICKS,
  readChoiceConcept,
  readChoiceLabelKey,
  readSecondStep,
  readTargetLabelKey,
} from './board-labels.core';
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
    expect(readTargetLabelKey(makeTarget({ actions: [ROBBER], role: 'move-in-progress' }))).toBe(
      'cancel',
    );
  });
});

describe('readChoiceConcept', () => {
  it('draws every move of the robber or the pirate by its piece', () => {
    const moves: readonly Action[] = [
      { type: 'move-blocker', blocker: 'blocker', tile: 2 },
      { type: 'move-blocker', blocker: 'pirate', tile: 2 },
      { type: 'play-progress-card', card: { kind: 'blocker-sweep', tile: 2 } },
    ];
    expect(moves.map(readChoiceConcept)).toEqual([
      'piece.blocker',
      'piece.pirate',
      'piece.blocker',
    ]);
  });

  it('draws the card of a free wall or a cheaper city by the piece it gives', () => {
    const plays: readonly Action[] = [
      { type: 'play-progress-card', card: { kind: 'free-city-wall', vertex: 2 } },
      { type: 'play-progress-card', card: { kind: 'cheaper-city', vertex: 2 } },
    ];
    expect(plays.map(readChoiceConcept)).toEqual(['action.build-city-wall', 'action.place-city']);
  });

  it('draws any other progress card by its kind and any other action by its type', () => {
    expect(
      readChoiceConcept({ type: 'play-progress-card', card: { kind: 'place-merchant', tile: 2 } }),
    ).toBe('progress-card.place-merchant');
    expect(readChoiceConcept({ type: 'chase-blocker', defender: 3 })).toBe('action.chase-blocker');
  });
});

describe('the second pick of a progress card', () => {
  const swap: Action = {
    type: 'play-progress-card',
    card: { kind: 'swap-number-tokens', tiles: [6, 10] },
  };
  const promotions: Action = {
    type: 'play-progress-card',
    card: { kind: 'free-promotions', defenders: [1, 2] },
  };

  it('says what the second spot does, never that something moves', () => {
    const labels = [swap, promotions].map((action) =>
      readTargetLabelKey(makeTarget({ actions: [action], role: 'move-destination' })),
    );
    expect(labels).toEqual(['board.second.swap-number-tokens', 'board.second.free-promotions']);
    const sweep: Action = {
      type: 'play-progress-card',
      card: { kind: 'blocker-sweep', tile: 2 },
    };
    expect(
      [[sweep], []].map((actions) =>
        readTargetLabelKey(makeTarget({ actions, role: 'move-destination' })),
      ),
    ).toEqual(['board.moveTo', 'board.moveTo']);
  });

  it('offers one more beside a card, and a move beside a defender', () => {
    const activate: Action = { type: 'activate-defender', vertex: 1 };
    expect(readSecondStep([promotions])).toEqual({
      concept: 'ui.increase',
      labelKey: 'board.oneMore',
    });
    expect(readSecondStep([activate])).toEqual({
      concept: 'action.move-defender',
      labelKey: 'board.startMove',
    });
    expect(readSecondStep([activate, promotions]).labelKey).toBe('board.oneMore');
  });

  it('has its words in both languages', () => {
    const keys = [
      'board.oneMore',
      ...PAIRED_PICKS.map((paired) => `board.second.${paired}` as const),
    ] as const;
    const missing = ['fr', 'en'].flatMap((lng) =>
      keys.filter((key) => !i18next.exists(key, { ns: 'game', lng })),
    );
    expect(missing).toEqual([]);
  });
});

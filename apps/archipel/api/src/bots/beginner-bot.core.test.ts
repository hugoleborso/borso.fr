import { describe, expect, it } from 'vitest';
import type { GameState } from '@domain/game-state.types';
import { makeMainPhase, withBuilding, withHand } from '@domain/rules/game-fixture.test-utils';
import { makeRushGame } from '@domain/rush/rush-fixture.test-utils';
import { viewOf } from './bot-game.test-utils';
import { BEGINNER_WEIGHTS, chooseBeginnerMove } from './beginner-bot.core';

function rollPhase(seat: number): GameState {
  const main = makeMainPhase(seat);
  return { ...main, phase: 'roll', turn: { seat, number: 1, hasRolled: false, buildWindow: null } };
}

// @FollowsBlueprint test-pure-unit
describe('BEGINNER_WEIGHTS', () => {
  it('never picks a move that answers someone, a decision or a move that could loop', () => {
    expect(BEGINNER_WEIGHTS['answer-trade']).toBe(0);
    expect(BEGINNER_WEIGHTS.discard).toBe(0);
    expect(BEGINNER_WEIGHTS['move-ship']).toBe(0);
    expect(BEGINNER_WEIGHTS['move-defender']).toBe(0);
    expect(BEGINNER_WEIGHTS['offer-trade']).toBe(0);
    expect(BEGINNER_WEIGHTS.roll).toBeGreaterThan(BEGINNER_WEIGHTS['end-turn']);
    expect(BEGINNER_WEIGHTS['place-city']).toBeGreaterThan(BEGINNER_WEIGHTS['trade-with-bank']);
  });
});

describe('chooseBeginnerMove', () => {
  it('walks the weights to the move the draw falls on', () => {
    const ready = withHand(withBuilding(makeMainPhase(0), 0, 30), 0, { wheat: 2, ore: 3 });
    const view = viewOf(ready, 0);
    expect(view.legalActions.map((action) => action.type)).toEqual(['end-turn', 'place-city']);
    expect(chooseBeginnerMove(view, () => 0)).toEqual({ type: 'end-turn' });
    expect(chooseBeginnerMove(view, () => 4 / 12 - 0.001)).toEqual({ type: 'end-turn' });
    expect(chooseBeginnerMove(view, () => 4 / 12)).toEqual({ type: 'place-city', vertex: 30 });
    expect(chooseBeginnerMove(view, () => 0.999)).toEqual({ type: 'place-city', vertex: 30 });
  });

  it('rolls almost always before anything else', () => {
    expect(chooseBeginnerMove(viewOf(rollPhase(0), 0), () => 0.5)).toEqual({ type: 'roll' });
  });

  it('votes done in a live rush and rests once it has voted', () => {
    const rush = makeRushGame();
    expect(chooseBeginnerMove(viewOf(rush, 1), () => 0.5)).toEqual({ type: 'vote-done' });
    const voted = { ...rush, rush: { ...rush.rush, votedDone: [1] } };
    expect(chooseBeginnerMove(viewOf(voted, 1), () => 0.5)).toBeNull();
  });

  it('chooses nothing when nothing is its to play', () => {
    expect(chooseBeginnerMove(viewOf(makeMainPhase(0), 2), () => 0.5)).toBeNull();
  });
});

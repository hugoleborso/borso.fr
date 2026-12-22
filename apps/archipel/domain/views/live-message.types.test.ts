import { describe, expect, it } from 'vitest';
import type { GameState } from '../game-state.types';
import { type LiveMessage, REACTIONS } from './live-message.types';
import type { SeatView } from './seat-view.types';

type IsNever<Type> = [Type] extends [never] ? true : false;

type PushedView = Extract<LiveMessage, { readonly kind: 'view' }>['view'];

// @FollowsBlueprint test-pure-unit
describe('the messages the socket pushes', () => {
  it('carry a seat view and never the whole game state, which holds every hand', () => {
    const isSeatView: IsNever<Exclude<PushedView, SeatView>> = true;
    const isFreeOfGameState: IsNever<Extract<PushedView, GameState>> = true;
    expect([isSeatView, isFreeOfGameState]).toEqual([true, true]);
  });

  it('offer each quick reaction once', () => {
    expect(new Set(REACTIONS).size).toBe(REACTIONS.length);
  });
});

import { describe, expect, it } from 'vitest';
import type {
  CitiesPublicState,
  CitiesSeatPublicState,
  SeaPublicState,
  SeatPublicState,
  SeatView,
} from './seat-view.types';

type IsNever<Type> = [Type] extends [never] ? true : false;

// @FollowsBlueprint test-pure-unit
describe('the view a seat, a spectator or a bot receives', () => {
  it('carries no deck, so no reader learns the order or the makeup of what is left to draw', () => {
    const isFreeOfDecks: IsNever<Extract<keyof SeatView, 'decks'>> = true;
    expect(isFreeOfDecks).toBe(true);
  });

  it('shows the other seats only as counts, never their cards', () => {
    const isFreeOfHands: IsNever<
      Extract<keyof SeatPublicState, 'hand' | 'developmentCards' | 'thisTurn'>
    > = true;
    expect(isFreeOfHands).toBe(true);
  });

  it('keeps the pool of hidden sea tiles out of the view', () => {
    const isFreeOfHiddenTiles: IsNever<Extract<keyof SeaPublicState, 'hiddenTiles'>> = true;
    expect(isFreeOfHiddenTiles).toBe(true);
  });

  it('keeps the progress decks and every seat’s progress cards out of the view', () => {
    const isFreeOfProgressDecks: IsNever<Extract<keyof CitiesPublicState, 'progressDecks'>> = true;
    const isFreeOfProgressHands: IsNever<Extract<keyof CitiesSeatPublicState, 'progressCards'>> =
      true;
    expect([isFreeOfProgressDecks, isFreeOfProgressHands]).toEqual([true, true]);
  });
});

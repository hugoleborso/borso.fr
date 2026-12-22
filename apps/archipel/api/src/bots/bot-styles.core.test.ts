import { describe, expect, it } from 'vitest';
import { BOT_STYLES } from '@domain/game-settings.types';
import { STYLE_WEIGHTS } from './bot-styles.core';

// @FollowsBlueprint test-exhaustive-domain
describe('STYLE_WEIGHTS', () => {
  it('names one weight set per style, ported from the source bots', () => {
    expect(BOT_STYLES.map((style) => STYLE_WEIGHTS[style].resources)).toEqual([
      { wood: 1.0, brick: 1.0, wool: 0.85, wheat: 1.15, ore: 1.15 },
      { wood: 0.7, brick: 0.7, wool: 0.7, wheat: 1.45, ore: 1.55 },
      { wood: 1.45, brick: 1.45, wool: 0.8, wheat: 0.9, ore: 0.75 },
    ]);
  });

  it('makes the builder rush cities and the cautious seat spread its roads', () => {
    const { merchant, builder, cautious } = STYLE_WEIGHTS;
    expect(builder.cityReady).toBeGreaterThan(merchant.cityReady);
    expect(cautious.roadLength).toBeGreaterThan(merchant.roadLength);
    expect(cautious.reachableSpots).toBeGreaterThan(builder.reachableSpots);
    expect(merchant).toMatchObject({ production: 0.9, developmentPurchase: 2.2, cityReady: 3.0 });
  });
});

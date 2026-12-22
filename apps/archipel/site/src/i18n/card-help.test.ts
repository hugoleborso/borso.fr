import type { NumberToken, TileId } from '@domain/board/board.types';
import { readNumberToken } from '@domain/board/coast.core';
import {
  makeCitiesMain,
  withCities,
  withCitiesSeat,
} from '@domain/cities/cities-fixture.test-utils';
import { IMPROVEMENT_TRACKS, PROGRESS_CARDS } from '@domain/cities/cities.types';
import { countCitiesPoints } from '@domain/cities/city-points.core';
import { BANK_GIFT_CARDS, FREE_ROADS } from '@domain/cities/progress-card.core';
import { GIFT_CARDS } from '@domain/cities/progress-politics.core';
import {
  CHEAPER_CITY_COST,
  FREE_PROMOTIONS,
  IMPROVEMENT_DISCOUNT,
} from '@domain/cities/progress-science.core';
import { CARDS_TAKEN_FROM_LEADER } from '@domain/cities/progress-trade.core';
import { DEVELOPMENT_CARDS, type GameState } from '@domain/game-state.types';
import { DISCARD_SHARE_DIVISOR } from '@domain/rules/blocker.core';
import { ROAD_BUILDING_ROADS } from '@domain/rules/development-card.core';
import {
  act,
  makeMainPhase,
  refusalOf,
  withDevelopmentCards,
  withHand,
} from '@domain/rules/game-fixture.test-utils';
import { CHEAP_TRADE_RATE } from '@domain/rules/trade-rate.core';
import { countPublicVictoryPoints, countVictoryPoints } from '@domain/rules/victory.core';
import { YEAR_OF_PLENTY_PICKS } from '@site/lib/card-refusal.core';
import { describe, expect, it } from 'vitest';
import englishCities from './en/cities.json';
import englishGame from './en/game.json';
import frenchCities from './fr/cities.json';
import frenchGame from './fr/game.json';

const SEAT = 0;
const LONGEST_SENTENCE_ON_TWO_LINES = 95;
const PROGRESS_KINDS = IMPROVEMENT_TRACKS.flatMap((track) => PROGRESS_CARDS[track]);

const HELP_BY_LOCALE = {
  fr: { ...frenchGame.development.help, ...frenchCities.progress.help },
  en: { ...englishGame.development.help, ...englishCities.progress.help },
} as const;

const CITIES = makeCitiesMain(SEAT);

function countCardPoints(): number {
  const state = withDevelopmentCards(makeMainPhase(SEAT), SEAT, { 'victory-point': 1 });
  return countVictoryPoints(state, SEAT) - countPublicVictoryPoints(state, SEAT);
}

function countRevealedPoints(): number {
  return countCitiesPoints(withCitiesSeat(CITIES, SEAT, { progressVictoryPoints: 1 }), SEAT);
}

function countMerchantPoints(): number {
  return countCitiesPoints(withCities(CITIES, { merchant: { tile: 0, seat: SEAT } }), SEAT);
}

function listTokens(state: GameState): readonly { tile: TileId; token: NumberToken }[] {
  return state.board.tiles.flatMap((tile) => {
    const token = readNumberToken(tile.face);
    return token === null ? [] : [{ tile: tile.id, token }];
  });
}

function listFixedTokens(): readonly number[] {
  const holding = withCitiesSeat(CITIES, SEAT, { progressCards: { 'swap-number-tokens': 1 } });
  const tokens = listTokens(holding);
  const isFixed = (tile: TileId) =>
    tokens.every(
      (other) =>
        refusalOf(holding, SEAT, {
          type: 'play-progress-card',
          card: { kind: 'swap-number-tokens', tiles: [tile, other.tile] },
        }) !== null,
    );
  const fixed = tokens.filter(({ tile }) => isFixed(tile)).map(({ token }) => token);
  return [...new Set(fixed)].toSorted((left, right) => left - right);
}

const NUMBERS_OF_THE_RULES: Readonly<
  Partial<Record<keyof (typeof HELP_BY_LOCALE)['fr'], readonly (number | undefined)[]>>
> = {
  'road-building': [ROAD_BUILDING_ROADS],
  'year-of-plenty': [YEAR_OF_PLENTY_PICKS],
  'victory-point': [countCardPoints()],
  'swap-number-tokens': listFixedTokens(),
  'cheaper-improvement': [IMPROVEMENT_DISCOUNT],
  'double-wheat': [BANK_GIFT_CARDS],
  'cheaper-city': [CHEAPER_CITY_COST.wheat, CHEAPER_CITY_COST.ore],
  'double-ore': [BANK_GIFT_CARDS],
  'free-roads': [FREE_ROADS],
  'free-promotions': [FREE_PROMOTIONS],
  'science-victory-point': [countRevealedPoints()],
  'take-from-leader': [CARDS_TAKEN_FROM_LEADER],
  'place-merchant': [countMerchantPoints(), CHEAP_TRADE_RATE, 1],
  'cheap-trades': [CHEAP_TRADE_RATE, 1],
  'collect-gifts': [GIFT_CARDS],
  'politics-victory-point': [countRevealedPoints()],
};

// @FollowsBlueprint test-exhaustive-domain
describe.each(['fr', 'en'] as const)('the sentence that explains each card, in %s', (locale) => {
  const help = HELP_BY_LOCALE[locale];

  it.each([...DEVELOPMENT_CARDS, ...PROGRESS_KINDS])(
    'says in one short sentence what %s does',
    (kind) => {
      expect(help[kind]).toMatch(/^\p{Lu}[^.!?]+\.$/u);
      expect(help[kind].length).toBeLessThanOrEqual(LONGEST_SENTENCE_ON_TWO_LINES);
    },
  );

  it.each([...DEVELOPMENT_CARDS, ...PROGRESS_KINDS])(
    'states the numbers the rules apply to %s, and no other',
    (kind) => {
      const stated = [...help[kind].matchAll(/\d+/g)].map(([digits]) => Number(digits));
      expect(stated).toStrictEqual(NUMBERS_OF_THE_RULES[kind] ?? []);
    },
  );
});

describe('the words of the sentences', () => {
  it('say half for a sabotage because the rules divide the hand by two', () => {
    expect(DISCARD_SHARE_DIVISOR).toBe(2);
    expect(HELP_BY_LOCALE.fr.sabotage).toContain('la moitié');
    expect(HELP_BY_LOCALE.en.sabotage).toContain('half');
  });

  it('say up to one resource per player for a forced exchange, because the last resource ends it', () => {
    const givers = [1, 2].reduce(
      (state, giver) => withHand(state, giver, { coin: 1 }),
      withCitiesSeat(CITIES, SEAT, { progressCards: { 'forced-exchange': 1 } }),
    );
    const askedWith = (wool: number) =>
      act(withHand(givers, SEAT, { wool }), SEAT, {
        type: 'play-progress-card',
        card: { kind: 'forced-exchange' },
      }).pending.length;
    expect([askedWith(1), askedWith(2)]).toStrictEqual([1, 2]);
    expect(HELP_BY_LOCALE.fr['forced-exchange']).toContain('jusqu’à une ressource par joueur');
    expect(HELP_BY_LOCALE.en['forced-exchange']).toContain('up to one resource per player');
  });
});

import { derivePositionKey } from '@domain/position-key.core';
import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { buildLine, buildOpening } from '@/openings-lookup/openings.test-utils';
import { buildOpeningIndex } from '@/openings-lookup/opening-lookup.core';
import {
  canCompareOpenings,
  hasOpeningToName,
  mapOpeningByCardId,
  mapOpeningByGameId,
  mapOpeningNameById,
  pickOpeningIds,
} from './opening-record.core';
import { buildPlayedGame, buildPlayedGames } from './played-game.test-utils';

const INDEX = buildOpeningIndex([buildOpening('French Defense', [['French Defense', 'e4 e6']])]);
const FRENCH = { openingId: 'french-defense', openingName: 'French Defense' };

function buildNameCardId(moves: string): string {
  const game = new Chess();
  for (const san of moves.split(' ')) game.move(san);
  return `name:${derivePositionKey(game.fen())}`;
}

// @FollowsBlueprint test-pure-unit
describe('mapOpeningByGameId', () => {
  it('leaves out the games of no known opening', () => {
    const french = buildPlayedGame('a', { movesUci: buildLine(['', 'e4 e6 d4']).movesUci });
    const other = buildPlayedGame('b', { movesUci: buildLine(['', 'a4 a5']).movesUci });
    const openings = mapOpeningByGameId([french, other], INDEX);
    expect([...openings.keys()]).toEqual(['a']);
    expect(openings.get('a')).toMatchObject(FRENCH);
  });
});

describe('mapOpeningByCardId', () => {
  it('reads the opening of the name cards only', () => {
    const cardId = buildNameCardId('e4 e6');
    const events = [cardId, cardId, buildNameCardId('a4 a5'), 'trap:abc', 'nonsense'];
    const openings = mapOpeningByCardId(
      events.map((known) => ({ cardId: known })),
      INDEX,
    );
    expect([...openings.keys()]).toEqual([cardId]);
    expect(openings.get(cardId)).toMatchObject(FRENCH);
  });
});

function buildAnswers(names: number, others: number) {
  const nameAnswer = { cardId: buildNameCardId('e4 e6') };
  return [
    ...Array.from({ length: names }, () => nameAnswer),
    ...Array.from({ length: others }, () => ({ cardId: 'trap:abc' })),
  ];
}

describe('hasOpeningToName', () => {
  it('needs a game or an answer to a name card', () => {
    expect(hasOpeningToName([], buildAnswers(0, 3))).toBe(false);
    expect(hasOpeningToName([], buildAnswers(1, 0))).toBe(true);
    expect(hasOpeningToName(buildPlayedGames(1, 'a'), [])).toBe(true);
    expect(hasOpeningToName([], [{ cardId: 'nonsense' }])).toBe(false);
  });
});

describe('canCompareOpenings', () => {
  it('needs 8 games and 8 answers to name cards', () => {
    const games = buildPlayedGames(8, 'a');
    expect(canCompareOpenings(games, buildAnswers(8, 0))).toBe(true);
    expect(canCompareOpenings(games, buildAnswers(7, 5))).toBe(false);
    expect(canCompareOpenings(games.slice(1), buildAnswers(8, 0))).toBe(false);
  });
});

describe('the maps by opening', () => {
  const byGame = new Map([['a', { ...FRENCH, lineName: 'French Defense' }]]);
  const byCard = new Map([
    ['b', { openingId: 'ruy-lopez', openingName: 'Ruy Lopez', lineName: 'Ruy Lopez' }],
  ]);

  it('keeps the opening id of each key', () => {
    expect(pickOpeningIds(byGame)).toEqual(new Map([['a', 'french-defense']]));
  });

  it('names each opening from every record', () => {
    expect(mapOpeningNameById([byGame, byCard])).toEqual(
      new Map([
        ['french-defense', 'French Defense'],
        ['ruy-lopez', 'Ruy Lopez'],
      ]),
    );
  });
});

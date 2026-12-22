import { derivePositionKey } from '@domain/position-key.core';
import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { buildLine, buildOpening } from '@/openings-lookup/openings.test-utils';
import { buildOpeningIndex } from '@/openings-lookup/opening-lookup.core';
import {
  countNameAnswers,
  mapOpeningByCardId,
  mapOpeningByGameId,
  mapOpeningNameById,
  pickOpeningIds,
} from './opening-record.core';
import { buildPlayedGame } from './played-game.test-utils';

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

describe('countNameAnswers', () => {
  it('counts every answer to a name card', () => {
    const cardId = buildNameCardId('e4 e6');
    expect(countNameAnswers([{ cardId }, { cardId }, { cardId: 'trap:abc' }])).toBe(2);
    expect(countNameAnswers([{ cardId: 'nonsense' }])).toBe(0);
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

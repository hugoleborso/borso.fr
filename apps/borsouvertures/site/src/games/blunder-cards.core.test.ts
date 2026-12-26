import { describe, expect, it } from 'vitest';
import { isPositionKey, derivePositionKey } from '@domain/position-key.core';
import { parseCardId } from '@domain/review-event.core';
import {
  buildBlunderCardId,
  decideBlunderCost,
  HURRIED_UNDER_SECONDS,
  isPlayedInAHurry,
  listBlunderCards,
} from './blunder-cards.core';
import english from '@/i18n/en.json';
import french from '@/i18n/fr.json';
import { BLUNDERS_PAY_LESS_FROM_DAY, computeCardPoints } from '@/ratings/points.core';
import { buildAnalysis, buildBlunder, buildPlayedGame, FEN_BEFORE_QH5 } from './games.test-utils';

// @FollowsBlueprint test-pure-unit
describe('listBlunderCards', () => {
  it('asks for a better move from the position the opponent just made', () => {
    expect(listBlunderCards([buildPlayedGame()], [buildAnalysis()])).toEqual([
      {
        cardId: 'blunder:chesscom-live-1001-5',
        skill: 'blunders',
        rating: 1310,
        board: {
          fen: FEN_BEFORE_QH5,
          orientation: 'black',
          introMoveUci: 'd1h5',
          arePiecesHidden: false,
        },
        steps: [
          {
            kind: 'moves',
            prompt: { kind: 'key', key: 'games.blunder.prompt' },
            solutionUci: ['g7g6'],
            acceptedFirstMovesUci: ['g7g6', 'd8e7'],
            feedback: null,
          },
        ],
        explanation: {
          kind: 'key',
          key: 'games.blunder.cost.even-to-loss',
          values: {
            played: 'Nf6',
            better: 'g6',
            playedInFrench: 'Cf6',
            betterInFrench: 'g6',
            before: 48,
            after: 0,
          },
        },
        sourceUrl: 'https://www.chess.com/game/live/1001',
      },
    ]);
  });

  it('words a miss with the error of the opponent, never as a blunder, under the same id', () => {
    const miss = buildBlunder({ kind: 'miss' });
    const [card] = listBlunderCards([buildPlayedGame()], [buildAnalysis({ blunders: [miss] })]);
    const error = { en: 'Qh5', fr: 'Dh5' };
    expect(card?.cardId).toBe('blunder:chesscom-live-1001-5');
    expect(card?.steps[0]).toMatchObject({
      prompt: { kind: 'key', key: 'games.miss.prompt', values: { error } },
      acceptedFirstMovesUci: ['g7g6', 'd8e7'],
    });
    expect(card?.explanation).toEqual({
      kind: 'key',
      key: 'games.miss.explanation',
      values: {
        error,
        played: { en: 'Nf6', fr: 'Cf6' },
        better: { en: 'g6', fr: 'g6' },
        before: 48,
        after: 0,
      },
    });
  });

  it('pays a miss the 10 points of a blunder', () => {
    const replays = [buildBlunder(), buildBlunder({ ply: 3, kind: 'miss' })];
    const cards = listBlunderCards([buildPlayedGame()], [buildAnalysis({ blunders: replays })]);
    const points = cards.map(({ cardId }) =>
      computeCardPoints({
        cardId,
        cardRating: null,
        skillRating: 1200,
        day: BLUNDERS_PAY_LESS_FROM_DAY,
      }),
    );
    expect(points).toEqual([10, 10]);
  });

  it.each([english.games.miss, french.games.miss])(
    'never calls a miss a blunder in %o',
    (texts) => {
      expect(JSON.stringify(texts)).not.toMatch(/blunder|gaffe/iu);
      expect(texts.prompt).toContain('{{error}}');
      expect(texts.explanation).toContain('{{error}}');
    },
  );

  it('shows no move of the opponent before the first move of the game', () => {
    const [card] = listBlunderCards(
      [buildPlayedGame({ readerSide: 'white' })],
      [
        buildAnalysis({
          blunders: [
            buildBlunder({
              ply: 0,
              fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
              playedUci: 'e2e4',
              bestUci: 'd2d4',
            }),
          ],
        }),
      ],
    );
    expect(card?.board).toEqual({
      fen: 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
      orientation: 'white',
      introMoveUci: null,
      arePiecesHidden: false,
    });
  });

  it('makes no card of a blunder played in a hurry, nor of a game not analysed', () => {
    const hurried = buildPlayedGame({ clockSecondsByPly: [60, 60, 50, 9.9, 40, 5, 30] });
    expect(listBlunderCards([hurried], [buildAnalysis()])).toEqual([]);
    expect(listBlunderCards([buildPlayedGame()], [])).toEqual([]);
  });
});

describe('isPlayedInAHurry', () => {
  const game = buildPlayedGame({ clockSecondsByPly: [1, 10, 2, 9.9, 3, 4] });

  it('reads the clock the reader had when his turn came', () => {
    expect(HURRIED_UNDER_SECONDS).toBe(10);
    expect(isPlayedInAHurry(game, 3)).toBe(false);
    expect(isPlayedInAHurry(game, 5)).toBe(true);
  });

  it('is false for a first move and for a game without a clock', () => {
    expect(isPlayedInAHurry(game, 1)).toBe(false);
    expect(isPlayedInAHurry(buildPlayedGame({ clockSecondsByPly: null }), 5)).toBe(false);
  });
});

describe('decideBlunderCost', () => {
  it.each([
    [95, 65, 'win-to-smaller-win'],
    [65, 64.9, 'win-to-even'],
    [65, 35, 'win-to-even'],
    [65, 34.9, 'win-to-loss'],
    [64.9, 20, 'even-to-worse'],
    [35, 20, 'even-to-worse'],
    [35, 19.9, 'even-to-loss'],
    [34.9, 19.9, 'worse-to-loss'],
  ])('reads %d then %d as %s', (before, after, cost) => {
    expect(decideBlunderCost(before, after)).toBe(cost);
  });

  it('has a sentence for each cost', () => {
    expect(Object.keys(english.games.blunder.cost)).toEqual([
      'win-to-smaller-win',
      'win-to-even',
      'win-to-loss',
      'even-to-worse',
      'even-to-loss',
      'worse-to-loss',
    ]);
  });

  it.each([
    [90, 70, 'games.blunder.cost.win-to-smaller-win'],
    [90, 50, 'games.blunder.cost.win-to-even'],
    [90, 10, 'games.blunder.cost.win-to-loss'],
    [50, 30, 'games.blunder.cost.even-to-worse'],
    [30, 10, 'games.blunder.cost.worse-to-loss'],
  ])('words %d then %d with %s', (winningPercentBefore, winningPercentAfter, key) => {
    const blunder = buildBlunder({ winningPercentBefore, winningPercentAfter });
    const [card] = listBlunderCards([buildPlayedGame()], [buildAnalysis({ blunders: [blunder] })]);
    expect(card?.explanation).toMatchObject({ key });
  });
});

describe('buildBlunderCardId', () => {
  it.each(['chesscom-live-1001', 'lichess-inVent01'])('is a card id for %s', (gameId) => {
    expect(parseCardId(buildBlunderCardId(gameId, 12))).toEqual({
      kind: 'blunder',
      deckId: null,
      subject: `${gameId}-12`,
    });
  });

  it('sits beside a position the application can name', () => {
    expect(isPositionKey(derivePositionKey(buildBlunder().fen))).toBe(true);
  });
});

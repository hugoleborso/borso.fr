import { describe, expect, it } from 'vitest';
import {
  type BoardSquareLayers,
  buildBoardSquareStyles,
  buildHighlightStyles,
} from './board-square-styles.utils';

const LIGHT_HIGHLIGHT = '#ffe680';
const DARK_HIGHLIGHT = '#ffc93d';
const DOT = 'radial-gradient(circle, rgba(17, 17, 17, 0.26) 21%, transparent 22%)';
const RING = 'radial-gradient(circle, transparent 74%, rgba(17, 17, 17, 0.26) 75%)';
const CHECK =
  'radial-gradient(circle, rgba(213, 43, 30, 0.95) 0%, rgba(213, 43, 30, 0.65) 40%, transparent 72%)';
const MARK = 'rgba(213, 43, 30, 0.6)';
const QUEUED = 'rgba(58, 96, 168, 0.65)';

const NO_LAYERS: BoardSquareLayers = {
  givenStyles: {},
  playedSquares: null,
  selectedSquare: null,
  targets: [],
  checkedKingSquares: [],
  markedSquares: [],
  queuedSquares: [],
  lightHighlight: LIGHT_HIGHLIGHT,
  darkHighlight: DARK_HIGHLIGHT,
};

// @FollowsBlueprint test-pure-unit
describe('buildBoardSquareStyles', () => {
  it('styles nothing on a quiet board', () => {
    expect(buildBoardSquareStyles(NO_LAYERS)).toEqual({});
  });

  it('highlights both squares of the last move and the selected piece', () => {
    expect(
      buildBoardSquareStyles({
        ...NO_LAYERS,
        playedSquares: { fromSquare: 'e2', toSquare: 'e4' },
        selectedSquare: 'g1',
      }),
    ).toEqual({
      e2: { backgroundColor: LIGHT_HIGHLIGHT },
      e4: { backgroundColor: LIGHT_HIGHLIGHT },
      g1: { backgroundColor: DARK_HIGHLIGHT },
    });
  });

  it('tells a dark square from a light one on every file and rank', () => {
    const { a1, b1, h8, h7 } = buildBoardSquareStyles({
      ...NO_LAYERS,
      playedSquares: { fromSquare: 'a1', toSquare: 'b1' },
      selectedSquare: 'h8',
    });
    expect([a1, b1, h8, h7]).toEqual([
      { backgroundColor: DARK_HIGHLIGHT },
      { backgroundColor: LIGHT_HIGHLIGHT },
      { backgroundColor: DARK_HIGHLIGHT },
      undefined,
    ]);
  });

  it('draws a dot on a legal empty square and a ring on a legal capture', () => {
    expect(
      buildBoardSquareStyles({
        ...NO_LAYERS,
        targets: [
          { square: 'e5', isCapture: false, isPromotion: false },
          { square: 'd5', isCapture: true, isPromotion: false },
        ],
      }),
    ).toEqual({
      e5: { backgroundImage: DOT, touchAction: 'none' },
      d5: { backgroundImage: RING, touchAction: 'none' },
    });
  });

  it('glows under a king in check and fills a marked square', () => {
    expect(
      buildBoardSquareStyles({ ...NO_LAYERS, checkedKingSquares: ['e1'], markedSquares: ['d4'] }),
    ).toEqual({ e1: { backgroundImage: CHECK }, d4: { backgroundColor: MARK } });
  });

  it('fills the squares of a move that waits its turn over the last move', () => {
    expect(
      buildBoardSquareStyles({
        ...NO_LAYERS,
        playedSquares: { fromSquare: 'e2', toSquare: 'e4' },
        queuedSquares: ['e4', 'd5'],
      }),
    ).toEqual({
      e2: { backgroundColor: LIGHT_HIGHLIGHT },
      e4: { backgroundColor: QUEUED },
      d5: { backgroundColor: QUEUED },
    });
  });

  it('keeps the styles it is given and lays its own over them', () => {
    expect(
      buildBoardSquareStyles({
        ...NO_LAYERS,
        givenStyles: { e4: { backgroundColor: 'blue', opacity: 0.5 } },
        playedSquares: { fromSquare: 'e2', toSquare: 'e4' },
        markedSquares: ['e2'],
        targets: [{ square: 'e4', isCapture: true, isPromotion: false }],
      }),
    ).toEqual({
      e2: { backgroundColor: MARK },
      e4: {
        backgroundColor: LIGHT_HIGHLIGHT,
        opacity: 0.5,
        backgroundImage: RING,
        touchAction: 'none',
      },
    });
  });
});

describe('buildHighlightStyles', () => {
  it('paints each square in the highlight of its shade and nothing else', () => {
    const pair = { lightHighlight: LIGHT_HIGHLIGHT, darkHighlight: DARK_HIGHLIGHT };
    expect(buildHighlightStyles(['e2', 'e3'], pair)).toEqual({
      e2: { backgroundColor: LIGHT_HIGHLIGHT },
      e3: { backgroundColor: DARK_HIGHLIGHT },
    });
    expect(buildHighlightStyles([], pair)).toEqual({});
  });
});

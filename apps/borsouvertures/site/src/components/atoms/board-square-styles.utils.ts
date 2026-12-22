import type { CSSProperties } from 'react';
import type { BoardTarget, PlayedSquares } from './board-moves.utils';

export interface HighlightPair {
  lightHighlight: string;
  darkHighlight: string;
}

export interface BoardSquareLayers extends HighlightPair {
  givenStyles: Readonly<Record<string, CSSProperties>>;
  playedSquares: PlayedSquares | null;
  selectedSquare: string | null;
  targets: readonly BoardTarget[];
  checkedKingSquares: readonly string[];
  markedSquares: readonly string[];
  queuedSquares: readonly string[];
}

const FILES = 'abcdefgh';
const HINT_INK = 'rgba(17, 17, 17, 0.26)';
const DOT_IMAGE = `radial-gradient(circle, ${HINT_INK} 21%, transparent 22%)`;
const RING_IMAGE = `radial-gradient(circle, transparent 74%, ${HINT_INK} 75%)`;
const CHECK_IMAGE =
  'radial-gradient(circle, rgba(213, 43, 30, 0.95) 0%, rgba(213, 43, 30, 0.65) 40%, transparent 72%)';
const MARK_COLOUR = 'rgba(213, 43, 30, 0.6)';
const QUEUED_COLOUR = 'rgba(58, 96, 168, 0.65)';

type SquareStyles = Record<string, CSSProperties>;

function paint(styles: SquareStyles, square: string, layer: CSSProperties): SquareStyles {
  return { ...styles, [square]: { ...styles[square], ...layer } };
}

function paintAll(
  styles: SquareStyles,
  squares: readonly string[],
  layer: CSSProperties,
): SquareStyles {
  return squares.reduce((painted, square) => paint(painted, square, layer), styles);
}

function listPlayedSquares(playedSquares: PlayedSquares | null): string[] {
  return playedSquares === null ? [] : [playedSquares.fromSquare, playedSquares.toSquare];
}

function listSelected(selectedSquare: string | null): string[] {
  return selectedSquare === null ? [] : [selectedSquare];
}

const COLOUR_COUNT = 2;

function isDarkSquare(square: string): boolean {
  return (FILES.indexOf(square.charAt(0)) + Number(square.charAt(1))) % COLOUR_COUNT === 1;
}

function selectHighlight(square: string, pair: HighlightPair): string {
  return isDarkSquare(square) ? pair.darkHighlight : pair.lightHighlight;
}

function highlightAll(
  styles: SquareStyles,
  squares: readonly string[],
  pair: HighlightPair,
): SquareStyles {
  return squares.reduce(
    (painted, square) =>
      paint(painted, square, {
        backgroundColor: selectHighlight(square, pair),
      }),
    styles,
  );
}

// @FollowsBlueprint utils-pure-module
export function buildBoardSquareStyles(layers: BoardSquareLayers): SquareStyles {
  const highlighted = highlightAll(
    layers.givenStyles,
    [...listPlayedSquares(layers.playedSquares), ...listSelected(layers.selectedSquare)],
    layers,
  );
  const marked = paintAll(highlighted, layers.markedSquares, { backgroundColor: MARK_COLOUR });
  const queued = paintAll(marked, layers.queuedSquares, { backgroundColor: QUEUED_COLOUR });
  const checked = paintAll(queued, layers.checkedKingSquares, { backgroundImage: CHECK_IMAGE });
  return layers.targets.reduce(
    (painted, target) =>
      paint(painted, target.square, {
        backgroundImage: target.isCapture ? RING_IMAGE : DOT_IMAGE,
        touchAction: 'none',
      }),
    checked,
  );
}

export function buildHighlightStyles(
  squares: readonly string[],
  pair: HighlightPair,
): SquareStyles {
  return highlightAll({}, squares, pair);
}

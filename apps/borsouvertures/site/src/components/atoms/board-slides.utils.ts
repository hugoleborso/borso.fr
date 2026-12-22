import type { Side } from '@/state/persistedState.utils';
import { type PieceCode, readBoardPlacement } from './board-placement.utils';
import { type BoardPoint, locateCell } from './board-pointer.utils';

export interface PieceSlide {
  fromSquare: string;
  toSquare: string;
  takenPiece: PieceCode | null;
}

interface PlacedPiece {
  square: string;
  piece: PieceCode;
}

const LONGEST_SLIDE_LIST = 4;
const SQUARE_NAME_LENGTH = 2;
const FARTHEST_PROMOTION_STEP = 1.5;
const PERCENT = 100;
const SLIDE_SEPARATOR = ' ';
const PAWN_BY_COLOUR: Readonly<Record<string, PieceCode>> = { w: 'wP', b: 'bP' };
const PAWN_RANK_BEFORE_PROMOTION_BY_COLOUR: Readonly<Record<string, string>> = { w: '7', b: '2' };

function readPieces(fen: string): Map<string, PieceCode> {
  return new Map(
    readBoardPlacement(fen, 'white').flatMap(({ square, piece }) =>
      piece === null ? [] : [[square, piece] as const],
    ),
  );
}

function listPiecesMissingFrom(
  pieces: ReadonlyMap<string, PieceCode>,
  others: ReadonlyMap<string, PieceCode>,
): PlacedPiece[] {
  return [...pieces]
    .filter(([square, piece]) => others.get(square) !== piece)
    .map(([square, piece]) => ({ square, piece }));
}

function measureDistance(fromSquare: string, toSquare: string): number {
  const start = locateCell(fromSquare, 'white');
  const end = locateCell(toSquare, 'white');
  return Math.hypot(end.column - start.column, end.row - start.row);
}

function isPromotedPawn(departed: PlacedPiece, arrived: PlacedPiece): boolean {
  const colour = arrived.piece.charAt(0);
  return (
    departed.piece === PAWN_BY_COLOUR[colour] &&
    departed.square.charAt(1) === PAWN_RANK_BEFORE_PROMOTION_BY_COLOUR[colour] &&
    measureDistance(departed.square, arrived.square) < FARTHEST_PROMOTION_STEP
  );
}

function findNearest(arrived: PlacedPiece, candidates: readonly PlacedPiece[]): PlacedPiece | null {
  const [nearest] = candidates.toSorted(
    (first, second) =>
      measureDistance(first.square, arrived.square) -
      measureDistance(second.square, arrived.square),
  );
  return nearest ?? null;
}

function findDeparture(arrived: PlacedPiece, departed: readonly PlacedPiece[]): PlacedPiece | null {
  const samePieces = departed.filter(({ piece }) => piece === arrived.piece);
  return (
    findNearest(arrived, samePieces) ??
    findNearest(
      arrived,
      departed.filter((candidate) => isPromotedPawn(candidate, arrived)),
    )
  );
}

// @FollowsBlueprint utils-pure-module
export function listPieceSlides(previousFen: string | null, fen: string): PieceSlide[] {
  if (previousFen === null) return [];
  const previousPieces = readPieces(previousFen);
  const pieces = readPieces(fen);
  const arrivals = listPiecesMissingFrom(pieces, previousPieces);
  if (arrivals.length > LONGEST_SLIDE_LIST) return [];
  const departures = listPiecesMissingFrom(previousPieces, pieces);
  return arrivals.flatMap((arrived) => {
    const departure = findDeparture(arrived, departures);
    if (departure === null) return [];
    departures.splice(departures.indexOf(departure), 1);
    return [
      {
        fromSquare: departure.square,
        toSquare: arrived.square,
        takenPiece: previousPieces.get(arrived.square) ?? null,
      },
    ];
  });
}

export interface DroppedPiece {
  fen: string;
  square: string;
}

export function listShownSlides(
  previousFen: string | null,
  fen: string,
  dropped: DroppedPiece | null,
): PieceSlide[] {
  const slides = listPieceSlides(previousFen, fen);
  if (dropped === null || dropped.fen !== previousFen) return slides;
  return slides.filter(({ toSquare }) => toSquare !== dropped.square);
}

export function formatPieceSlides(slides: readonly PieceSlide[]): string {
  return slides.map(({ fromSquare, toSquare }) => `${fromSquare}${toSquare}`).join(SLIDE_SEPARATOR);
}

export function selectSlideShift(
  slideNames: string,
  square: string,
  orientation: Side,
): BoardPoint | null {
  const name = slideNames.split(SLIDE_SEPARATOR).find((slide) => slide.endsWith(square));
  if (name === undefined) return null;
  const start = locateCell(name.slice(0, SQUARE_NAME_LENGTH), orientation);
  const end = locateCell(square, orientation);
  return { x: (start.column - end.column) * PERCENT, y: (start.row - end.row) * PERCENT };
}

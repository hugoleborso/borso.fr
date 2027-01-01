import { buildNameCardId } from '@/decks/deck.utils';
import type { Opening } from '@/openings/types';
import { formatReplayFen } from '@/openings-lookup/position-replay.core';
import { countSharedPlies } from '@/openings-lookup/replayed-lines.core';
import type { LocalizedText, TextRef, TrainingCard } from '@/training/training-card.types';
import { formatLocalizedMoves, formatLocalizedName } from './localized-notation.utils';
import { appendToList, type BookLine, listBookLines } from './opening-book.core';
import { OPENING_RECOGNITIONS } from './opening-recognition.utils';
import { placeAnswer } from './seeded-order.utils';

interface MainOpening {
  rating: number;
  recognition: LocalizedText;
}

const WRONG_NAME_COUNT = 3;
const DEEPEST_NAME_LEVEL = 3;
const LOWEST_RATING = 800;
const RATING_STEP_BETWEEN_MAIN_OPENINGS = 10;
const LOWEST_RATING_OUTSIDE_MAIN_OPENINGS = 1150;
const RATING_PER_PLY = 15;
const DEEPEST_RATED_PLY = 20;
const RATING_PER_NAME_PART = 60;
const RATING_PER_RARITY = 40;
const RAREST = 6;

const NAMED_KEYS = {
  alone: 'drills.openings.explanation.named',
  withParent: 'drills.openings.explanation.named-with-parent',
} as const;
const RECOGNISED_KEYS = {
  alone: 'drills.openings.explanation.recognised',
  withParent: 'drills.openings.explanation.recognised-with-parent',
} as const;

const MAIN_OPENING_BY_NAME: ReadonlyMap<string, MainOpening> = new Map(
  OPENING_RECOGNITIONS.map(({ lineName, text }, rank) => [
    lineName,
    { rating: LOWEST_RATING + rank * RATING_STEP_BETWEEN_MAIN_OPENINGS, recognition: text },
  ]),
);

function selectNameLevel({ parentNames }: BookLine): number {
  return Math.min(parentNames.length + 1, DEEPEST_NAME_LEVEL);
}

function findMainOpening(line: BookLine): MainOpening | null {
  return line.isShortestOfName ? (MAIN_OPENING_BY_NAME.get(line.line.name) ?? null) : null;
}

function canStandAsWrongName(right: BookLine, name: string): boolean {
  return (
    !name.startsWith(right.line.name) &&
    !right.line.name.startsWith(name) &&
    !right.trueNames.includes(name)
  );
}

function countDifferentSquares(left: BookLine, right: BookLine): number {
  const rightBoard = right.lastPly.position.board;
  return left.lastPly.position.board
    .split('')
    .filter((piece, index) => piece !== rightBoard.charAt(index)).length;
}

function selectLookAlikeNames(mainLines: readonly BookLine[], right: BookLine): string[] {
  const isFamilyName = right.parentNames.length === 0;
  return mainLines
    .filter(
      ({ line, parentNames }) =>
        (parentNames.length === 0) === isFamilyName && canStandAsWrongName(right, line.name),
    )
    .map((candidate) => ({
      name: candidate.line.name,
      difference: countDifferentSquares(right, candidate),
    }))
    .sort((left, other) => left.difference - other.difference)
    .slice(0, WRONG_NAME_COUNT)
    .map(({ name }) => name);
}

function measureCloseness(right: BookLine, candidate: BookLine | undefined): number {
  return candidate === undefined
    ? -1
    : countSharedPlies(right.line.movesUci, candidate.line.movesUci);
}

function selectNeighbourNames(
  linesOfLevel: readonly BookLine[],
  rightIndex: number,
  right: BookLine,
): string[] {
  const chosenNames: string[] = [];
  let beforeIndex = rightIndex - 1;
  let afterIndex = rightIndex + 1;
  while (chosenNames.length < WRONG_NAME_COUNT) {
    const before = linesOfLevel[beforeIndex];
    const after = linesOfLevel[afterIndex];
    const isBeforeCloser = measureCloseness(right, before) > measureCloseness(right, after);
    const name = (isBeforeCloser ? before : after)?.line.name;
    if (name === undefined) break;
    if (isBeforeCloser) beforeIndex -= 1;
    else afterIndex += 1;
    if (!chosenNames.includes(name) && canStandAsWrongName(right, name)) chosenNames.push(name);
  }
  return chosenNames;
}

function selectWrongNames(
  mainLines: readonly BookLine[],
  linesOfLevel: readonly BookLine[],
  rightIndex: number,
  right: BookLine,
): string[] {
  const neighbourNames = selectNeighbourNames(linesOfLevel, rightIndex, right);
  if (findMainOpening(right) === null) return neighbourNames;
  const lookAlikeNames = selectLookAlikeNames(mainLines, right);
  return lookAlikeNames.length === WRONG_NAME_COUNT ? lookAlikeNames : neighbourNames;
}

function findParentName(
  names: ReadonlySet<string>,
  { line, openingName, parentNames }: BookLine,
): string | null {
  const longestParent = [...parentNames].reverse().find((name) => names.has(name));
  if (longestParent !== undefined) return longestParent;
  return openingName === line.name ? null : openingName;
}

function rateOpening(right: BookLine): number {
  const { line, lineCount } = right;
  return Math.round(
    LOWEST_RATING_OUTSIDE_MAIN_OPENINGS +
      Math.min(line.movesUci.length, DEEPEST_RATED_PLY) * RATING_PER_PLY +
      selectNameLevel(right) * RATING_PER_NAME_PART +
      Math.max(0, RAREST - Math.log2(lineCount)) * RATING_PER_RARITY,
  );
}

function buildExplanation(
  names: ReadonlySet<string>,
  right: BookLine,
  mainOpening: MainOpening | null,
): TextRef {
  const parent = findParentName(names, right);
  const moves = formatLocalizedMoves(right.line.movesSan, 0);
  const explanationKeys = mainOpening === null ? NAMED_KEYS : RECOGNISED_KEYS;
  return {
    kind: 'key',
    key: parent === null ? explanationKeys.alone : explanationKeys.withParent,
    values: {
      movesEnglish: moves.en,
      movesFrench: moves.fr,
      ...(parent === null ? {} : { parent: formatLocalizedName(parent) }),
      ...(mainOpening === null
        ? {}
        : {
            recognitionEnglish: mainOpening.recognition.en,
            recognitionFrench: mainOpening.recognition.fr,
          }),
    },
  };
}

function buildOpeningCard(
  names: ReadonlySet<string>,
  right: BookLine,
  mainOpening: MainOpening | null,
  wrongNames: readonly string[],
): TrainingCard {
  const { name } = right.line;
  return {
    cardId: buildNameCardId(right.lastPly.positionKey),
    skill: 'openings',
    rating: mainOpening?.rating ?? rateOpening(right),
    board: {
      fen: formatReplayFen(right.lastPly.positionBefore),
      orientation: 'white',
      introMoveUci: right.lastPly.moveUci,
      arePiecesHidden: false,
      movesFromStartUci: right.line.movesUci,
    },
    steps: [
      {
        kind: 'choice',
        prompt: { kind: 'key', key: 'drills.openings.prompt' },
        choices: placeAnswer(name, wrongNames, right.movesText).map((choice) => ({
          id: choice,
          label: { kind: 'content', text: formatLocalizedName(choice) },
        })),
        answerId: name,
        feedback: null,
      },
    ],
    get explanation() {
      return buildExplanation(names, right, mainOpening);
    },
    sourceUrl: null,
  };
}

// @FollowsBlueprint core-projection
export function listOpeningCards(openings: readonly Opening[]): TrainingCard[] {
  const lines = listBookLines(openings);
  const names = new Set(lines.map(({ line }) => line.name));
  const mainLines = lines.filter((line) => findMainOpening(line) !== null);
  const linesByLevel = new Map<number, BookLine[]>();
  for (const line of lines) appendToList(linesByLevel, selectNameLevel(line), line);
  const cards: TrainingCard[] = [];
  for (const linesOfLevel of linesByLevel.values()) {
    for (const [index, right] of linesOfLevel.entries()) {
      const wrongNames = selectWrongNames(mainLines, linesOfLevel, index, right);
      if (wrongNames.length === WRONG_NAME_COUNT) {
        cards.push(buildOpeningCard(names, right, findMainOpening(right), wrongNames));
      }
    }
  }
  return cards;
}

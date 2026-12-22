import { Chess, type Color, SQUARES } from 'chess.js';
import { parseCardId } from '../../domain/review-event.core';
import {
  isSquare,
  uciFromSquare,
  uciPromotion,
  uciToSquare,
} from '../../site/src/openings/uciSquare.utils';
import { type WrittenContent, writtenContentSchema } from './written-content.schema';

type StrategyEntry = NonNullable<WrittenContent['strategy']>[number];
type PatternEntry = NonNullable<WrittenContent['patterns']>[number];
type WordEntry = NonNullable<WrittenContent['words']>[number];
type EndgameEntry = NonNullable<WrittenContent['endgames']>[number];

interface Identified {
  id: string;
}

export interface WrittenContentReading {
  content: WrittenContent;
  problems: string[];
}

const WRONG_NAME_COUNT = 3;
const OTHER_SIDE: Record<Color, Color> = { w: 'b', b: 'w' };

function findPositionProblem(fen: string): string | null {
  let game: Chess;
  try {
    game = new Chess(fen);
  } catch {
    return `"${fen}" is not a legal position`;
  }
  const waitingSide = OTHER_SIDE[game.turn()];
  const waitingKing = SQUARES.filter((square) => {
    const piece = game.get(square);
    return piece?.type === 'k' && piece.color === waitingSide;
  });
  const isWaitingKingInCheck = waitingKing.some((square) => game.isAttacked(square, game.turn()));
  return isWaitingKingInCheck ? `"${fen}" leaves the side that just moved in check` : null;
}

function findMovesProblem(fen: string, movesUci: readonly string[]): string | null {
  const game = new Chess(fen);
  for (const moveUci of movesUci) {
    try {
      game.move({
        from: uciFromSquare(moveUci),
        to: uciToSquare(moveUci),
        promotion: uciPromotion(moveUci),
      });
    } catch {
      return `"${moveUci}" is not a legal move`;
    }
  }
  return null;
}

function listBoardProblems(fen: string, lines: readonly (readonly string[])[]): string[] {
  const positionProblem = findPositionProblem(fen);
  if (positionProblem !== null) return [positionProblem];
  return lines
    .map((movesUci) => findMovesProblem(fen, movesUci))
    .filter((problem): problem is string => problem !== null);
}

function listRepeatedIds(items: readonly Identified[]): string[] {
  return items
    .map((item) => item.id)
    .filter((id, index, ids) => ids.indexOf(id) !== index)
    .map((id) => `"${id}" is used twice`);
}

function listAnswerProblems(items: readonly Identified[], answerId: string): string[] {
  const isAnswerOffered = items.some((item) => item.id === answerId);
  return [
    ...listRepeatedIds(items),
    ...(isAnswerOffered ? [] : [`the answer "${answerId}" is not among the choices`]),
  ];
}

function listUnknownIds(ids: readonly string[], items: readonly Identified[]): string[] {
  return ids
    .filter((id) => items.every((item) => item.id !== id))
    .map((id) => `"${id}" names no entry`);
}

function listCardIdProblems(kind: string, subject: string): string[] {
  const isCardId = parseCardId(`${kind}:${subject}`) !== null;
  return isCardId ? [] : [`"${subject}" cannot be part of a card id`];
}

function listStrategyProblems(entry: StrategyEntry): string[] {
  return [
    ...listCardIdProblems('strategy', entry.id),
    ...listAnswerProblems(entry.plans, entry.planAnswerId),
    ...listAnswerProblems(entry.reasons, entry.reasonAnswerId),
    ...listBoardProblems(
      entry.fen,
      entry.plans.map((plan) => [plan.moveUci]),
    ),
  ];
}

function listPatternProblems(entry: PatternEntry, patterns: readonly PatternEntry[]): string[] {
  return [
    ...listRepeatedIds(entry.positions),
    ...entry.positions.flatMap((position) => {
      const trueIds = new Set([entry.id, ...(position.alsoShows ?? [])]);
      const wrongNames = patterns.filter((pattern) => !trueIds.has(pattern.id));
      return [
        ...listCardIdProblems('pattern', `${entry.id}-${position.id}`),
        ...listBoardProblems(position.fen, []),
        ...listUnknownIds([...trueIds], patterns),
        ...(wrongNames.length < WRONG_NAME_COUNT
          ? [`"${position.id}" leaves fewer than ${WRONG_NAME_COUNT} wrong names`]
          : []),
      ];
    }),
  ];
}

function listWordProblems(entry: WordEntry, words: readonly WordEntry[]): string[] {
  const offeredIds = [entry.id, ...entry.distractorIds].map((id) => ({ id }));
  const highlighted = entry.example?.highlight ?? [];
  return [
    ...listCardIdProblems('word', entry.id),
    ...listRepeatedIds(offeredIds),
    ...listUnknownIds(entry.distractorIds, words),
    ...(entry.example === null ? [] : listBoardProblems(entry.example.fen, [])),
    ...highlighted
      .filter((square) => !isSquare(square))
      .map((square) => `"${square}" is not a square`),
  ];
}

function listEndgameProblems(entry: EndgameEntry): string[] {
  const cardIdProblems = listCardIdProblems('endgame', entry.id);
  if (entry.kind === 'choice') {
    return [
      ...cardIdProblems,
      ...listAnswerProblems(entry.choices, entry.answerId),
      ...listBoardProblems(entry.fen, []),
    ];
  }
  const firstMoves = (entry.acceptedFirstMovesUci ?? []).map((moveUci) => [moveUci]);
  return [...cardIdProblems, ...listBoardProblems(entry.fen, [entry.solutionUci, ...firstMoves])];
}

function listFileProblems<Entry extends Identified>(
  fileName: string,
  entries: readonly Entry[] | undefined,
  listEntryProblems: (entry: Entry, entries: readonly Entry[]) => string[],
): string[] {
  const written = entries ?? [];
  return [
    ...listRepeatedIds(written).map((problem) => `${fileName}: ${problem}`),
    ...written.flatMap((entry) =>
      listEntryProblems(entry, written).map((problem) => `${fileName}: ${entry.id}: ${problem}`),
    ),
  ];
}

// @FollowsBlueprint core-parse-untrusted
export function readWrittenContent(documents: Record<string, unknown>): WrittenContentReading {
  const reading = writtenContentSchema.safeParse(documents);
  if (!reading.success) {
    return {
      content: {},
      problems: reading.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`),
    };
  }
  const content = reading.data;
  return {
    content,
    problems: [
      ...listFileProblems('strategy', content.strategy, listStrategyProblems),
      ...listFileProblems('patterns', content.patterns, listPatternProblems),
      ...listFileProblems('words', content.words, listWordProblems),
      ...listFileProblems('endgames', content.endgames, listEndgameProblems),
    ],
  };
}

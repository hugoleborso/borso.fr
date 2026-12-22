import { Chess, type Color } from 'chess.js';
import { parseCardId } from '../../domain/review-event.core';
import {
  isSquare,
  uciFromSquare,
  uciPromotion,
  uciToSquare,
} from '../../site/src/openings/uciSquare.utils';
import { formatLocalizedMove } from '../../site/src/training/openings/localized-notation.utils';
import { playLineMove } from '../../site/src/training/training-line.utils';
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
const LANGUAGES = ['en', 'fr'] as const;
const CHECK_SUFFIX = /[+#]$/;
export const TWIN_PLANS: readonly (readonly [string, string])[] = [
  ['trade-the-defender', 'trade-his-best-piece'],
  ['trade-the-defender', 'trade-the-king-guard'],
  ['trade-his-best-piece', 'trade-the-king-guard'],
  ['take-an-open-file', 'activate-the-rook'],
  ['attack-a-weak-pawn', 'hit-the-chain-base'],
  ['attack-on-the-other-wing', 'attack-where-you-are-stronger'],
  ['gain-space', 'dominate-the-centre'],
  ['block-a-pawn', 'stop-his-plan'],
];
const OTHER_SIDE: Record<Color, Color> = { w: 'b', b: 'w' };

function findPositionProblem(fen: string): string | null {
  let game: Chess;
  try {
    game = new Chess(fen);
  } catch {
    return `"${fen}" is not a legal position`;
  }
  const attackers = game
    .findPiece({ type: 'k', color: OTHER_SIDE[game.turn()] })
    .flatMap((square) => game.attackers(square, game.turn()));
  return attackers.length > 0 ? `"${fen}" leaves the side that just moved in check` : null;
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

function listTwinProblems(entry: StrategyEntry): string[] {
  const offeredIds = new Set(entry.plans.map((plan) => plan.id));
  return TWIN_PLANS.filter((twins) => twins.every((id) => offeredIds.has(id))).map(
    ([first, second]) => `"${first}" and "${second}" are the same aim`,
  );
}

function listStartingMoveProblems(entry: StrategyEntry): string[] {
  const moveUci = String(entry.plans.find((plan) => plan.id === entry.planAnswerId)?.moveUci);
  const move = playLineMove(entry.fen, moveUci);
  if (move === null) return [];
  const names = formatLocalizedMove(move.san.replace(CHECK_SUFFIX, ''));
  const textsBeforeTheEnd = [
    entry.question,
    entry.planFeedback,
    ...entry.reasons.map((reason) => reason.text),
  ];
  return LANGUAGES.flatMap((language) => [
    ...textsBeforeTheEnd
      .map((text) => text[language])
      .filter((text) => text.includes(names[language]) || text.includes(uciToSquare(moveUci)))
      .map((text) => `"${text}" gives the starting move away`),
    ...(entry.explanation[language].includes(names[language])
      ? []
      : [`the explanation does not name ${names[language]}`]),
  ]);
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
    ...listTwinProblems(entry),
    ...listStartingMoveProblems(entry),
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
      ...listFileProblems('plans', content.plans, () => []),
      ...listFileProblems('strategy', content.strategy, listStrategyProblems),
      ...listFileProblems('patterns', content.patterns, listPatternProblems),
      ...listFileProblems('words', content.words, listWordProblems),
      ...listFileProblems('endgames', content.endgames, listEndgameProblems),
    ],
  };
}

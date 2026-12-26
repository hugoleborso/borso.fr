import { Chess } from 'chess.js';
import { buildTrainingCardId, type CardId } from '@domain/review-event.core';
import { formatLocalizedMove } from '@/training/openings/localized-notation.utils';
import type { LocalizedText, TextRef, TrainingCard } from '@/training/training-card.types';
import { replayMoves } from './move-replay.core';
import type { GameAnalysis, GameBlunder, PlayedGame } from './played-game.types';

const PLIES_SINCE_THE_READERS_LAST_MOVE = 2;
const WINNING_FROM_PERCENT = 65;
const EVEN_FROM_PERCENT = 35;
const LOST_BELOW_PERCENT = 20;

export const HURRIED_UNDER_SECONDS = 10;

export type BlunderCost =
  | 'win-to-smaller-win'
  | 'win-to-even'
  | 'win-to-loss'
  | 'even-to-worse'
  | 'even-to-loss'
  | 'worse-to-loss';

const EXPLANATION_KEY_BY_COST = {
  'win-to-smaller-win': 'games.blunder.cost.win-to-smaller-win',
  'win-to-even': 'games.blunder.cost.win-to-even',
  'win-to-loss': 'games.blunder.cost.win-to-loss',
  'even-to-worse': 'games.blunder.cost.even-to-worse',
  'even-to-loss': 'games.blunder.cost.even-to-loss',
  'worse-to-loss': 'games.blunder.cost.worse-to-loss',
} as const satisfies Record<BlunderCost, string>;

const UNKNOWN_CLOCK_SECONDS = Infinity;

const BLUNDER_PROMPT: TextRef = { kind: 'key', key: 'games.blunder.prompt' };

export function decideBlunderCost(before: number, after: number): BlunderCost {
  if (before >= WINNING_FROM_PERCENT) {
    if (after >= WINNING_FROM_PERCENT) return 'win-to-smaller-win';
    return after >= EVEN_FROM_PERCENT ? 'win-to-even' : 'win-to-loss';
  }
  if (before < EVEN_FROM_PERCENT) return 'worse-to-loss';
  return after < LOST_BELOW_PERCENT ? 'even-to-loss' : 'even-to-worse';
}

export function isPlayedInAHurry(game: PlayedGame, ply: number): boolean {
  const secondsLeft =
    game.clockSecondsByPly?.[ply - PLIES_SINCE_THE_READERS_LAST_MOVE] ?? UNKNOWN_CLOCK_SECONDS;
  return secondsLeft < HURRIED_UNDER_SECONDS;
}

export function listBlundersToReplay(game: PlayedGame, analysis: GameAnalysis): GameBlunder[] {
  return analysis.blunders.filter((blunder) => !isPlayedInAHurry(game, blunder.ply));
}

export function buildBlunderCardId(gameId: string, ply: number): CardId {
  return buildTrainingCardId('blunder', `${gameId}-${ply}`);
}

function readMove(fen: string, uci: string): LocalizedText {
  return formatLocalizedMove(new Chess(fen).move(uci).san);
}

function readOpponentError(game: PlayedGame, { ply }: GameBlunder): LocalizedText {
  const movesBefore = game.movesUci.slice(0, ply);
  return readMove(replayMoves(movesBefore.slice(0, -1)), String(movesBefore.at(-1)));
}

function buildMissExplanation(game: PlayedGame, miss: GameBlunder): TextRef {
  return {
    kind: 'key',
    key: 'games.miss.explanation',
    values: {
      error: readOpponentError(game, miss),
      played: readMove(miss.fen, miss.playedUci),
      better: readMove(miss.fen, miss.bestUci),
      before: Math.round(miss.winningPercentBefore),
      after: Math.round(miss.winningPercentAfter),
    },
  };
}

function buildExplanation(blunder: GameBlunder): TextRef {
  const { fen, playedUci, bestUci, winningPercentBefore, winningPercentAfter } = blunder;
  const played = readMove(fen, playedUci);
  const better = readMove(fen, bestUci);
  return {
    kind: 'key',
    key: EXPLANATION_KEY_BY_COST[decideBlunderCost(winningPercentBefore, winningPercentAfter)],
    values: {
      played: played.en,
      better: better.en,
      playedInFrench: played.fr,
      betterInFrench: better.fr,
      before: Math.round(winningPercentBefore),
      after: Math.round(winningPercentAfter),
    },
  };
}

function buildBlunderCard(game: PlayedGame, blunder: GameBlunder): TrainingCard {
  const isMiss = blunder.kind === 'miss';
  const movesBefore = game.movesUci.slice(0, blunder.ply);
  return {
    cardId: buildBlunderCardId(game.id, blunder.ply),
    skill: 'blunders',
    rating: game.readerRating,
    board: {
      fen: replayMoves(movesBefore.slice(0, -1)),
      orientation: game.readerSide,
      introMoveUci: movesBefore.at(-1) ?? null,
      arePiecesHidden: false,
    },
    steps: [
      {
        kind: 'moves',
        prompt: isMiss
          ? {
              kind: 'key',
              key: 'games.miss.prompt',
              values: { error: readOpponentError(game, blunder) },
            }
          : BLUNDER_PROMPT,
        solutionUci: [blunder.bestUci],
        acceptedFirstMovesUci: blunder.acceptedUci,
        feedback: null,
      },
    ],
    get explanation() {
      return isMiss ? buildMissExplanation(game, blunder) : buildExplanation(blunder);
    },
    sourceUrl: game.url,
  };
}

// @FollowsBlueprint core-projection
export function listBlunderCards(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): TrainingCard[] {
  const analysisById = new Map(analyses.map((analysis) => [analysis.id, analysis]));
  return games.flatMap((game) => {
    const analysis = analysisById.get(game.id);
    if (analysis === undefined) return [];
    return listBlundersToReplay(game, analysis).map((blunder) => buildBlunderCard(game, blunder));
  });
}

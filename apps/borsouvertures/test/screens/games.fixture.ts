import { Chess } from 'chess.js';
import { buildImportedGame, type StoredGame, toStoredGame } from '@/games/imported-game.core';
import type { GameAnalysis, PlayedGame } from '@/games/played-game.types';

const PLAYER = 'Moi';
const PLIES = 40;
const BLUNDER_PLIES = [20, 28] as const;
const OPENINGS = [
  'e4 e5 f4',
  'e4 c5 Nf3 d6 d4',
  'd4 d5 c4 e5',
  'e4 c6 Nc3 d5 Nf3',
  'e4 d5 exd5 Qxd5 Nc3 Qa5',
  'e4 e5 Nc3',
  'c4 e5',
  'Nf3 d5 g3',
  'e4 e6 d4 d5',
  'd4 Nf6 c4 g6',
  'e4 e5 Nf3 Nc6 Bb5',
  'b3 e5',
  'f4 d5',
  'e4 g6',
  'd4 f5',
  'g3 d5',
];
const OPPONENTS = [
  'Kasparov',
  'ludovica_de_la_tour',
  'xX_DarkKnight_Xx',
  'Ali',
  'pion-passe-2000',
  'MaximilienAlexandre',
];

function movesOf(opening: string, seed: number): string[] {
  const game = new Chess();
  const movesUci: string[] = [];
  const play = (san: string) => {
    const move = game.move(san);
    movesUci.push(`${move.from}${move.to}${move.promotion ?? ''}`);
  };
  for (const san of opening.split(' ')) play(san);
  for (let ply = movesUci.length; ply < PLIES; ply += 1) {
    const legal = game.moves().toSorted();
    const san = legal[(seed * 7 + ply * 13) % legal.length];
    if (san === undefined || game.isGameOver()) break;
    play(san);
  }
  return movesUci;
}

function playedGame(index: number, opponentName: string): PlayedGame {
  return {
    id: `lichess-game${String(index)}`,
    site: 'lichess',
    url: `https://lichess.org/game${String(index)}`,
    endedAt: new Date(Date.UTC(2026, 11, 25 - index, 18)).toISOString(),
    timeClass: index % 3 === 0 ? 'rapid' : 'blitz',
    isRated: true,
    readerSide: 'white',
    readerRating: 1540,
    opponentName,
    opponentRating: 2999,
    outcome: index % 3 === 0 ? 'drawn' : 'lost',
    ending: 'resignation',
    movesUci: movesOf(OPENINGS[index % OPENINGS.length] ?? 'e4', index),
    initialSeconds: 180,
    incrementSeconds: 2,
    clockSecondsByPly: null,
  };
}

function analysisOf(
  { id, movesUci }: PlayedGame,
  blunderPlies: readonly number[],
  isGraded: boolean,
): GameAnalysis {
  const game = new Chess();
  const blunders: GameAnalysis['blunders'] = [];
  movesUci.forEach((uci, ply) => {
    if (blunderPlies.includes(ply)) {
      const better = game
        .moves({ verbose: true })
        .find((move) => !uci.startsWith(`${move.from}${move.to}`));
      const bestUci = `${better?.from ?? ''}${better?.to ?? ''}${better?.promotion ?? ''}`;
      blunders.push({
        kind: ply === BLUNDER_PLIES[0] ? 'blunder' : 'miss',
        ply,
        fen: game.fen(),
        playedUci: uci,
        bestUci,
        acceptedUci: [bestUci],
        winningPercentBefore: 100,
        winningPercentAfter: 10,
      });
    }
    game.move(uci);
  });
  const grades = movesUci.map((_uci, ply) => ({
    grade: blunderPlies.includes(ply)
      ? ('blunder' as const)
      : ((['best', 'inaccuracy', 'brilliant', 'mistake', 'good'] as const)[ply % 5] ?? 'good'),
    loss: 1,
  }));
  return {
    id,
    analysedAt: '2026-12-25T10:00:00.000Z',
    blunders,
    ...(isGraded ? { grades } : {}),
  };
}

export interface StoredGames {
  readonly games: readonly StoredGame[];
  readonly analyses: readonly GameAnalysis[];
}

function store(names: readonly string[], isAnalysed: boolean): StoredGames {
  const games = Array.from({ length: names.length }, (_unused, index) =>
    playedGame(index, names[index] ?? ''),
  );
  const [replayed, quiet, ungraded] = games;
  const analyses =
    isAnalysed && replayed !== undefined && quiet !== undefined && ungraded !== undefined
      ? [
          analysisOf(replayed, BLUNDER_PLIES, true),
          analysisOf(quiet, [], true),
          analysisOf(ungraded, BLUNDER_PLIES, false),
        ]
      : [];
  return {
    games: games.map((game) => toStoredGame(buildImportedGame(PLAYER, game))),
    analyses,
  };
}

const NAMES = Array.from({ length: 16 }, (_unused, index) => OPPONENTS[index % OPPONENTS.length]);

export const PLAYER_NAME = PLAYER;
export const ANALYSED = store(
  NAMES.map((name) => name ?? ''),
  true,
);
export const UNANALYSED = store(
  NAMES.map((name) => name ?? ''),
  false,
);
export const WIDE_NAMED = store(
  Array.from({ length: 16 }, (_unused, index) =>
    index % 2 === 0 ? 'W'.repeat(25) : 'Maximilien-Alexandre_DeLa',
  ),
  true,
);

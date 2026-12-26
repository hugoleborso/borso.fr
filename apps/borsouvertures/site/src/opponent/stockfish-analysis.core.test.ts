import { describe, expect, it } from 'vitest';
import {
  COMMANDS_AFTER_A_COMPARISON,
  listChosenMovesCommands,
  listComparisonCommands,
  listScreeningCommands,
  readMoveEvaluations,
  readWinningPercent,
} from './stockfish-analysis.core';

const WHITE_TO_MOVE = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const BLACK_TO_MOVE = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

// @FollowsBlueprint test-pure-unit
describe('the commands of an analysis', () => {
  it('bound a search by its depth and its nodes, never by the clock', () => {
    const searches = [
      listScreeningCommands(WHITE_TO_MOVE),
      listChosenMovesCommands(WHITE_TO_MOVE, ['e2e4']),
      listComparisonCommands(WHITE_TO_MOVE),
    ].map((commands) => commands.at(-1));
    for (const search of searches) {
      expect(search).toMatch(/^go depth 10 nodes \d+/);
      expect(search).not.toContain('movetime');
    }
  });

  it('screen a position at full strength', () => {
    expect(listScreeningCommands(WHITE_TO_MOVE)).toEqual([
      'setoption name UCI_LimitStrength value false',
      'setoption name Skill Level value 20',
      `position fen ${WHITE_TO_MOVE}`,
      'go depth 10 nodes 200000',
    ]);
  });

  it('search only the moves asked for', () => {
    expect(listChosenMovesCommands(WHITE_TO_MOVE, ['e2e4', 'd2d4'])).toEqual([
      'setoption name UCI_LimitStrength value false',
      'setoption name Skill Level value 20',
      `position fen ${WHITE_TO_MOVE}`,
      'go depth 10 nodes 200000 searchmoves e2e4 d2d4',
    ]);
  });

  it('compare every move of a position, then go back to one line', () => {
    expect(listComparisonCommands(WHITE_TO_MOVE)).toEqual([
      'setoption name UCI_LimitStrength value false',
      'setoption name Skill Level value 20',
      'setoption name MultiPV value 256',
      `position fen ${WHITE_TO_MOVE}`,
      'go depth 10 nodes 400000',
    ]);
    expect(listComparisonCommands(WHITE_TO_MOVE, ['e2e4', 'd2d4']).at(-1)).toBe(
      'go depth 10 nodes 400000 searchmoves e2e4 d2d4',
    );
    expect(COMMANDS_AFTER_A_COMPARISON).toEqual(['setoption name MultiPV value 1']);
  });
});

describe('readWinningPercent', () => {
  it('reads the chances of the side asked for, whoever is to move', () => {
    const lines = ['info depth 10 score cp 100 pv e7e5'];
    expect(readWinningPercent(lines, BLACK_TO_MOVE, 'black')).toBeCloseTo(59.1, 1);
    expect(readWinningPercent(lines, BLACK_TO_MOVE, 'white')).toBeCloseTo(40.9, 1);
    expect(readWinningPercent(['info depth 0 score mate 0'], BLACK_TO_MOVE, 'white')).toBe(100);
  });

  it('answers null without a score', () => {
    expect(readWinningPercent(['bestmove (none)'], BLACK_TO_MOVE, 'white')).toBeNull();
  });
});

describe('readMoveEvaluations', () => {
  it('lists each move once, best first, at its last exact score', () => {
    expect(
      readMoveEvaluations(
        [
          'info depth 9 seldepth 9 multipv 1 score mate 2 nodes 4 pv a7a6 b2b4',
          'info depth 10 seldepth 12 multipv 1 score cp 0 nodes 9 pv e7e5 g1f3',
          'info depth 10 seldepth 12 multipv 2 score mate -3 nodes 9 pv a7a6 d1h5',
          'info depth 10 seldepth 12 multipv 13 score mate 4 nodes 9 pv b2a1n',
          'info depth 10 multipv 1 score cp 900 upperbound nodes 9 pv e7e5 g1f3',
          'info depth 10 currmove e7e5 currmovenumber 1',
          'info depth 10 score cp 12 nodes 9 pv h7h6',
          'bestmove e7e5',
        ],
        BLACK_TO_MOVE,
      ),
    ).toEqual([
      { moveUci: 'b2a1n', winningPercent: 100 },
      { moveUci: 'e7e5', winningPercent: 50 },
      { moveUci: 'a7a6', winningPercent: 0 },
    ]);
  });
});

import { describe, expect, it, vi } from 'vitest';
import type { StockfishPositionSearch } from '@/opponent/stockfish-evaluation.core';
import { createGameAnalyser, type GameAnalyserOptions } from './game-analyser.utils';
import type { GameAnalysisProgress } from './game-analysis.types';
import {
  buildAnalysis,
  buildBlunder,
  buildPlayedGame,
  FEN_BEFORE_NF6,
  SCHOLAR_MATE_UCI,
} from './games.test-utils';
import type { GameAnalysis, PlayedGame } from './played-game.types';

const NOW = new Date('2026-12-22T10:00:00.000Z');
const EXCELLENT = { grade: 'excellent', loss: 0 } as const;
const MATED_POSITION_COUNT = SCHOLAR_MATE_UCI.length + 1;

interface SeenByTheAnalyser {
  searches: StockfishPositionSearch[];
  progress: GameAnalysisProgress[];
  errors: unknown[];
  analyses: GameAnalysis[];
  loadCount: number;
  releaseCount: number;
}

async function settle(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

function readFen(search: StockfishPositionSearch): string {
  return String(search.commands.find((command) => command.startsWith('position fen '))).slice(13);
}

function answerSearch(search: StockfishPositionSearch): string[] {
  const isComparison = search.commandsAfterSearch !== undefined;
  if (isComparison) {
    return [
      'info depth 10 multipv 1 score cp 0 pv g7g6',
      'info depth 10 multipv 2 score mate -1 pv g8f6 h5f7',
      'bestmove g7g6',
    ];
  }
  const fen = readFen(search);
  if (fen.startsWith('r1bqkb1r/pppp1Qpp')) return ['info depth 0 score mate 0', 'bestmove (none)'];
  const isAfterTheBlunder = fen.startsWith('r1bqkb1r/pppp1ppp/2n2n2');
  return [`info depth 10 score ${isAfterTheBlunder ? 'mate 1' : 'cp 0'} pv a2a3`, 'bestmove a2a3'];
}

function buildAnalyser(
  games: PlayedGame[] = [buildPlayedGame()],
  change: Partial<GameAnalyserOptions> = {},
) {
  const seen: SeenByTheAnalyser = {
    searches: [],
    progress: [],
    errors: [],
    analyses: [],
    loadCount: 0,
    releaseCount: 0,
  };
  const analyser = createGameAnalyser({
    searchPosition: async (search) => {
      seen.searches.push(search);
      return await Promise.resolve(answerSearch(search));
    },
    releaseEngine: () => {
      seen.releaseCount += 1;
    },
    loadGames: async () => {
      seen.loadCount += 1;
      await Promise.resolve();
    },
    listGames: () => games,
    listAnalyses: () => seen.analyses,
    listAnsweredCardIds: () => new Set(),
    countBookPlies: () => 0,
    keepAnalysis: async (analysis) => {
      seen.analyses.push(analysis);
      return await Promise.resolve('stored');
    },
    readNow: () => NOW,
    publish: (progress) => {
      seen.progress.push(progress);
    },
    reportError: (error) => {
      seen.errors.push(error);
    },
    ...change,
  });
  return { analyser, seen };
}

function buildGames(count: number): PlayedGame[] {
  return Array.from({ length: count }, (_unused, index) =>
    buildPlayedGame({
      id: `game-${index}`,
      movesUci: ['e2e4'],
      endedAt: new Date(NOW.getTime() - index * 1000).toISOString(),
    }),
  );
}

// @FollowsBlueprint test-pure-unit
describe('the analysis of a game', () => {
  it('screens each position, compares the moves where the chances fell, and keeps the blunder', async () => {
    const { analyser, seen } = buildAnalyser();
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.analyses).toEqual([
      {
        id: 'chesscom-live-1001',
        analysedAt: '2026-12-22T10:00:00.000Z',
        blunders: [
          {
            kind: 'blunder',
            ply: 5,
            fen: FEN_BEFORE_NF6,
            playedUci: 'g8f6',
            bestUci: 'g7g6',
            acceptedUci: ['g7g6'],
            winningPercentBefore: 50,
            winningPercentAfter: 0,
          },
        ],
        grades: [
          ...Array.from({ length: 5 }, () => EXCELLENT),
          { grade: 'blunder', loss: 50 },
          EXCELLENT,
        ],
      },
    ]);
    expect(seen.searches).toHaveLength(MATED_POSITION_COUNT + 1);
    expect(seen.searches.at(-1)?.commandsAfterSearch).toEqual(['setoption name MultiPV value 1']);
    expect(seen.searches.at(-1)?.commands).toContain('setoption name MultiPV value 256');
    expect(seen.searches[0]?.commands.at(-1)).toBe('go depth 10 nodes 200000');
    expect(seen.errors).toEqual([]);
  });

  it('empties the memory of the engine before the first search of each game, and only there', async () => {
    const { analyser, seen } = buildAnalyser(buildGames(2));
    await analyser.analyseNextGames();
    const starts = seen.searches.map(({ commands }) => commands.indexOf('ucinewgame'));
    expect(starts).toEqual([0, -1, 0, -1]);
    expect(seen.searches[1]?.commands).toEqual(seen.searches[3]?.commands);
    expect(seen.searches[1]?.commands).toHaveLength(4);
    expect(seen.releaseCount).toBe(1);
  });

  it('keeps no blunder when the slower search does not confirm it', async () => {
    const { analyser, seen } = buildAnalyser([buildPlayedGame()], {
      searchPosition: async (search) =>
        await Promise.resolve(
          search.commandsAfterSearch === undefined
            ? answerSearch(search)
            : ['info depth 10 multipv 1 score cp 0 pv g8f6'],
        ),
    });
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.analyses.map(({ blunders }) => blunders)).toEqual([[]]);
  });

  it('reads the other moves of a best move, so that the only good one is great', async () => {
    const { analyser, seen } = buildAnalyser([buildPlayedGame({ movesUci: ['e2e4'] })], {
      searchPosition: async (search) => {
        seen.searches.push(search);
        const isAboutOtherMoves = String(search.commands.at(-1)).includes('searchmoves');
        const score = isAboutOtherMoves ? 'cp -900 pv d2d4' : 'cp 0 pv e2e4';
        return await Promise.resolve([
          `info depth 9 score ${score}`,
          `info depth 10 score ${score}`,
          'bestmove e2e4',
        ]);
      },
    });
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.analyses[0]?.grades).toEqual([{ grade: 'great', loss: 0 }]);
    const others = seen.searches
      .filter(({ commandsAfterSearch }) => commandsAfterSearch === undefined)
      .map(({ commands }) => String(commands.at(-1)))
      .filter((command) => command.includes('searchmoves'));
    expect(others).toHaveLength(1);
    expect(others[0]).toContain(' d2d4');
    expect(others[0]).not.toContain(' e2e4');
  });

  it('takes a gap two searches made up for no great move, once one search held both', async () => {
    const { analyser, seen } = buildAnalyser([buildPlayedGame({ movesUci: ['e2e4'] })], {
      searchPosition: async (search) => {
        seen.searches.push(search);
        if (search.commandsAfterSearch !== undefined) {
          return await Promise.resolve([
            'info depth 10 multipv 1 score cp 0 pv e2e4',
            'info depth 10 multipv 2 score cp -30 pv d2d4',
            'bestmove e2e4',
          ]);
        }
        const isAboutOtherMoves = String(search.commands.at(-1)).includes('searchmoves');
        return await Promise.resolve(
          isAboutOtherMoves
            ? [
                'info depth 9 score cp -300 pv a2a3',
                'info depth 10 score cp -300 pv d2d4',
                'bestmove d2d4',
              ]
            : ['info depth 10 score cp 0 pv e2e4', 'bestmove e2e4'],
        );
      },
    });
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.analyses[0]?.grades).toEqual([{ grade: 'best', loss: 0 }]);
    expect(seen.searches.at(-1)?.commands.at(-1)).toMatch(/searchmoves e2e4 d2d4$/);
  });

  it('confirms no gap when the search of the other moves gave no score', async () => {
    const { analyser, seen } = buildAnalyser([buildPlayedGame({ movesUci: ['e2e4'] })], {
      searchPosition: async (search) => {
        seen.searches.push(search);
        const isAboutOtherMoves = String(search.commands.at(-1)).includes('searchmoves');
        return await Promise.resolve(
          isAboutOtherMoves
            ? ['bestmove d2d4']
            : ['info depth 10 score cp 0 pv e2e4', 'bestmove e2e4'],
        );
      },
    });
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.analyses[0]?.grades).toEqual([{ grade: 'best', loss: 0 }]);
    expect(seen.searches).toHaveLength(3);
  });

  it('searches a move once when it was compared with every other', async () => {
    const { analyser, seen } = buildAnalyser(
      [buildPlayedGame({ readerSide: 'white', movesUci: ['e2e4'] })],
      {
        searchPosition: async (search) => {
          seen.searches.push(search);
          const isAfterTheMove = readFen(search).includes(' b ');
          const score = isAfterTheMove ? 'cp 900 pv e7e5' : 'cp 0 pv e2e4';
          return await Promise.resolve([`info depth 10 multipv 1 score ${score}`, 'bestmove e2e4']);
        },
      },
    );
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.searches.map(({ commandsAfterSearch }) => commandsAfterSearch?.length)).toEqual([
      undefined,
      undefined,
      1,
    ]);
  });

  it.each([
    ['great', 'the engine named it, and each other move is lost', 'e2e4', -900, 5],
    ['best', 'it beats the move the engine named, and a third one is as good', 'd2d4', 300, 4],
  ])(
    'grades a compared move of the opponent %s when %s',
    async (grade, _case, bestUci, others, searchCount) => {
      const { analyser, seen } = buildAnalyser([buildPlayedGame({ movesUci: ['e2e4'] })], {
        searchPosition: async (search) => {
          seen.searches.push(search);
          if (search.commandsAfterSearch !== undefined) {
            const isSecondMoveNamed = /searchmoves \S+ \S+$/.test(String(search.commands.at(-1)));
            return await Promise.resolve([
              'info depth 10 multipv 1 score cp 300 pv e2e4',
              ...(isSecondMoveNamed ? [`info depth 10 multipv 2 score cp 0 pv ${bestUci}`] : []),
              'bestmove e2e4',
            ]);
          }
          const isAboutOtherMoves = String(search.commands.at(-1)).includes('searchmoves');
          const isAfterTheMove = readFen(search).includes(' b ');
          const score = isAboutOtherMoves ? others : Number(isAfterTheMove) * 400;
          return await Promise.resolve([
            `info depth 10 score cp ${score} pv ${bestUci}`,
            `bestmove ${bestUci}`,
          ]);
        },
      });
      await analyser.analyseGame('chesscom-live-1001');
      expect(seen.analyses[0]?.grades).toEqual([{ grade, loss: 0 }]);
      expect(seen.searches).toHaveLength(searchCount);
      expect(seen.searches[3]?.commands.at(-1)).toMatch(/searchmoves (?!.*e2e4).*c2c4/);
    },
  );

  it('searches no other move where only one is legal', async () => {
    const { analyser, seen } = buildAnalyser(
      [buildPlayedGame({ movesUci: ['e2e4', 'e7e5', 'd1h5', 'g8f6', 'h5f7', 'e8f7'] })],
      {
        searchPosition: async (search) => {
          seen.searches.push(search);
          return await Promise.resolve(['info depth 10 score cp 0 pv e8f7', 'bestmove e8f7']);
        },
      },
    );
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.analyses[0]?.grades?.at(-1)).toEqual({ grade: 'best', loss: 0 });
    expect(seen.searches).toHaveLength(7);
  });

  it('spends no slower search on the moves of the book', async () => {
    const { analyser, seen } = buildAnalyser([buildPlayedGame()], { countBookPlies: () => 6 });
    await analyser.analyseGame('chesscom-live-1001');
    expect(seen.searches).toHaveLength(MATED_POSITION_COUNT);
    expect(seen.analyses[0]?.blunders).toEqual([]);
  });

  it('grades a game analysed before, and keeps the blunders he answered', async () => {
    const before = buildAnalysis({
      blunders: [buildBlunder({ ply: 1 }), buildBlunder({ ply: 3 })],
    });
    const { analyser, seen } = buildAnalyser([buildPlayedGame()], {
      listAnalyses: () => [buildAnalysis({ id: 'another' }), before],
      listAnsweredCardIds: () => new Set(['blunder:chesscom-live-1001-3'] as const),
    });
    await analyser.analyseNextGames();
    expect(seen.analyses[0]?.blunders.map(({ ply }) => ply)).toEqual([3, 5]);
    expect(seen.analyses[0]?.grades).toHaveLength(SCHOLAR_MATE_UCI.length);
    expect(seen.analyses[0]?.analysedAt).toBe(before.analysedAt);
  });

  it('publishes each position, then each game', async () => {
    const { analyser, seen } = buildAnalyser([buildPlayedGame({ id: 'only', movesUci: ['e2e4'] })]);
    await analyser.analyseNextGames();
    expect(seen.progress).toEqual([
      {
        status: 'running',
        gameId: 'only',
        doneGames: 0,
        totalGames: 1,
        donePositions: 0,
        totalPositions: 2,
      },
      {
        status: 'running',
        gameId: 'only',
        doneGames: 0,
        totalGames: 1,
        donePositions: 1,
        totalPositions: 2,
      },
      {
        status: 'running',
        gameId: 'only',
        doneGames: 0,
        totalGames: 1,
        donePositions: 2,
        totalPositions: 2,
      },
      {
        status: 'running',
        gameId: 'only',
        doneGames: 1,
        totalGames: 1,
        donePositions: 2,
        totalPositions: 2,
      },
      {
        status: 'done',
        gameId: 'only',
        doneGames: 1,
        totalGames: 1,
        donePositions: 2,
        totalPositions: 2,
      },
    ]);
    expect(seen.analyses).toEqual([
      { id: 'only', analysedAt: '2026-12-22T10:00:00.000Z', blunders: [], grades: [EXCELLENT] },
    ]);
  });
});

describe('the games an analysis reads', () => {
  it('are the next 20, or the count asked for', async () => {
    const { analyser, seen } = buildAnalyser(buildGames(23));
    await analyser.analyseNextGames();
    expect(seen.analyses.map((analysis) => analysis.id)).toEqual(
      buildGames(20).map((game) => game.id),
    );
    await analyser.analyseNextGames(2);
    expect(seen.analyses.slice(20).map((analysis) => analysis.id)).toEqual(['game-20', 'game-21']);
    expect(seen.loadCount).toBe(2);
  });

  it('are none when each one is analysed or unknown', async () => {
    const { analyser, seen } = buildAnalyser(buildGames(1));
    await analyser.analyseGame('elsewhere');
    expect(seen.progress).toEqual([]);
    await analyser.analyseNextGames();
    seen.progress.length = 0;
    await analyser.analyseNextGames();
    expect(seen.progress).toEqual([]);
  });

  it('grow while it runs, the game asked for by name going first', async () => {
    const { analyser, seen } = buildAnalyser(buildGames(6));
    const running = analyser.analyseNextGames(2);
    await Promise.resolve();
    await analyser.analyseNextGames(2);
    expect(seen.progress.at(-1)?.totalGames).toBe(4);
    await analyser.analyseGame('game-3');
    expect(seen.progress.at(-1)?.totalGames).toBe(4);
    await analyser.analyseGame('game-5');
    await analyser.analyseGame('game-0');
    expect(seen.progress.at(-1)?.totalGames).toBe(5);
    await running;
    expect(seen.analyses.map((analysis) => analysis.id)).toEqual([
      'game-0',
      'game-5',
      'game-3',
      'game-1',
      'game-2',
    ]);
    expect(seen.progress.at(-1)).toMatchObject({ status: 'done', doneGames: 5, totalGames: 5 });
  });
});

describe('an analysis that does not end', () => {
  it('stops when asked, keeps no half analysis, and starts again', async () => {
    const pending: { search: StockfishPositionSearch; finish: () => void }[] = [];
    const { analyser, seen } = buildAnalyser(buildGames(1), {
      searchPosition: (search) =>
        new Promise((resolve) => {
          pending.push({
            search,
            finish: () => {
              resolve(search.signal.aborted ? null : answerSearch(search));
            },
          });
        }),
    });
    const stopped = analyser.analyseNextGames();
    await settle();
    analyser.stop();
    expect(pending[0]?.search.signal.aborted).toBe(true);
    pending[0]?.finish();
    await stopped;
    expect(seen.progress.at(-1)?.status).toBe('stopped');
    expect([seen.analyses, seen.errors]).toEqual([[], []]);

    const restarted = analyser.analyseNextGames();
    await settle();
    analyser.stop();
    const last = analyser.analyseNextGames();
    await settle();
    pending[1]?.finish();
    await restarted;
    expect(seen.progress.at(-1)?.status).toBe('running');
    analyser.stop();
    pending[2]?.finish();
    await last;
    expect(seen.progress.at(-1)?.status).toBe('stopped');
    analyser.stop();
  });

  it('keeps the newer run when the older one ends late', async () => {
    const finishes: (() => void)[] = [];
    const { analyser, seen } = buildAnalyser(buildGames(2), {
      searchPosition: (search) =>
        new Promise((resolve) => {
          finishes.push(() => {
            resolve(search.signal.aborted ? null : answerSearch(search));
          });
        }),
    });
    async function finishNext(): Promise<void> {
      finishes.shift()?.();
      await settle();
    }
    const older = analyser.analyseNextGames(1);
    await finishNext();
    analyser.stop();
    const newer = analyser.analyseNextGames(1);
    await finishNext();
    await older;
    expect(seen.releaseCount).toBe(0);
    await analyser.analyseNextGames(1);
    expect(seen.progress.at(-1)).toMatchObject({ status: 'running', totalGames: 2 });
    analyser.stop();
    await finishNext();
    await newer;
    expect(seen.releaseCount).toBe(1);
  });

  it.each([
    ['an error', new Error('offline')],
    ['anything else thrown', { name: 'StockfishSearchStoppedError' }],
    [
      'a stopped worker, whose memory is lost',
      Object.assign(new Error('stopped'), { name: 'StockfishSearchStoppedError' }),
    ],
  ])('fails at once and reports %s', async (_label, failure) => {
    const searchPosition = vi.fn().mockRejectedValue(failure);
    const { analyser, seen } = buildAnalyser(buildGames(2), { searchPosition });
    await analyser.analyseNextGames();
    expect(searchPosition).toHaveBeenCalledTimes(1);
    expect(seen.errors).toEqual([failure]);
    expect(seen.progress.at(-1)?.status).toBe('failed');
    expect(seen.releaseCount).toBe(1);
  });
});

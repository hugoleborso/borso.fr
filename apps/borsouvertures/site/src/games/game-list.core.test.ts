import { describe, expect, it } from 'vitest';
import {
  filterGames,
  listTimeClassCounts,
  projectGameReview,
  selectAnalysisOffer,
  selectRecalledCardIds,
  selectSettledReviewKind,
  selectShownSection,
  toTimeClassFilter,
} from './game-list.core';
import { buildAnalysis, buildBlunder, buildPlayedGame } from './games.test-utils';

const GAMES = [
  buildPlayedGame({ id: 'a', timeClass: 'bullet' }),
  buildPlayedGame({ id: 'b', timeClass: 'rapid' }),
  buildPlayedGame({ id: 'c', timeClass: 'bullet' }),
];

// @FollowsBlueprint test-pure-unit
describe('the filter by time control', () => {
  it('counts every game, then each time control that was played, slowest first', () => {
    expect(listTimeClassCounts(GAMES)).toEqual([
      { timeClass: 'all', count: 3 },
      { timeClass: 'rapid', count: 1 },
      { timeClass: 'bullet', count: 2 },
    ]);
    expect(
      listTimeClassCounts([
        buildPlayedGame({ timeClass: 'daily' }),
        buildPlayedGame({ timeClass: 'blitz' }),
      ]).map(({ timeClass }) => timeClass),
    ).toEqual(['all', 'blitz', 'daily']);
  });

  it('keeps the games of one time control, or all of them', () => {
    expect(filterGames(GAMES, 'bullet').map(({ id }) => id)).toEqual(['a', 'c']);
    expect(filterGames(GAMES, 'all')).toBe(GAMES);
  });

  it.each(['rapid', 'blitz', 'bullet', 'daily', 'all'])('reads the choice %s', (value) => {
    expect(toTimeClassFilter(value)).toBe(value);
  });

  it('reads an unknown choice as every game', () => {
    expect(toTimeClassFilter('hyper')).toBe('all');
  });
});

describe('projectGameReview', () => {
  const game = buildPlayedGame({ clockSecondsByPly: null });
  const analysis = buildAnalysis({ blunders: [buildBlunder(), buildBlunder({ ply: 7 })] });

  it('says a game is not analysed', () => {
    expect(projectGameReview(game, undefined, new Set())).toEqual({
      kind: 'not-analysed',
      blunderCount: 0,
      missCount: 0,
    });
  });

  it('counts the blunders and the misses not recalled yet, apart', () => {
    const mixed = buildAnalysis({
      blunders: [buildBlunder(), buildBlunder({ ply: 7 }), buildBlunder({ ply: 9, kind: 'miss' })],
    });
    expect(projectGameReview(game, mixed, new Set())).toEqual({
      kind: 'to-replay',
      blunderCount: 2,
      missCount: 1,
    });
    expect(
      projectGameReview(game, mixed, new Set(['blunder:chesscom-live-1001-5'] as const)),
    ).toEqual({ kind: 'to-replay', blunderCount: 1, missCount: 1 });
  });

  it('is replayed only once the misses are too', () => {
    const mixed = buildAnalysis({
      blunders: [buildBlunder(), buildBlunder({ ply: 7, kind: 'miss' })],
    });
    const blunderOnly = new Set(['blunder:chesscom-live-1001-5'] as const);
    expect(projectGameReview(game, mixed, blunderOnly)).toEqual({
      kind: 'to-replay',
      blunderCount: 0,
      missCount: 1,
    });
    const both = new Set(['blunder:chesscom-live-1001-5', 'blunder:chesscom-live-1001-7'] as const);
    expect(projectGameReview(game, mixed, both).kind).toBe('replayed');
  });

  it('says every blunder was replayed', () => {
    const recalled = new Set([
      'blunder:chesscom-live-1001-5',
      'blunder:chesscom-live-1001-7',
    ] as const);
    expect(projectGameReview(game, analysis, recalled)).toEqual({
      kind: 'replayed',
      blunderCount: 0,
      missCount: 0,
    });
  });

  it('has nothing to replay without a blunder, or when each one was hurried', () => {
    const nothing = { kind: 'nothing-to-replay', blunderCount: 0, missCount: 0 };
    expect(projectGameReview(game, buildAnalysis({ blunders: [] }), new Set())).toEqual(nothing);
    const hurried = buildPlayedGame({ clockSecondsByPly: [60, 60, 50, 9, 40, 5, 30] });
    expect(projectGameReview(hurried, buildAnalysis(), new Set())).toEqual(nothing);
  });
});

describe('selectSettledReviewKind', () => {
  it('is any kind but a game that waits', () => {
    expect(selectSettledReviewKind('to-replay')).toBeNull();
    expect(selectSettledReviewKind('replayed')).toBe('replayed');
  });
});

describe('selectRecalledCardIds', () => {
  it('keeps the cards recalled at least once', () => {
    expect(
      selectRecalledCardIds([
        { cardId: 'blunder:a-5', outcome: 'missed' },
        { cardId: 'blunder:b-5', outcome: 'recalled' },
        { cardId: 'blunder:b-5', outcome: 'missed' },
      ]),
    ).toEqual(new Set(['blunder:b-5']));
  });
});

describe('selectAnalysisOffer', () => {
  it('offers the latest games first, then more, then nothing', () => {
    expect(selectAnalysisOffer(GAMES, [])).toEqual({ kind: 'first', count: 3 });
    expect(selectAnalysisOffer(GAMES, [buildAnalysis({ id: 'b', grades: [] })])).toEqual({
      kind: 'more',
      count: 2,
    });
    expect(
      selectAnalysisOffer(
        GAMES,
        ['a', 'b', 'c'].map((id) => buildAnalysis({ id, grades: [] })),
      ),
    ).toBeNull();
  });

  it('counts the games analysed before the grades, and says so when only they wait', () => {
    expect(selectAnalysisOffer(GAMES, [buildAnalysis({ id: 'b' })])).toEqual({
      kind: 'more',
      count: 3,
    });
    const analyses = [
      buildAnalysis({ id: 'a' }),
      buildAnalysis({ id: 'b' }),
      buildAnalysis({ id: 'c', grades: [] }),
    ];
    expect(selectAnalysisOffer(GAMES, analyses)).toEqual({ kind: 'again', count: 2 });
  });

  it('offers at most 20 games, and ignores the analysis of a game not shown', () => {
    const games = Array.from({ length: 21 }, (_unused, index) =>
      buildPlayedGame({ id: `game-${index}` }),
    );
    expect(selectAnalysisOffer(games, [buildAnalysis({ id: 'elsewhere' })])).toEqual({
      kind: 'first',
      count: 20,
    });
  });
});

describe('selectShownSection', () => {
  it('shows the import until there is a game, then what the reader chose', () => {
    expect(selectShownSection(0, 'list')).toBe('import');
    expect(selectShownSection(1, 'list')).toBe('list');
    expect(selectShownSection(1, 'import')).toBe('import');
  });
});

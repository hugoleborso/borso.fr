import { describe, expect, it } from 'vitest';
import { buildReviewEvent } from '@/review/review.test-utils';
import {
  type OpeningProgressInput,
  projectOpeningProgress,
  selectSearchedRows,
} from './opening-progress.core';
import { buildPlayedGames } from './played-game.test-utils';

const NOW = new Date('2026-03-31T12:00:00.000Z');
const FRENCH = { openingId: 'french', openingName: 'French Defense', lineName: 'French Defense' };
const CARO = { openingId: 'caro', openingName: 'Caro-Kann Defense', lineName: 'Caro-Kann Defense' };
const PIRC = { openingId: 'pirc', openingName: 'Pirc Defense', lineName: 'Pirc Defense' };

function buildAnswers(prefix: string, count: number) {
  return Array.from({ length: count }, (_unused, index) =>
    buildReviewEvent(index, `trap:${prefix}${index}`, '2026-03-20T08:00:00.000Z', 'recalled', {
      id: `${prefix}${index}`,
    }),
  );
}

function buildInput(change: Partial<OpeningProgressInput> = {}): OpeningProgressInput {
  const games = [
    ...buildPlayedGames(8, 'french', { outcome: 'lost' }),
    ...buildPlayedGames(9, 'other', { timeClass: 'blitz' }),
  ];
  const events = [
    ...buildAnswers('french', 8),
    ...buildAnswers('caro', 1),
    ...buildAnswers('pirc', 2),
    buildReviewEvent(90, 'word:fork', '2026-03-20T08:00:00.000Z', 'missed'),
  ];
  const openings = { french: FRENCH, caro: CARO, pirc: PIRC };
  return {
    games,
    events,
    ratingByCardId: new Map(events.map((event) => [event.cardId, 1200])),
    openingByGameId: new Map(
      games.filter((game) => game.id.startsWith('french')).map((game) => [game.id, FRENCH]),
    ),
    openingByCardId: new Map(
      Object.entries(openings).flatMap(([prefix, opening]) =>
        events
          .filter((event) => event.cardId.startsWith(`trap:${prefix}`))
          .map((event) => [event.cardId, opening] as const),
      ),
    ),
    view: 'all',
    now: NOW,
    ...change,
  };
}

// @FollowsBlueprint test-pure-unit
describe('projectOpeningProgress', () => {
  it('puts the most played first, then the most trained', () => {
    const { rows } = projectOpeningProgress(buildInput());
    expect(
      rows.map((row) => [
        row.openingId,
        row.openingName,
        row.games?.games ?? null,
        row.training?.answerCount ?? null,
      ]),
    ).toEqual([
      ['other-openings', null, 9, null],
      ['french', 'French Defense', 8, 8],
      ['pirc', 'Pirc Defense', null, 2],
      ['caro', 'Caro-Kann Defense', null, 1],
    ]);
  });

  it('puts the most trained first among openings played as often', () => {
    const caroGames = buildPlayedGames(8, 'caro');
    const pircGames = buildPlayedGames(8, 'pirc');
    const games = [...buildPlayedGames(8, 'other'), ...caroGames, ...pircGames];
    const openingByGameId = new Map([
      ...caroGames.map((game) => [game.id, CARO] as const),
      ...pircGames.map((game) => [game.id, PIRC] as const),
    ]);
    const { rows } = projectOpeningProgress(buildInput({ games, openingByGameId }));
    expect(rows.slice(0, 3).map((row) => row.openingId)).toEqual([
      'pirc',
      'caro',
      'other-openings',
    ]);
  });

  it('joins the gap to its opening, never to the other openings', () => {
    const { rows } = projectOpeningProgress(buildInput());
    expect(rows.map((row) => row.gap?.verdict ?? null)).toEqual([
      null,
      'training-ahead',
      null,
      null,
    ]);
  });

  it('sums every opening up, and the last 20 games', () => {
    const progress = projectOpeningProgress(buildInput());
    expect(progress.training.answerCount).toBe(11);
    expect(progress.games.games).toBe(17);
    expect(progress.recentGames.games).toBe(17);
  });

  it('keeps one cadence for the games, and the gap over them all', () => {
    const progress = projectOpeningProgress(buildInput({ view: 'blitz' }));
    expect(progress.games.games).toBe(9);
    expect(progress.rows.map((row) => [row.openingId, row.games?.games ?? null])).toEqual([
      ['other-openings', 9],
      ['french', null],
      ['pirc', null],
      ['caro', null],
    ]);
    expect(progress.rows[1]?.gap?.verdict).toBe('training-ahead');
  });
});

describe('selectSearchedRows', () => {
  const rows = ['Défense française', 'Caro-Kann', 'Pirc'].map((name) => ({ name }));

  it('shows the first ones until something is typed', () => {
    expect(selectSearchedRows(rows, ' ', 2)).toEqual(rows.slice(0, 2));
  });

  it('finds a part of a name without its accents nor its capitals', () => {
    expect(selectSearchedRows(rows, ' FRANCAISE ', 1)).toEqual([rows[0]]);
    expect(selectSearchedRows(rows, 'pïrc', 1)).toEqual([rows[2]]);
    expect(selectSearchedRows(rows, 'sicilian', 1)).toEqual([]);
  });

  it('keeps a letter whose capital takes two letters apart from those two', () => {
    const weiss = [{ name: 'Weiß' }];
    expect(selectSearchedRows(weiss, 'weiß', 1)).toEqual(weiss);
    expect(selectSearchedRows(weiss, 'weiss', 1)).toEqual([]);
  });
});

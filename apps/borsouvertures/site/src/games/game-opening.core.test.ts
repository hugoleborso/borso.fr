import { expect, it } from 'vitest';
import { buildOpeningIndex } from '@/openings-lookup/opening-lookup.core';
import { buildOpening } from '@/openings-lookup/openings.test-utils';
import { describeGameOpening } from './game-opening.core';
import { buildPlayedGame } from './games.test-utils';

const MOVES = [
  'e2e4',
  'e7e5',
  'g1f3',
  'b8c6',
  'f1c4',
  'f8c5',
  'e1g1',
  'g8f6',
  'd2d3',
  'd7d6',
] as const;

// @FollowsBlueprint test-pure-unit
it('names the opening and shows the position its name stands for', () => {
  const index = buildOpeningIndex([
    buildOpening('Italian Game', [['Italian Game: Main Line', 'e4 e5 Nf3 Nc6 Bc4']]),
  ]);
  expect(describeGameOpening(buildPlayedGame({ movesUci: [...MOVES] }), index)).toEqual({
    openingName: 'Italian Game',
    name: 'Italian Game: Main Line',
    variationName: 'Italian Game: Main Line',
    fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 0 3',
  });
});

it('shows the position after four moves each when the book has no name for it', () => {
  expect(
    describeGameOpening(buildPlayedGame({ movesUci: [...MOVES] }), buildOpeningIndex([])),
  ).toEqual({
    openingName: null,
    name: null,
    variationName: null,
    fen: 'r1bqk2r/pppp1ppp/2n2n2/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQ1RK1 w kq - 0 5',
  });
});

it('names no variation when the game only reached the opening', () => {
  const index = buildOpeningIndex([
    buildOpening('Italian Game', [['Italian Game', 'e4 e5 Nf3 Nc6 Bc4']]),
  ]);
  const opening = describeGameOpening(buildPlayedGame({ movesUci: [...MOVES] }), index);
  expect(opening.name).toBe('Italian Game');
  expect(opening.variationName).toBeNull();
});

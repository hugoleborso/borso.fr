import { describe, expect, it } from 'vitest';
import { buildPlayedGame } from './games.test-utils';
import {
  buildImportedGame,
  countGamesOfPlayer,
  listValidStoredGames,
  selectPlayedGames,
  toImportedGame,
  toStoredGame,
} from './imported-game.core';

function buildImported() {
  return buildImportedGame('InventedReader', buildPlayedGame());
}

function buildImportedWithoutClock() {
  return buildImportedGame(
    'inventedreader',
    buildPlayedGame({
      id: 'lichess-inVent01',
      site: 'lichess',
      movesUci: ['a7a8q'],
      initialSeconds: null,
      incrementSeconds: null,
      clockSecondsByPly: null,
    }),
  );
}

// @FollowsBlueprint test-pure-unit
describe('a stored game', () => {
  it('holds its moves and clocks as two texts, under its player', () => {
    const { movesUci, clockSecondsByPly, id, ...facts } = buildPlayedGame();
    expect([id, movesUci.length, clockSecondsByPly?.length]).toEqual(['chesscom-live-1001', 7, 7]);
    expect(toStoredGame(buildImported())).toEqual({
      ...facts,
      id: 'inventedreader/chesscom-live-1001',
      playerName: 'inventedreader',
      gameId: 'chesscom-live-1001',
      moves: 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6 h5f7',
      clocks: '180 179.1 178 170 175 160.5 174',
    });
  });

  it('comes back as it was, with or without a clock', () => {
    for (const imported of [buildImported(), buildImportedWithoutClock()]) {
      const rows = listValidStoredGames([structuredClone(toStoredGame(imported))]);
      expect(rows.map((row) => toImportedGame(row))).toEqual([imported]);
    }
  });

  it('keeps promotions and hundredths of a second', () => {
    const row = {
      ...toStoredGame(buildImported()),
      moves: 'a7a8q b2b1n a7b8r',
      clocks: '1.25 179.15 10.75',
    };
    expect(listValidStoredGames([row])).toEqual([row]);
  });

  it.each([
    { moves: '' },
    { moves: 'e2e4 x' },
    { moves: 'xe2e4' },
    { clocks: '180 1.5x' },
    { moves: 'e2e4 e9e5' },
    { moves: 'e2e4  e7e5' },
    { moves: 'x e2e4' },
    { clocks: '180 soon' },
    { clocks: 'a180' },
    { url: 'javascript:alert(1)' },
    { endedAt: 'yesterday' },
    { timeClass: 'classical' },
    { readerSide: 'middle' },
    { gameId: 7 },
  ])('is dropped alone when it holds %o', (change) => {
    const row = toStoredGame(buildImported());
    expect(listValidStoredGames([{ ...row, ...change }, row, null])).toEqual([row]);
  });
});

describe('selectPlayedGames', () => {
  const older = buildPlayedGame({ id: 'a', endedAt: '2026-12-01T00:00:00.000Z' });
  const newer = buildPlayedGame({ id: 'c', endedAt: '2026-12-02T00:00:00.000Z' });
  const sameTime = buildPlayedGame({ id: 'b', endedAt: '2026-12-02T00:00:00.000Z' });
  const imported = [older, newer, sameTime].map((game) => buildImportedGame('ab', game));

  it('lists the games of the names in the settings, newest first', () => {
    expect(selectPlayedGames(imported, { chesscom: 'AB', lichess: '' })).toEqual([
      sameTime,
      newer,
      older,
    ]);
    expect(
      selectPlayedGames(imported.toReversed(), { chesscom: 'ab', lichess: '' }).map(
        (game) => game.id,
      ),
    ).toEqual(['b', 'c', 'a']);
  });

  it('hides the games of another name or another site', () => {
    expect(selectPlayedGames(imported, { chesscom: 'cd', lichess: 'ab' })).toEqual([]);
  });

  it('counts the games of a player on one site, whatever the case of the name', () => {
    expect(countGamesOfPlayer(imported, 'chesscom', 'AB')).toBe(3);
    expect(countGamesOfPlayer(imported, 'lichess', 'ab')).toBe(0);
    expect(countGamesOfPlayer(imported, 'chesscom', 'cd')).toBe(0);
  });
});

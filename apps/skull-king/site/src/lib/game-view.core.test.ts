import { suggestAvatar } from '@domain/pirate-avatar.core';
import { NO_BONUS } from '@domain/scoring.core';
import { describe, expect, it } from 'vitest';
import { type GameView, parseBroadcast, parseChangeNotice } from './game-view.core';

const EARLIER = '2026-11-22T10:00:00.000Z';

function aGame(readAt: string): GameView {
  return {
    joinCode: 'BRIG',
    phase: 'bidding',
    currentRound: 1,
    players: [
      { id: 'p1', seat: 0, name: 'Hugo', icon: 'skull', color: 'gold', avatar: suggestAvatar(0) },
    ],
    rounds: [
      {
        number: 1,
        cardCount: 1,
        isKrakenPlayed: false,
        isWhiteWhaleDiscard: false,
        entries: [
          {
            playerId: 'p1',
            bid: null,
            bidAdjustment: 0,
            rascalBet: 0,
            isMissed: false,
            tricks: null,
            bonuses: NO_BONUS,
          },
        ],
      },
    ],
    revision: 1,
    hasExpansion: false,
    readAt,
  };
}

// @FollowsBlueprint test-pure-unit
describe('parseBroadcast', () => {
  it('reads the game out of a well formed broadcast', () => {
    const game = aGame(EARLIER);
    expect(parseBroadcast(JSON.stringify({ kind: 'game', game }))).toEqual(game);
  });

  it('reads the expansion of the game and the counts of its cards', () => {
    const game = aGame(EARLIER);
    const bonuses = {
      ...NO_BONUS,
      expansionEight: 4,
      expansionSeven: 3,
      firstMateCaptured: 1,
      seaMonsterByDavyJones: 2,
    };
    const expanded: GameView = {
      ...game,
      hasExpansion: true,
      rounds: game.rounds.map((round) => ({
        ...round,
        entries: round.entries.map((entry) => ({ ...entry, bonuses })),
      })),
    };
    expect(parseBroadcast(JSON.stringify({ kind: 'game', game: expanded }))).toEqual(expanded);
  });

  it('reads a game sent before the expansion existed as one without it', () => {
    const added = new Set([
      'hasExpansion',
      'expansionEight',
      'expansionSeven',
      'firstMateCaptured',
      'seaMonsterByDavyJones',
    ]);
    const message = JSON.stringify({ kind: 'game', game: aGame(EARLIER) }, (key, value: unknown) =>
      added.has(key) ? undefined : value,
    );
    expect(message).not.toContain('xpansion');
    expect(parseBroadcast(message)).toEqual(aGame(EARLIER));
  });

  it('answers null for a message of another kind', () => {
    expect(parseBroadcast(JSON.stringify({ kind: 'ping', game: aGame(EARLIER) }))).toBeNull();
  });

  it('answers null for a game whose phase the site does not know', () => {
    const game = { ...aGame(EARLIER), phase: 'lobby' };
    expect(parseBroadcast(JSON.stringify({ kind: 'game', game }))).toBeNull();
  });

  it('answers null for text that is not JSON', () => {
    expect(parseBroadcast('not json')).toBeNull();
  });
});

describe('parseChangeNotice', () => {
  it('reads the game and the revision out of a notice', () => {
    const message = JSON.stringify({ kind: 'game-changed', joinCode: 'BRIG', revision: 4 });
    expect(parseChangeNotice(message)).toStrictEqual({ joinCode: 'BRIG', revision: 4 });
  });

  it('answers null for a broadcast of the whole game, and for text that is not JSON', () => {
    expect(parseChangeNotice(JSON.stringify({ kind: 'game', game: aGame(EARLIER) }))).toBeNull();
    expect(parseChangeNotice('not json')).toBeNull();
  });
});

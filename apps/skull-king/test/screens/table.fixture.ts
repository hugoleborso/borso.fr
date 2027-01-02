import type { InferResponseType } from 'hono/client';
import { suggestAvatar } from '@domain/pirate-avatar.core';
import { suggestMark } from '@domain/player-mark.core';
import { ROUND_COUNT, type RoundPhase, selectCardCount } from '@domain/round.core';
import { type BonusCounts, NO_BONUS, selectMaximumBonusCount } from '@domain/scoring.core';
import type { api } from '@site/lib/api.client';
import type { Regular } from '@site/lib/roster.core';

type Games = typeof api.api.games;
export type Game = InferResponseType<Games[':code']['$get'], 200>['game'];
export type MyGames = InferResponseType<(typeof api.api.accounts.me.games)['$get'], 200>['games'];
export type Account = NonNullable<
  InferResponseType<(typeof api.api.accounts.me)['$get'], 200>['account']
>;

type Round = Game['rounds'][number];
type Entry = Round['entries'][number];

export const TODAY = '2026-12-26T12:00:00.000Z';
export const SOCKET_PATH = '/realtime';

const NAMES = [
  'Hugo',
  'Léa',
  'Maximilien',
  'Inès',
  'Barberousse',
  'Anne',
  'Calico Jack',
  'Mary',
  'Surcouf',
  'Grace',
  'Rackham',
  'Zheng',
  'Duguay',
  'Olivier',
  'Sayyida',
  'Jeanne',
] as const;
const WIDE_NAMES = Array.from({ length: 16 }, (_, seat) =>
  String.fromCodePoint(65 + seat).padEnd(16, 'W'),
);

export const account: Account = { id: 'account-1', name: 'Hugo', icon: 'skull', color: 'gold' };

function makeRegular(name: string, seat: number): Regular {
  return { name, ...suggestMark(seat), avatar: suggestAvatar(seat) };
}

export function makeRegulars(count: number, areWide = false): readonly Regular[] {
  return (areWide ? WIDE_NAMES : NAMES).slice(0, count).map(makeRegular);
}

function makePlayers(count: number, areWide: boolean): Game['players'] {
  return (areWide ? WIDE_NAMES : NAMES).slice(0, count).map((name, seat) => ({
    id: `player-${String(seat)}`,
    seat,
    name,
    ...suggestMark(seat),
    avatar: suggestAvatar(seat),
    accountId: null,
  }));
}

function makeFullBonuses(hasExpansion: boolean): BonusCounts {
  return {
    standardFourteen: selectMaximumBonusCount('standardFourteen', hasExpansion),
    blackFourteen: selectMaximumBonusCount('blackFourteen', hasExpansion),
    mermaidByPirate: selectMaximumBonusCount('mermaidByPirate', hasExpansion),
    pirateBySkullKing: selectMaximumBonusCount('pirateBySkullKing', hasExpansion),
    skullKingByMermaid: selectMaximumBonusCount('skullKingByMermaid', hasExpansion),
    loot: selectMaximumBonusCount('loot', hasExpansion),
    expansionEight: selectMaximumBonusCount('expansionEight', hasExpansion),
    expansionSeven: selectMaximumBonusCount('expansionSeven', hasExpansion),
    firstMateCaptured: selectMaximumBonusCount('firstMateCaptured', hasExpansion),
    seaMonsterByDavyJones: selectMaximumBonusCount('seaMonsterByDavyJones', hasExpansion),
  };
}

function makeEntry(
  playerId: string,
  seat: number,
  cardCount: number,
  hasExpansion: boolean,
): Entry {
  const isMissed = seat % 3 === 1;
  const bid = seat === 0 ? cardCount : 0;
  return {
    playerId,
    bid,
    bidAdjustment: seat === 2 ? -1 : 0,
    rascalBet: seat === 0 ? 20 : 0,
    isMissed,
    tricks: isMissed ? cardCount : null,
    bonuses: seat === 0 ? makeFullBonuses(hasExpansion) : NO_BONUS,
  };
}

function makeBalancedEntries(
  players: Game['players'],
  cardCount: number,
  hasExpansion: boolean,
): Round['entries'] {
  return players.map((player, seat) => ({
    ...makeEntry(player.id, seat, cardCount, hasExpansion),
    bidAdjustment: 0,
    isMissed: false,
    tricks: null,
  }));
}

export interface Table {
  readonly code: string;
  readonly phase: RoundPhase;
  readonly seats: number;
  readonly round: number;
  readonly areWide?: boolean;
  readonly hasExpansion?: boolean;
  readonly entries?: 'balanced' | 'mixed' | 'unbid' | 'unbalanced';
}

function makeCurrentEntries(
  players: Game['players'],
  cardCount: number,
  { entries: dealt = 'balanced', hasExpansion = false }: Table,
): Round['entries'] {
  if (dealt === 'mixed') {
    return players.map((player, seat) => ({
      ...makeEntry(player.id, seat, cardCount, hasExpansion),
      tricks: seat % 3 === 1 && seat > 1 ? 1 : null,
    }));
  }
  if (dealt === 'unbid') {
    return players.map((player, seat) => ({
      ...makeEntry(player.id, seat, cardCount, hasExpansion),
      bid: seat % 2 === 0 ? cardCount : null,
      isMissed: false,
      tricks: null,
    }));
  }
  return makeBalancedEntries(players, cardCount, hasExpansion);
}

// @FollowsBlueprint test-fixtures-object-mother
export function makeGame(table: Table): Game {
  const { hasExpansion = false } = table;
  const players = makePlayers(table.seats, table.areWide === true);
  const rounds = Array.from({ length: Math.min(table.round, ROUND_COUNT) }, (_, index) => {
    const number = index + 1;
    const cardCount = selectCardCount(number, players.length, hasExpansion);
    const isCurrent = number === table.round;
    const isWrong = table.entries === 'unbalanced' && number === 2;
    const roundEntries = isCurrent
      ? makeCurrentEntries(players, cardCount, table)
      : makeBalancedEntries(players, cardCount, hasExpansion);
    return {
      number,
      cardCount,
      isKrakenPlayed: false,
      isWhiteWhaleDiscard: false,
      entries: isWrong ? roundEntries.map((entry) => ({ ...entry, bid: cardCount })) : roundEntries,
    };
  });
  return {
    joinCode: table.code,
    phase: table.phase,
    currentRound: table.round,
    rematchJoinCode: null,
    revision: 1,
    hasExpansion,
    readAt: TODAY,
    players,
    rounds,
  };
}

export const myGames: MyGames = Array.from({ length: 14 }, (_, index) => {
  const seats = index % 2 === 0 ? 8 : 3;
  const players = makePlayers(seats, false).map(({ seat, icon, color, avatar, accountId }) => ({
    seat,
    icon,
    color,
    avatar,
    accountId,
  }));
  const isFinished = index % 3 !== 0;
  return {
    joinCode: `GA${String.fromCodePoint(65 + index)}E`,
    phase: isFinished ? 'finished' : 'scoring',
    currentRound: isFinished ? ROUND_COUNT : 7,
    openedAt: new Date(Date.parse(TODAY) - index * 86_400_000 * 9).toISOString(),
    players,
    myRank: index % 4 === 0 ? null : 8,
    winnerSeats: isFinished ? (index === 2 ? players.map(({ seat }) => seat) : [1]) : [],
  };
});

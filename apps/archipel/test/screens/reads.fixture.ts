import type { PlayerColour } from '@domain/game-settings.types';
import type { ReplayView } from '@domain/views/replay-view.types';
import type { PlayerView } from '@site/lib/account/account.queries';
import type { GroupSummary, LeaderboardAnswer } from '@site/lib/groups/groups.queries';
import type { HistoryPage, StatisticsAnswer } from '@site/lib/history/history.queries';
import { TABLE_COLOURS } from '../../browser/browser-table.test-utils';
import { playedGame } from './states.fixture';
import { CODE } from './tables.fixture';

export const GROUP_ID = '11111111-1111-4111-8111-111111111111';

const MANY = 14;
const SIX = 6;
const DICE_SUMS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const EVENING = '2026-12-20T18:00:00.000Z';
const NAMES = [
  'Camille',
  'Maximilienne-Alexandrine',
  'Inès',
  'Jean-Christophe',
  'Théo',
  'Léa',
] as const;

const colourAt = (index: number): PlayerColour => TABLE_COLOURS[index % SIX] ?? 'red';
const nameAt = (index: number): string => NAMES[index % SIX] ?? '';
const numbered = <TItem>(build: (index: number) => TItem): TItem[] =>
  Array.from({ length: MANY }, (_, index) => build(index));
const codeAt = (index: number): string => `KX7P${String.fromCodePoint(65 + index)}`;

export const PLAYER: PlayerView = {
  id: 'p0',
  nickname: 'Maximilienne-Alexandrine',
  colour: 'blue',
  isGuest: false,
  email: 'maximilienne-alexandrine.de-montgolfier@example.org',
  signInMethods: ['google', 'password'],
};

export const GUEST: PlayerView = { ...PLAYER, isGuest: true, email: null, signInMethods: [] };

const SEATS = Array.from({ length: SIX }, (_, seat) => ({
  seat,
  kind: seat === 4 ? ('bot' as const) : ('human' as const),
  nickname: nameAt(seat),
  colour: colourAt(seat),
  botLevel: seat === 4 ? ('solid' as const) : null,
  points: 10 - seat,
}));

export const HISTORY: HistoryPage = {
  games: numbered((index) => ({
    code: codeAt(index),
    status: index === 0 ? ('live' as const) : ('finished' as const),
    mode: index % 3 === 1 ? ('rush' as const) : ('classic' as const),
    expansions: ['sea' as const, 'cities' as const],
    pointTarget: 14,
    startedAt: EVENING,
    finishedAt: index === 0 ? null : EVENING,
    groupId: index % 2 === 0 ? GROUP_ID : null,
    ownSeat: 0,
    seats: SEATS,
    winner: index === 0 ? null : index % SIX,
  })),
  next: 'next-page',
};

export const STATISTICS: StatisticsAnswer = {
  code: CODE,
  mode: 'classic',
  expansions: [],
  startedAt: EVENING,
  finishedAt: EVENING,
  groupId: null,
  groupOffer: 'make',
  seats: SEATS,
  statistics: {
    rollCount: 128,
    turnCount: 128,
    durationSeconds: 5400,
    winner: 0,
    finalPoints: SEATS.map(() => 10),
    dice: DICE_SUMS.map((sum) => ({ sum, rolled: sum * 2, expected: 12 })),
    tallies: SEATS.map(({ seat }) => ({
      seat,
      received: { wood: 121, brick: 118, wheat: 127, wool: 119, ore: 124 },
      lostToBlocker: 112,
      lostToDiscard: 114,
      tradesWithPlayers: 111,
      tradesWithBank: 110,
    })),
    longestRoad: { seat: 0, size: 14 },
    largestArmy: { seat: 2, size: 5 },
    pointsOverTime: numbered((turn) => ({
      revision: turn,
      turn,
      points: SEATS.map(({ seat }) => Math.min(10, Math.floor((turn * (SIX - seat)) / 8))),
    })),
    keyMoments: numbered((turn) => ({
      revision: turn + 1,
      turn: turn + 1,
      seat: turn % SIX,
      kind: turn % 2 === 0 ? ('longest-road' as const) : ('largest-army' as const),
    })),
  },
};

export function replayAnswer(): { readonly code: string; readonly replay: ReplayView } {
  const { state, records } = playedGame(SIX);
  return { code: CODE, replay: { revision: state.revision, state, records } };
}

const MEMBERS = numbered((index) => ({
  playerId: `p${String(index)}`,
  nickname: nameAt(index),
  colour: colourAt(index),
  isYou: index === 0,
}));

export const GROUPS: readonly GroupSummary[] = numbered((index) => ({
  id: index === 0 ? GROUP_ID : `group-${String(index)}`,
  name: `Les Bâtisseurs ${String(index + 1)}`,
  createdAt: EVENING,
  members: MEMBERS,
  gamesPlayed: 120 + index,
  lastPlayedAt: EVENING,
  liveGame: index === 0 ? { code: CODE, status: 'lobby', startedAt: EVENING } : null,
}));

export const LEADERBOARD: LeaderboardAnswer = {
  rows: numbered((index) => ({
    rank: index + 1,
    playerId: `p${String(index)}`,
    nickname: nameAt(index),
    colour: colourAt(index),
    isYou: index === 0,
    gamesPlayed: 120,
    wins: 100 - index,
    winRate: 0.85,
    totalPoints: 1200,
    averagePoints: 9.6,
  })),
  games: numbered((index) => ({
    code: codeAt(index),
    mode: index % 2 === 0 ? 'classic' : 'rush',
    finishedAt: EVENING,
    winner: { nickname: nameAt(index), botLevel: null, colour: colourAt(index), points: 14 },
  })),
};

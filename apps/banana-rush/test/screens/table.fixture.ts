import type { InferResponseType } from 'hono/client';
import { MAXIMUM_BID_BANANAS } from '@domain/bid.core';
import { MONKEY_AVATARS } from '@domain/monkey.core';
import type { api } from '@site/lib/api.client';

type Games = typeof api.api.games;
export type Game = InferResponseType<Games[':code']['$get'], 200>['game'];
export type Rounds = InferResponseType<Games[':code']['rounds']['$get'], 200>['rounds'];

type Player = Game['players'][number];
type Round = Rounds[number];

export const TODAY = '2026-12-26T12:00:00.000Z';
export const SOCKET_PATH = '/realtime';

const NICKNAMES = [
  'Hugo',
  'Léa',
  'Maximilien',
  'Inès',
  'Barnabé',
  'Zoé',
  'Constantin',
  'Alex',
] as const;
const RICHEST_STASH = 9_999;
const ROUND_AGE_MS = 5_000;
const ROUND_COUNT = 24;

export const viewerId = 'player-0';

function makePlayers(count: number, areWide: boolean, havingBid: number): Player[] {
  return NICKNAMES.slice(0, count).map((nickname, seat) => ({
    id: `player-${String(seat)}`,
    nickname: areWide ? String(seat).padEnd(16, 'W') : nickname,
    avatar: MONKEY_AVATARS[seat] ?? 'chimp',
    stashBananas: RICHEST_STASH - seat,
    isHost: seat === 0,
    hasBid: seat < havingBid,
  }));
}

function makeRound(players: readonly Player[], roundNumber: number, isTie: boolean): Round {
  return {
    roundNumber,
    crateBefore: RICHEST_STASH,
    crateAfter: RICHEST_STASH,
    outcomes: players.map((player, seat) => {
      const isWinner = seat === 0 || (isTie && seat === 1);
      const isReceiver = !isTie && seat === 1;
      const isBust = seat === 2;
      return {
        playerId: player.id,
        bid: MAXIMUM_BID_BANANAS - (isWinner ? 0 : seat),
        stashBefore: RICHEST_STASH,
        stashAfter: isBust ? 0 : RICHEST_STASH,
        crateWon: isWinner ? RICHEST_STASH : 0,
        tariffPaid: isWinner && !isTie ? MAXIMUM_BID_BANANAS : 0,
        tariffReceived: isReceiver ? MAXIMUM_BID_BANANAS : 0,
        busted: isBust,
      };
    }),
  };
}

export interface Table {
  readonly code: string;
  readonly status: Game['status'];
  readonly players: number;
  readonly seats?: number;
  readonly areWide?: boolean;
  readonly havingBid?: number;
  readonly isWatched?: boolean;
  readonly hasHistory?: boolean;
  readonly isTie?: boolean;
  readonly timer?: number;
  readonly isHostViewer?: boolean;
}

// @FollowsBlueprint test-fixtures-object-mother
export function makeGame(table: Table): Game {
  const { status, seats = table.players, havingBid = 0, isHostViewer = true } = table;
  const players = makePlayers(table.players, table.areWide === true, havingBid);
  const isViewerSeated = table.isWatched !== true;
  const viewer = isHostViewer ? players[0] : players[1];
  const winners = table.isTie === true ? players.slice(0, 2) : players.slice(0, 1);
  return {
    joinCode: table.code,
    status,
    maxPlayers: seats,
    freeSeats: seats - players.length,
    winningScore: 500,
    roundTimerSeconds: table.timer ?? null,
    crateBananas: RICHEST_STASH,
    currentRound: ROUND_COUNT + 1,
    roundOpenedAt:
      status === 'playing' ? new Date(Date.parse(TODAY) - ROUND_AGE_MS).toISOString() : null,
    players,
    lastRound:
      table.hasHistory === true ? makeRound(players, ROUND_COUNT, table.isTie === true) : null,
    rematchJoinCode: null,
    winnerIds: status === 'finished' ? winners.map(({ id }) => id) : [],
    viewerId: isViewerSeated ? (viewer?.id ?? null) : null,
    viewerBid: isViewerSeated && viewer?.hasBid === true ? MAXIMUM_BID_BANANAS : null,
  };
}

export function makeRounds(game: Game): Rounds {
  return Array.from({ length: ROUND_COUNT }, (_, index) =>
    makeRound(game.players, index + 1, index % 2 === 1),
  );
}

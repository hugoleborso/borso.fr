import { RESOURCES } from '@domain/board/board.types';
import type { BotLevel, PlayerColour, SeatIndex, SeatKind } from '@domain/game-settings.types';

interface ViewSeat {
  readonly seat: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
}

interface ViewTally {
  readonly seat: SeatIndex;
  readonly received: Readonly<Record<(typeof RESOURCES)[number], number>>;
  readonly lostToBlocker: number;
  readonly lostToDiscard: number;
  readonly tradesWithPlayers: number;
  readonly tradesWithBank: number;
}

interface ViewMoment {
  readonly points: readonly number[];
}

export interface SeatRow {
  readonly seat: SeatIndex;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
  readonly isBot: boolean;
  readonly counts: Readonly<Record<string, number>>;
}

export interface PointsSeries {
  readonly seat: SeatIndex;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
  readonly points: readonly number[];
}

export type StatisticsTab = 'dice' | 'cards' | 'time';

function describeSeat(seats: readonly ViewSeat[], seat: SeatIndex) {
  const found = seats.find((candidate) => candidate.seat === seat);
  return {
    seat,
    nickname: found?.nickname ?? '',
    colour: found?.colour ?? 'white',
    botLevel: found?.botLevel ?? null,
    isBot: found?.kind === 'bot',
  };
}

// @FollowsBlueprint core-view-projection
export function listReceivedRows(
  seats: readonly ViewSeat[],
  tallies: readonly ViewTally[],
): SeatRow[] {
  return tallies.map((tally) => ({
    ...describeSeat(seats, tally.seat),
    counts: Object.fromEntries(RESOURCES.map((resource) => [resource, tally.received[resource]])),
  }));
}

export function listExchangeRows(
  seats: readonly ViewSeat[],
  tallies: readonly ViewTally[],
): SeatRow[] {
  return tallies.map((tally) => ({
    ...describeSeat(seats, tally.seat),
    counts: {
      blocker: tally.lostToBlocker,
      discard: tally.lostToDiscard,
      players: tally.tradesWithPlayers,
      bank: tally.tradesWithBank,
    },
  }));
}

export function listPointsSeries(
  seats: readonly ViewSeat[],
  moments: readonly ViewMoment[],
): PointsSeries[] {
  return [...seats]
    .sort((left, right) => left.seat - right.seat)
    .map((seat) => ({
      seat: seat.seat,
      nickname: seat.nickname,
      colour: seat.colour,
      botLevel: seat.botLevel,
      points: [0, ...moments.map((moment) => moment.points[seat.seat] ?? 0)],
    }));
}

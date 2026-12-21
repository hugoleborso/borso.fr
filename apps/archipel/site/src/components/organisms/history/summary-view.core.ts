import type { PlayerColour, SeatIndex, SeatKind } from '@domain/game-settings.types';

interface SummarySeat {
  readonly seat: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
}

interface SummaryMoment {
  readonly revision: number;
  readonly turn: number;
  readonly seat: SeatIndex;
  readonly kind: 'longest-road' | 'largest-army' | 'victory';
}

export interface MomentLine extends SummaryMoment {
  readonly nickname: string;
  readonly colour: PlayerColour;
}

export interface WinnerLine {
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly isBot: boolean;
  readonly points: number;
}

// @FollowsBlueprint core-view-projection
export function listMomentLines(
  seats: readonly SummarySeat[],
  moments: readonly SummaryMoment[],
): MomentLine[] {
  return moments.flatMap((moment) => {
    const seat = seats.find((candidate) => candidate.seat === moment.seat);
    return seat === undefined ? [] : [{ ...moment, nickname: seat.nickname, colour: seat.colour }];
  });
}

export function describeWinner(
  seats: readonly SummarySeat[],
  winner: SeatIndex | null,
  finalPoints: readonly number[],
): WinnerLine | null {
  const seat = seats.find((candidate) => candidate.seat === winner);
  if (seat === undefined) return null;
  return {
    nickname: seat.nickname,
    colour: seat.colour,
    isBot: seat.kind === 'bot',
    points: finalPoints[seat.seat] ?? 0,
  };
}

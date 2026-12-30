import type { BotLevel, PlayerColour, SeatIndex, SeatKind } from '@domain/game-settings.types';

interface SummarySeat {
  readonly seat: SeatIndex;
  readonly kind: SeatKind;
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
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
  readonly botLevel: BotLevel | null;
}

export interface WinnerLine {
  readonly nickname: string;
  readonly colour: PlayerColour;
  readonly botLevel: BotLevel | null;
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
    return seat === undefined
      ? []
      : [{ ...moment, nickname: seat.nickname, colour: seat.colour, botLevel: seat.botLevel }];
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
    botLevel: seat.botLevel,
    isBot: seat.kind === 'bot',
    points: finalPoints[seat.seat] ?? 0,
  };
}

export interface GroupChoice {
  readonly canMakeGroup: boolean;
  readonly isGroupFormShown: boolean;
  readonly openGroupId: string | null;
}

export function describeGroupChoice(
  answer:
    | { readonly groupOffer: 'make' | 'open' | null; readonly groupId: string | null }
    | undefined,
  isGrouping: boolean,
): GroupChoice {
  const canMakeGroup = answer?.groupOffer === 'make';
  return {
    canMakeGroup,
    isGroupFormShown: canMakeGroup && isGrouping,
    openGroupId: answer?.groupOffer === 'open' ? answer.groupId : null,
  };
}

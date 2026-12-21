import type { ActionRecord } from '@domain/action.types';
import type { BotLevel, PlayerColour, SeatIndex } from '@domain/game-settings.types';

export interface ReplaySeat {
  readonly seat: SeatIndex;
  readonly nickname: string;
  readonly botLevel: BotLevel | null;
  readonly colour: PlayerColour;
}

// @FollowsBlueprint core-view-projection
export function listSeatColours(seats: readonly ReplaySeat[]): PlayerColour[] {
  return [...seats].sort((left, right) => left.seat - right.seat).map((seat) => seat.colour);
}

export function findSeat(seats: readonly ReplaySeat[], seat: SeatIndex | null): ReplaySeat | null {
  return seats.find((candidate) => candidate.seat === seat) ?? null;
}

export function listAppliedCountsAfterRevisions(
  records: readonly ActionRecord[],
  revisions: readonly number[],
): number[] {
  const wanted = new Set(revisions);
  return records.flatMap((record, index) => (wanted.has(record.revision) ? [index + 1] : []));
}

export function findNextMark(marks: readonly number[], applied: number): number | null {
  return marks.find((mark) => mark > applied) ?? null;
}

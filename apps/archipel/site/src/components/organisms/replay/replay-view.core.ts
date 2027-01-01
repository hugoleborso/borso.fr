import type { QueryRead } from '@borso/shared/query-cache/query-read';
import type { ActionRecord } from '@domain/action.types';
import type { BotLevel, PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { ReplaySource } from '@site/lib/replay/replay-answer.core';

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

interface ScreenRead<Data> extends QueryRead<Data> {
  readonly isLoadingError: boolean;
}

interface FinishedGame {
  readonly seats: readonly ReplaySeat[];
  readonly statistics: { readonly keyMoments: readonly { readonly revision: number }[] };
}

export type ReplayStage =
  | { readonly kind: 'loading' | 'failed' }
  | {
      readonly kind: 'player';
      readonly source: ReplaySource;
      readonly seats: readonly ReplaySeat[];
      readonly keyRevisions: readonly number[];
    };

export function selectReplayStage(
  source: ScreenRead<ReplaySource>,
  statistics: ScreenRead<FinishedGame>,
): ReplayStage {
  if (source.data !== undefined && statistics.data !== undefined) {
    return {
      kind: 'player',
      source: source.data,
      seats: statistics.data.seats,
      keyRevisions: statistics.data.statistics.keyMoments.map((moment) => moment.revision),
    };
  }
  return { kind: source.isLoadingError || statistics.isLoadingError ? 'failed' : 'loading' };
}

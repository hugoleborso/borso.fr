import { SEAT_COUNT_BOUNDS, type SeatCount } from './game-settings.types';

// @FollowsBlueprint domain-shared-selection
export function isSeatCount(value: unknown): value is SeatCount {
  return (
    Number.isInteger(value) &&
    Number(value) >= SEAT_COUNT_BOUNDS.minimum &&
    Number(value) <= SEAT_COUNT_BOUNDS.maximum
  );
}

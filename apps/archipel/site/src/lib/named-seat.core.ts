import type { ActionRecord } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { readActorSeat } from '@domain/views/record-view.core';

// @FollowsBlueprint core-decision
export function selectNamedSeat(
  record: ActionRecord,
  records: readonly ActionRecord[],
): SeatIndex | null {
  const { action } = record;
  switch (action.type) {
    case 'build-window-closed':
      return action.seat;
    case 'offer-expired': {
      const opening = records.find(({ revision }) => revision === action.offer);
      return opening === undefined ? null : readActorSeat(opening);
    }
    default:
      return readActorSeat(record);
  }
}

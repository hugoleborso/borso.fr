import type { SeatView } from '@domain/views/seat-view.types';
import { selectActiveSeat, selectOwnSeat } from './game-screen.core';
import type { RefusalNote } from './log-entries.core';

export type LogButtonShape = 'round' | 'wide' | 'refusal';

// @FollowsBlueprint core-decision
export function selectLogButtonShape(view: SeatView, live: RefusalNote | null): LogButtonShape {
  if (live !== null) return 'refusal';
  const own = selectOwnSeat(view);
  if (own === null) return 'wide';
  const isRushLive = view.rush !== null && view.phase !== 'setup';
  return isRushLive || selectActiveSeat(view) === own ? 'round' : 'wide';
}

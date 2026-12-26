import type { ActionRecord } from '@domain/action.types';
import type { SeatIndex } from '@domain/game-settings.types';
import { type LogEntry, projectLogEntry, readActorSeat } from './log-entries.core';

// @FollowsBlueprint core-view-projection
function listInvolvedSeats(record: ActionRecord): (SeatIndex | null)[] {
  const { action } = record;
  switch (action.type) {
    case 'steal':
      return [readActorSeat(record), action.victim];
    case 'confirm-trade':
      return [readActorSeat(record), action.partner];
    default:
      return [readActorSeat(record)];
  }
}

function isTakeoverOf(record: ActionRecord, seat: SeatIndex | null): boolean {
  return record.action.type === 'seat-taken-over' && record.action.seat === seat;
}

export function listAwayEntries(
  records: readonly ActionRecord[],
  seat: SeatIndex | null,
): LogEntry[] {
  const takenOver = records.findLastIndex((record) => isTakeoverOf(record, seat));
  if (takenOver < 0) return [];
  return records
    .slice(takenOver + 1)
    .filter((record) => listInvolvedSeats(record).includes(seat))
    .toReversed()
    .map((record) => {
      const entry = projectLogEntry(record);
      return record.actor.kind === 'bot'
        ? {
            ...entry,
            parts: [{ kind: 'robot', seat: record.actor.seat } as const, ...entry.parts],
          }
        : entry;
    });
}

import type { ActionRecord } from '@domain/action.types';
import type { RollHarvest } from './game-cache.core';
import {
  type LogEntry,
  type RefusalNote,
  attachHarvest,
  projectLogEntry,
  projectRefusalEntry,
} from './log-entries.core';

export const REFUSAL_SHOWN_MILLISECONDS = 4_000;

// @FollowsBlueprint core-decision
const REFUSAL_AFTER_ITS_RECORD = 0.5;

interface PlacedEntry {
  readonly place: number;
  readonly entry: LogEntry;
}

export function projectLog(
  records: readonly ActionRecord[],
  refusals: readonly RefusalNote[],
  harvest: RollHarvest | null = null,
): LogEntry[] {
  const placed: PlacedEntry[] = [
    ...refusals.map((note) => ({
      place: note.revision + REFUSAL_AFTER_ITS_RECORD,
      entry: projectRefusalEntry(note),
    })),
    ...[...records].reverse().map((record) => ({
      place: record.revision,
      entry: attachHarvest(projectLogEntry(record, records), harvest),
    })),
  ];
  return [...placed].sort((left, right) => right.place - left.place).map(({ entry }) => entry);
}

export function selectLiveRefusal(
  refusals: readonly RefusalNote[],
  revision: number,
  expiredThroughId: number,
): RefusalNote | null {
  const newest = refusals[0];
  if (newest === undefined) return null;
  const isLive = newest.revision === revision && newest.id > expiredThroughId;
  return isLive ? newest : null;
}

export function selectLogBarEntry(
  entries: readonly LogEntry[],
  live: RefusalNote | null,
): LogEntry | null {
  if (live !== null) return projectRefusalEntry(live);
  return entries.find((entry) => entry.refusal === null) ?? null;
}

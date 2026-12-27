import { MAXIMUM_ORGANISERS, MAXIMUM_STATIONS } from './registration-limits.core';
import { orderStationsAlongTrack } from './station-passage.core';

const MILLISECONDS_PER_MINUTE = 60_000;

export const EDITION_PART_CHANGED_ERROR = 'edition-part-changed' as const;

export interface ThreeVersions<Version> {
  readonly seen: Version;
  readonly wanted: Version;
  readonly saved: Version;
}

export interface Merge<Version, Part> {
  readonly merged: Version;
  readonly conflicts: readonly Part[];
}

function isSameValue(left: unknown, right: unknown): boolean {
  if (left instanceof Date && right instanceof Date) return left.getTime() === right.getTime();
  return left === right;
}

function floorToMinute(instant: Date): number {
  return Math.floor(instant.getTime() / MILLISECONDS_PER_MINUTE);
}

function isSameToTheMinute(left: unknown, right: unknown): boolean {
  if (left instanceof Date && right instanceof Date) {
    return floorToMinute(left) === floorToMinute(right);
  }
  return left === right;
}

// @FollowsBlueprint domain-shared-selection
export function mergeFields<Fields extends object>({
  seen,
  wanted,
  saved,
}: ThreeVersions<Fields>): Merge<Fields, Extract<keyof Fields, string>> {
  const merged = { ...saved };
  const conflicts: Extract<keyof Fields, string>[] = [];
  for (const field in wanted) {
    if (isSameValue(wanted[field], seen[field])) continue;
    merged[field] = wanted[field];
    if (isSameToTheMinute(saved[field], seen[field])) continue;
    if (isSameToTheMinute(saved[field], wanted[field])) continue;
    conflicts.push(field);
  }
  return { merged, conflicts };
}

export interface MergedStation {
  readonly id: string;
  readonly name: string;
  readonly distanceMeters: number;
}

function isSameStation(left: MergedStation | undefined, right: MergedStation | undefined): boolean {
  return left?.name === right?.name && left?.distanceMeters === right?.distanceMeters;
}

function mergeStations({
  seen,
  wanted,
  saved,
}: ThreeVersions<readonly MergedStation[]>): Merge<readonly MergedStation[], string> {
  const seenById = new Map(seen.map((station) => [station.id, station]));
  const wantedById = new Map(wanted.map((station) => [station.id, station]));
  const savedById = new Map(saved.map((station) => [station.id, station]));
  const merged: MergedStation[] = [];
  const conflicts: string[] = [];
  for (const [id, known] of new Map([...savedById, ...wantedById])) {
    const isUntouched = isSameStation(wantedById.get(id), seenById.get(id));
    const kept = isUntouched ? savedById.get(id) : wantedById.get(id);
    if (kept !== undefined) merged.push(kept);
    if (isUntouched) continue;
    if (isSameStation(savedById.get(id), seenById.get(id))) continue;
    if (isSameStation(savedById.get(id), wantedById.get(id))) continue;
    conflicts.push(known.name);
  }
  return { merged: orderStationsAlongTrack(merged), conflicts };
}

function mergeOrganiserEmails({
  seen,
  wanted,
  saved,
}: ThreeVersions<readonly string[]>): readonly string[] {
  const kept = saved.filter((email) => wanted.includes(email) || !seen.includes(email));
  const added = wanted.filter((email) => !seen.includes(email) && !saved.includes(email));
  return [...kept, ...added];
}

export interface SettingsParts<Fields> {
  readonly fields: Fields;
  readonly stations: readonly MergedStation[];
  readonly organiserEmails: readonly string[];
}

export interface ChangedSettingsPart<Field> {
  readonly part: Field | 'stations' | 'organiserEmails';
  readonly stationName: string | null;
}

export function mergeSettings<Fields extends object>({
  seen,
  wanted,
  saved,
}: ThreeVersions<SettingsParts<Fields>>): Merge<
  SettingsParts<Fields>,
  ChangedSettingsPart<Extract<keyof Fields, string>>
> {
  const fields = mergeFields({ seen: seen.fields, wanted: wanted.fields, saved: saved.fields });
  const stations = mergeStations({
    seen: seen.stations,
    wanted: wanted.stations,
    saved: saved.stations,
  });
  const organiserEmails = mergeOrganiserEmails({
    seen: seen.organiserEmails,
    wanted: wanted.organiserEmails,
    saved: saved.organiserEmails,
  });
  const conflicts: ChangedSettingsPart<Extract<keyof Fields, string>>[] = [
    ...fields.conflicts.map((part) => ({ part, stationName: null })),
    ...stations.conflicts.map((stationName) => ({ part: 'stations' as const, stationName })),
  ];
  if (stations.merged.length > MAXIMUM_STATIONS) {
    conflicts.push({ part: 'stations', stationName: null });
  }
  if (organiserEmails.length > MAXIMUM_ORGANISERS) {
    conflicts.push({ part: 'organiserEmails', stationName: null });
  }
  return {
    merged: { fields: fields.merged, stations: stations.merged, organiserEmails },
    conflicts,
  };
}

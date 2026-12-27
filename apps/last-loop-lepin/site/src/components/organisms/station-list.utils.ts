import { MAXIMUM_STATIONS } from '@domain/registration-limits.core';
import type { StationDto } from '../../lib/race.types';

const METRES_PER_KILOMETRE = 1_000;
const KILOMETRES_PATTERN = /^\d{1,3}(?:[.,]\d{1,3})?$/;
const FALLBACK_STATION_ID = 'poste';
const FIRST_DUPLICATE_SUFFIX = 2;
const DIACRITICS_PATTERN = /[̀-ͯ]/gu;
const NON_SLUG_RUN_PATTERN = /[^a-z0-9]+/gu;
const EDGE_DASHES_PATTERN = /^-+|-+$/gu;
const KILOMETRE_FRACTION_DIGITS = 2;

// @FollowsBlueprint utils-pure-module
export function parseKilometres(text: string): number | null {
  const trimmed = text.trim();
  if (!KILOMETRES_PATTERN.test(trimmed)) return null;
  return Math.round(Number.parseFloat(trimmed.replace(',', '.')) * METRES_PER_KILOMETRE);
}

export function formatStationKilometres(distanceMeters: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: KILOMETRE_FRACTION_DIGITS,
  }).format(distanceMeters / METRES_PER_KILOMETRE);
}

function slugifyStationName(name: string): string {
  const slug = name
    .normalize('NFD')
    .replaceAll(DIACRITICS_PATTERN, '')
    .toLowerCase()
    .replaceAll(NON_SLUG_RUN_PATTERN, '-')
    .replaceAll(EDGE_DASHES_PATTERN, '');
  if (slug === '') return FALLBACK_STATION_ID;
  return slug;
}

export function buildStationId(name: string, takenIds: readonly string[]): string {
  const base = slugifyStationName(name);
  const taken = new Set(takenIds);
  let candidate = base;
  let suffix = FIRST_DUPLICATE_SUFFIX;
  while (taken.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

export function sortStationsByDistance(stations: readonly StationDto[]): readonly StationDto[] {
  return stations.toSorted((left, right) => left.distanceMeters - right.distanceMeters);
}

export interface StationDraft {
  readonly name: string;
  readonly kilometres: string;
}

export function addStation(
  stations: readonly StationDto[],
  draft: StationDraft,
): readonly StationDto[] | null {
  if (stations.length >= MAXIMUM_STATIONS) return null;
  const name = draft.name.trim();
  const distanceMeters = parseKilometres(draft.kilometres);
  if (name === '' || distanceMeters === null) return null;
  const id = buildStationId(
    name,
    stations.map((station) => station.id),
  );
  return sortStationsByDistance([...stations, { id, name, distanceMeters }]);
}

export type StationRefusalKey = 'admin.config.stations-full' | 'admin.config.station-invalid';

export function selectStationRefusalKey(stations: readonly StationDto[]): StationRefusalKey {
  if (stations.length >= MAXIMUM_STATIONS) return 'admin.config.stations-full';
  return 'admin.config.station-invalid';
}

export function removeStation(
  stations: readonly StationDto[],
  stationId: string,
): readonly StationDto[] {
  return stations.filter((station) => station.id !== stationId);
}

const STATION_CODE_PREFIX = 'P';
const FIRST_STATION_NUMBER = 1;

export function buildStationCode(index: number): string {
  return `${STATION_CODE_PREFIX}${index + FIRST_STATION_NUMBER}`;
}

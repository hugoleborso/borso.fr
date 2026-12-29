import {
  type ChangedSettingsPart,
  type Merge,
  mergeSettings,
  type SettingsParts,
} from '@domain/edition-merge.core';
import type { SeatCounts } from '@domain/seat-allocation.core';

export interface Station {
  readonly id: string;
  readonly name: string;
  readonly distanceMeters: number;
}

export interface EditionSettings {
  readonly editionSlug: string;
  readonly organiserEmails: readonly string[];
  readonly shotgunOpensAt: Date | null;
  readonly soloSeats: number;
  readonly relaySeats: number;
  readonly relayTeamSize: number;
  readonly priceCents: number | null;
  readonly relayPriceCents: number | null;
  readonly payeeIban: string | null;
  readonly weroHandle: string | null;
  readonly whatsappUrl: string | null;
  readonly requiresLicenceOrPps: boolean;
  readonly stations: readonly Station[];
  readonly updatedAt: Date | null;
  readonly updatedByAccountId: string | null;
}

export interface PublicRegistrationSettings {
  readonly editionSlug: string;
  readonly shotgunOpensAt: string | null;
  readonly soloSeats: number;
  readonly relaySeats: number;
  readonly soloSeatsLeft: number;
  readonly relaySeatsLeft: number;
  readonly relayTeamSize: number;
  readonly priceCents: number | null;
  readonly relayPriceCents: number | null;
  readonly requiresLicenceOrPps: boolean;
  readonly stations: readonly Station[];
}

export const DEFAULT_SOLO_SEATS = 50;
export const DEFAULT_RELAY_SEATS = 0;
export const DEFAULT_RELAY_TEAM_SIZE = 4;

// @FollowsBlueprint core-decision
export function buildDefaultEditionSettings(editionSlug: string): EditionSettings {
  return {
    editionSlug,
    organiserEmails: [],
    shotgunOpensAt: null,
    soloSeats: DEFAULT_SOLO_SEATS,
    relaySeats: DEFAULT_RELAY_SEATS,
    relayTeamSize: DEFAULT_RELAY_TEAM_SIZE,
    priceCents: null,
    relayPriceCents: null,
    payeeIban: null,
    weroHandle: null,
    whatsappUrl: null,
    requiresLicenceOrPps: false,
    stations: [],
    updatedAt: null,
    updatedByAccountId: null,
  };
}

export function hasDistinctStationIds(stations: readonly Pick<Station, 'id'>[]): boolean {
  return new Set(stations.map((station) => station.id)).size === stations.length;
}

export function projectPublicRegistrationSettings(
  settings: EditionSettings,
  seatsLeft: SeatCounts,
): PublicRegistrationSettings {
  return {
    editionSlug: settings.editionSlug,
    shotgunOpensAt: settings.shotgunOpensAt?.toISOString() ?? null,
    soloSeats: settings.soloSeats,
    relaySeats: settings.relaySeats,
    soloSeatsLeft: seatsLeft.solo,
    relaySeatsLeft: seatsLeft.relay,
    relayTeamSize: settings.relayTeamSize,
    priceCents: settings.priceCents,
    relayPriceCents: selectRelayPriceCents(settings),
    requiresLicenceOrPps: settings.requiresLicenceOrPps,
    stations: settings.stations,
  };
}

export function selectRelayPriceCents(
  settings: Pick<EditionSettings, 'priceCents' | 'relayPriceCents'>,
): number | null {
  return settings.relayPriceCents ?? settings.priceCents;
}

export function selectSeatCounts(settings: EditionSettings): SeatCounts {
  return { solo: settings.soloSeats, relay: settings.relaySeats };
}

const NO_SEATS: SeatCounts = { solo: 0, relay: 0 };

// @FollowsBlueprint core-decision
export function selectSeatsToGive(settings: EditionSettings, isEditionKept: boolean): SeatCounts {
  return isEditionKept ? selectSeatCounts(settings) : NO_SEATS;
}

export function isShotgunOpen(settings: EditionSettings, now: Date): boolean {
  return settings.shotgunOpensAt !== null && settings.shotgunOpensAt.getTime() <= now.getTime();
}

export type SettingsFields = Omit<
  EditionSettings,
  'editionSlug' | 'organiserEmails' | 'stations' | 'updatedAt' | 'updatedByAccountId'
>;

export type EditionSettingsParts = SettingsParts<SettingsFields>;
export type ChangedPart = ChangedSettingsPart<keyof SettingsFields>;

function readSavedParts(
  saved: EditionSettings,
  seen: EditionSettingsParts,
  wanted: EditionSettingsParts,
): EditionSettingsParts {
  const isEmptySeenOrWanted =
    seen.fields.relayPriceCents === null || wanted.fields.relayPriceCents === null;
  const relayPriceCents = isEmptySeenOrWanted
    ? saved.relayPriceCents
    : selectRelayPriceCents(saved);
  return {
    fields: { ...saved, relayPriceCents },
    stations: saved.stations,
    organiserEmails: saved.organiserEmails,
  };
}

export function mergeEditionSettings(
  seen: EditionSettingsParts,
  wanted: EditionSettingsParts,
  saved: EditionSettings,
): Merge<EditionSettings, ChangedPart> {
  const { merged, conflicts } = mergeSettings({
    seen,
    wanted,
    saved: readSavedParts(saved, seen, wanted),
  });
  return {
    merged: {
      ...saved,
      ...merged.fields,
      stations: merged.stations,
      organiserEmails: merged.organiserEmails,
    },
    conflicts,
  };
}

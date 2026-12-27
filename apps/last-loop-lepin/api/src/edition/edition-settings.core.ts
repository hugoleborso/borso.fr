import {
  listConflictingFields,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import type { SeatCounts } from '@domain/seat-allocation.core';
import { normaliseEmail } from '../auth/auth.core';
import type { EditionSettingsInput } from './edition-settings.schema';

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

const DEFAULT_SOLO_SEATS = 50;
const DEFAULT_RELAY_SEATS = 0;
const DEFAULT_RELAY_TEAM_SIZE = 4;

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

function readShotgunOpening(opensAt: string | null): Date | null {
  return opensAt === null ? null : new Date(opensAt);
}

// @FollowsBlueprint core-decision
export function applySettingsChange(
  existing: EditionSettings,
  { shotgunOpensAt, organiserEmails, ...sameShape }: Omit<EditionSettingsInput, 'seen'>,
): EditionSettings {
  return {
    ...existing,
    relayPriceCents:
      sameShape.priceCents === undefined
        ? existing.relayPriceCents
        : selectRelayPriceCents(existing),
    ...sameShape,
    shotgunOpensAt:
      shotgunOpensAt === undefined ? existing.shotgunOpensAt : readShotgunOpening(shotgunOpensAt),
    organiserEmails:
      organiserEmails === undefined
        ? existing.organiserEmails
        : [...new Set(organiserEmails.map(normaliseEmail))],
  };
}

function readRelayPriceAsPaid(settings: EditionSettings): EditionSettings {
  return { ...settings, relayPriceCents: selectRelayPriceCents(settings) };
}

// @FollowsBlueprint core-decision
export function listUnseenSettings(
  seen: SeenValues | undefined,
  changed: EditionSettings,
  existing: EditionSettings,
): readonly string[] {
  const conflictingAsPaid = listConflictingFields(
    seen,
    readRelayPriceAsPaid(changed),
    readRelayPriceAsPaid(existing),
  );
  return listConflictingFields(seen, changed, existing).filter((field) =>
    conflictingAsPaid.includes(field),
  );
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

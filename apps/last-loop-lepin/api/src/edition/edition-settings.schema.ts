import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { storedInstantSchema } from '../helpers/validation/stored-value.schema';
import { SLUG_CHARACTERS_PATTERN } from '@domain/edition-limits.core';
import {
  IBAN_PATTERN,
  MAXIMUM_ORGANISERS,
  MAXIMUM_PRICE_CENTS,
  MAXIMUM_RELAY_TEAM_SIZE,
  MAXIMUM_SEATS_PER_KIND,
  MAXIMUM_STATIONS,
  MAXIMUM_STATION_DISTANCE_METERS,
  MAXIMUM_STATION_ID_LENGTH,
  MAXIMUM_STATION_NAME_LENGTH,
  MAXIMUM_URL_LENGTH,
  MAXIMUM_WERO_HANDLE_LENGTH,
  MINIMUM_RELAY_TEAM_SIZE,
} from '@domain/registration-limits.core';
import {
  DEFAULT_RELAY_SEATS,
  DEFAULT_RELAY_TEAM_SIZE,
  DEFAULT_SOLO_SEATS,
  hasDistinctStationIds,
} from './edition-settings.core';

const NO_STATIONS = '[]';

// @FollowsBlueprint schema-dsql-constraints
export const editionSettingsTable = pgTable('edition_settings', {
  editionSlug: text('edition_slug').primaryKey(),
  organiserEmails: text('organiser_emails').notNull(),
  shotgunOpensAt: timestamp('shotgun_opens_at', { withTimezone: true, mode: 'date' }),
  soloSeats: integer('solo_seats').notNull().default(DEFAULT_SOLO_SEATS),
  relaySeats: integer('relay_seats').notNull().default(DEFAULT_RELAY_SEATS),
  relayTeamSize: integer('relay_team_size').notNull().default(DEFAULT_RELAY_TEAM_SIZE),
  priceCents: integer('price_cents'),
  relayPriceCents: integer('relay_price_cents'),
  payeeIban: text('payee_iban'),
  weroHandle: text('wero_handle'),
  whatsappUrl: text('whatsapp_url'),
  requiresLicenceOrPps: boolean('requires_licence_or_pps').notNull().default(false),
  stations: text('stations').notNull().default(NO_STATIONS),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedByAccountId: text('updated_by_account_id'),
});

export const organiserEmailsColumnSchema = z.array(z.string());

const stationSchema = z.object({
  id: z.string().min(1).max(MAXIMUM_STATION_ID_LENGTH).regex(SLUG_CHARACTERS_PATTERN),
  name: z.string().trim().min(1).max(MAXIMUM_STATION_NAME_LENGTH),
  distanceMeters: z.number().int().min(0).max(MAXIMUM_STATION_DISTANCE_METERS),
});

export const stationsColumnSchema = z.array(stationSchema);

const priceCentsSchema = z.number().int().min(0).max(MAXIMUM_PRICE_CENTS).nullable();

const seatCountSchema = z.number().int().min(0).max(MAXIMUM_SEATS_PER_KIND);

const SEATS_IN_ANY_ORDER = {
  inAnyOrder: { 'an edition can hold more relays than solo runners': ['soloSeats', 'relaySeats'] },
};

export const editionSettingsInputSchema = z
  .object({
    organiserEmails: z.array(z.email()).max(MAXIMUM_ORGANISERS),
    shotgunOpensAt: storedInstantSchema.nullable(),
    soloSeats: seatCountSchema,
    relaySeats: seatCountSchema,
    relayTeamSize: z.number().int().min(MINIMUM_RELAY_TEAM_SIZE).max(MAXIMUM_RELAY_TEAM_SIZE),
    priceCents: priceCentsSchema,
    relayPriceCents: priceCentsSchema,
    payeeIban: z.string().trim().toUpperCase().regex(IBAN_PATTERN).nullable(),
    weroHandle: z.string().trim().min(1).max(MAXIMUM_WERO_HANDLE_LENGTH).nullable(),
    whatsappUrl: z
      .url({ protocol: /^https$/ })
      .max(MAXIMUM_URL_LENGTH)
      .nullable(),
    requiresLicenceOrPps: z.boolean(),
    stations: stationsColumnSchema
      .max(MAXIMUM_STATIONS)
      .refine(hasDistinctStationIds, { message: 'station ids must be distinct' }),
  })
  .meta(SEATS_IN_ANY_ORDER);

export type EditionSettingsInput = z.infer<typeof editionSettingsInputSchema>;

export const updateEditionSettingsInputSchema = editionSettingsInputSchema
  .extend({ seen: editionSettingsInputSchema })
  .meta(SEATS_IN_ANY_ORDER);

export type UpdateEditionSettingsInput = z.infer<typeof updateEditionSettingsInputSchema>;

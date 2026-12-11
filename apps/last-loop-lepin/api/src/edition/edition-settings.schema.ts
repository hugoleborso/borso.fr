import { boolean, integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';

const DEFAULT_SOLO_SEATS = 50;
const DEFAULT_RELAY_SEATS = 0;
const DEFAULT_RELAY_TEAM_SIZE = 4;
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
  payeeIban: text('payee_iban'),
  weroHandle: text('wero_handle'),
  whatsappUrl: text('whatsapp_url'),
  requiresLicenceOrPps: boolean('requires_licence_or_pps').notNull().default(false),
  stations: text('stations').notNull().default(NO_STATIONS),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' }).notNull(),
  updatedByAccountId: text('updated_by_account_id'),
});

export const organiserEmailsColumnSchema = z.array(z.string());

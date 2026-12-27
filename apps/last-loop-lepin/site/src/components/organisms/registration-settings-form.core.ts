import {
  IBAN_PATTERN,
  MAXIMUM_ORGANISERS,
  MAXIMUM_PRICE_CENTS,
  MAXIMUM_RELAY_TEAM_SIZE,
  MAXIMUM_SEATS_PER_KIND,
  MINIMUM_RELAY_TEAM_SIZE,
} from '@domain/registration-limits.core';
import { z } from 'zod';
import {
  type EditedRecord,
  nameWhatWasSeen,
  pickChangedFields,
} from '../../lib/changed-fields.utils';
import type { EditionSettingsVariables } from '../../lib/queries/edition-settings.queries';
import { formatShortMoment } from '../../lib/formatters.utils';
import type { EditionSettingsDto, StationDto } from '../../lib/race.types';
import { selectPickerLocale } from '../molecules/date-picker-value.utils';
import { isoLocal } from './setup-form.utils';

export interface RegistrationSettingsFormValues {
  readonly shotgunOpensAt: string;
  readonly soloSeats: number;
  readonly relaySeats: number;
  readonly relayTeamSize: number;
  readonly price: string;
  readonly relayPrice: string;
  readonly payeeIban: string;
  readonly weroHandle: string;
  readonly whatsappUrl: string;
  readonly requiresLicenceOrPps: boolean;
  readonly organiserEmails: readonly string[];
  readonly stations: readonly StationDto[];
}

export type SeatCounterName = 'soloSeats' | 'relaySeats' | 'relayTeamSize';

export interface SeatCounterBounds {
  readonly minimum: number;
  readonly maximum: number;
}

export const SEAT_COUNTER_BOUNDS: Readonly<Record<SeatCounterName, SeatCounterBounds>> = {
  soloSeats: { minimum: 0, maximum: MAXIMUM_SEATS_PER_KIND },
  relaySeats: { minimum: 0, maximum: MAXIMUM_SEATS_PER_KIND },
  relayTeamSize: { minimum: MINIMUM_RELAY_TEAM_SIZE, maximum: MAXIMUM_RELAY_TEAM_SIZE },
};

const CENTS_PER_EURO = 100;
const EURO_AMOUNT_PATTERN = /^\d{1,4}(?:[.,]\d{1,2})?$/;
const WHATSAPP_URL_PATTERN = /^https:\/\/\S+$/;
const CENTS_FRACTION_DIGITS = 2;
const SPACES_PATTERN = /\s+/gu;

// @FollowsBlueprint core-form-schema
export function buildSettingsFormDefaults(
  settings: EditionSettingsDto,
): RegistrationSettingsFormValues {
  return {
    shotgunOpensAt:
      settings.shotgunOpensAt === null ? '' : isoLocal(new Date(settings.shotgunOpensAt)),
    soloSeats: settings.soloSeats,
    relaySeats: settings.relaySeats,
    relayTeamSize: settings.relayTeamSize,
    price: formatOptionalEuroInput(settings.priceCents),
    relayPrice: formatOptionalEuroInput(settings.relayPriceCents ?? settings.priceCents),
    payeeIban: settings.payeeIban ?? '',
    weroHandle: settings.weroHandle ?? '',
    whatsappUrl: settings.whatsappUrl ?? '',
    requiresLicenceOrPps: settings.requiresLicenceOrPps,
    organiserEmails: settings.organiserEmails,
    stations: settings.stations,
  };
}

export function formatEuroInput(cents: number): string {
  if (cents % CENTS_PER_EURO === 0) return `${cents / CENTS_PER_EURO}`;
  return (cents / CENTS_PER_EURO).toFixed(CENTS_FRACTION_DIGITS).replace('.', ',');
}

function formatOptionalEuroInput(cents: number | null): string {
  if (cents === null) return '';
  return formatEuroInput(cents);
}

export function parseEuroAmount(text: string): number | null {
  const trimmed = text.trim();
  if (!EURO_AMOUNT_PATTERN.test(trimmed)) return null;
  return Math.round(Number.parseFloat(trimmed.replace(',', '.')) * CENTS_PER_EURO);
}

function readOptionalText(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  return trimmed;
}

export function normaliseIban(text: string): string {
  return text.trim().toUpperCase().replaceAll(SPACES_PATTERN, ' ');
}

export type SettingsFieldName =
  | 'shotgunOpensAt'
  | 'price'
  | 'relayPrice'
  | 'payeeIban'
  | 'whatsappUrl';

function isEmptyOrEuroAmount(text: string): boolean {
  if (text.trim() === '') return true;
  const cents = parseEuroAmount(text);
  return cents !== null && cents <= MAXIMUM_PRICE_CENTS;
}

const FIELD_CHECKS: Readonly<
  Record<SettingsFieldName, (values: RegistrationSettingsFormValues) => boolean>
> = {
  shotgunOpensAt: (values) =>
    values.shotgunOpensAt === '' || !Number.isNaN(new Date(values.shotgunOpensAt).getTime()),
  price: (values) => isEmptyOrEuroAmount(values.price),
  relayPrice: (values) => isEmptyOrEuroAmount(values.relayPrice),
  payeeIban: (values) =>
    values.payeeIban.trim() === '' || IBAN_PATTERN.test(normaliseIban(values.payeeIban)),
  whatsappUrl: (values) =>
    values.whatsappUrl.trim() === '' || WHATSAPP_URL_PATTERN.test(values.whatsappUrl.trim()),
};

const FIELD_NAMES: readonly SettingsFieldName[] = [
  'shotgunOpensAt',
  'price',
  'relayPrice',
  'payeeIban',
  'whatsappUrl',
];

export function listInvalidSettingsFields(
  values: RegistrationSettingsFormValues,
): readonly SettingsFieldName[] {
  return FIELD_NAMES.filter((name) => !FIELD_CHECKS[name](values));
}

function buildFullPayload(values: RegistrationSettingsFormValues) {
  return {
    shotgunOpensAt:
      values.shotgunOpensAt === '' ? null : new Date(values.shotgunOpensAt).toISOString(),
    soloSeats: values.soloSeats,
    relaySeats: values.relaySeats,
    relayTeamSize: values.relayTeamSize,
    priceCents: parseEuroAmount(values.price),
    relayPriceCents: parseEuroAmount(values.relayPrice),
    payeeIban: readOptionalText(normaliseIban(values.payeeIban)),
    weroHandle: readOptionalText(values.weroHandle),
    whatsappUrl: readOptionalText(values.whatsappUrl),
    requiresLicenceOrPps: values.requiresLicenceOrPps,
    organiserEmails: [...values.organiserEmails],
    stations: [...values.stations],
  };
}

export function buildSettingsPayload({
  seen,
  edited,
}: EditedRecord<EditionSettingsDto, RegistrationSettingsFormValues>): EditionSettingsVariables {
  const opened = buildSettingsFormDefaults(seen);
  return nameWhatWasSeen(
    { ...seen, relayPriceCents: seen.relayPriceCents ?? seen.priceCents },
    pickChangedFields(buildFullPayload(opened), buildFullPayload(edited)),
  );
}

export const STORED_SETTINGS_FIELDS = [
  {
    field: 'shotgunOpensAt',
    labelKey: 'admin.config.shotgun-opens-at',
    read: ({ shotgunOpensAt }: EditionSettingsDto, locale: string) =>
      shotgunOpensAt === null
        ? null
        : formatShortMoment(new Date(shotgunOpensAt), selectPickerLocale(locale)),
  },
  {
    field: 'soloSeats',
    labelKey: 'admin.config.solo-seats',
    read: (settings: EditionSettingsDto) => `${settings.soloSeats}`,
  },
  {
    field: 'relaySeats',
    labelKey: 'admin.config.relay-seats',
    read: (settings: EditionSettingsDto) => `${settings.relaySeats}`,
  },
  {
    field: 'relayTeamSize',
    labelKey: 'admin.config.relay-team-size',
    read: (settings: EditionSettingsDto) => `${settings.relayTeamSize}`,
  },
  {
    field: 'priceCents',
    labelKey: 'admin.config.price',
    read: (settings: EditionSettingsDto) => buildSettingsFormDefaults(settings).price,
  },
  {
    field: 'relayPriceCents',
    labelKey: 'admin.config.relay-price',
    read: (settings: EditionSettingsDto) => buildSettingsFormDefaults(settings).relayPrice,
  },
  {
    field: 'payeeIban',
    labelKey: 'admin.config.iban',
    read: (settings: EditionSettingsDto) => settings.payeeIban,
  },
  {
    field: 'weroHandle',
    labelKey: 'admin.config.wero',
    read: (settings: EditionSettingsDto) => settings.weroHandle,
  },
  {
    field: 'whatsappUrl',
    labelKey: 'admin.config.whatsapp',
    read: (settings: EditionSettingsDto) => settings.whatsappUrl,
  },
  {
    field: 'stations',
    labelKey: 'admin.config.stations',
    read: (settings: EditionSettingsDto) => settings.stations.map(({ name }) => name).join(', '),
  },
  {
    field: 'organiserEmails',
    labelKey: 'admin.config.organisers',
    read: (settings: EditionSettingsDto) => settings.organiserEmails.join(', '),
  },
] as const;

export function stepCounter(value: number, step: number, bounds: SeatCounterBounds): number {
  return Math.min(bounds.maximum, Math.max(bounds.minimum, value + step));
}

const organiserEmailSchema = z.email();

export function addOrganiserEmail(
  emails: readonly string[],
  candidate: string,
): readonly string[] | null {
  if (emails.length >= MAXIMUM_ORGANISERS) return null;
  const email = candidate.trim().toLowerCase();
  if (!organiserEmailSchema.safeParse(email).success) return null;
  if (emails.includes(email)) return null;
  return [...emails, email];
}

export type OrganiserRefusalKey = 'admin.config.organisers-full' | 'admin.config.organiser-invalid';

export function selectOrganiserRefusalKey(emails: readonly string[]): OrganiserRefusalKey {
  if (emails.length >= MAXIMUM_ORGANISERS) return 'admin.config.organisers-full';
  return 'admin.config.organiser-invalid';
}

export function removeOrganiserEmail(emails: readonly string[], email: string): readonly string[] {
  return emails.filter((entry) => entry !== email);
}

export type SettingsTab = 'shotgun' | 'payment' | 'stations' | 'organisers';

export const SETTINGS_TABS: readonly SettingsTab[] = [
  'shotgun',
  'payment',
  'stations',
  'organisers',
];

const INVALIDATABLE_FIELDS_BY_TAB: Readonly<Record<SettingsTab, readonly SettingsFieldName[]>> = {
  shotgun: ['shotgunOpensAt'],
  payment: ['price', 'relayPrice', 'payeeIban', 'whatsappUrl'],
  stations: [],
  organisers: [],
};

export function hasInvalidField(
  tab: SettingsTab,
  invalidFields: ReadonlySet<SettingsFieldName>,
): boolean {
  return INVALIDATABLE_FIELDS_BY_TAB[tab].some((field) => invalidFields.has(field));
}

export function hasInvalidPrice(invalidFields: ReadonlySet<SettingsFieldName>): boolean {
  return invalidFields.has('price') || invalidFields.has('relayPrice');
}

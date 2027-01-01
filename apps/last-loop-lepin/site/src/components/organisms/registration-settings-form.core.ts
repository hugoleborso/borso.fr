import { mergeSettings, type SettingsParts } from '@domain/edition-merge.core';
import {
  IBAN_PATTERN,
  MAXIMUM_PRICE_CENTS,
  MAXIMUM_RELAY_TEAM_SIZE,
  MAXIMUM_SEATS_PER_KIND,
  MINIMUM_RELAY_TEAM_SIZE,
  MAXIMUM_ORGANISERS,
  MAXIMUM_STATIONS,
} from '@domain/registration-limits.core';
import { z } from 'zod';
import { ApiError } from '../../lib/api-error';
import type { EditionSettingsVariables } from '../../lib/queries/edition-settings.queries';
import type { EditionSettingsDto, StationDto } from '../../lib/race.types';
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

export interface SettingsEditValues extends RegistrationSettingsFormValues {
  readonly seen: RegistrationSettingsFormValues;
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

const savedSettingsSchema = z.object({
  shotgunOpensAt: z.string().nullable(),
  soloSeats: z.number(),
  relaySeats: z.number(),
  relayTeamSize: z.number(),
  priceCents: z.number().nullable(),
  relayPriceCents: z.number().nullable(),
  payeeIban: z.string().nullable(),
  weroHandle: z.string().nullable(),
  whatsappUrl: z.string().nullable(),
  requiresLicenceOrPps: z.boolean(),
  organiserEmails: z.array(z.string()),
  stations: z.array(z.object({ id: z.string(), name: z.string(), distanceMeters: z.number() })),
});

export type SavedSettings = Pick<EditionSettingsDto, keyof z.infer<typeof savedSettingsSchema>>;

const settingsRefusalSchema = z.object({ current: savedSettingsSchema });

export function readRefusedSettings(error: unknown): SavedSettings | null {
  if (!(error instanceof ApiError)) return null;
  return settingsRefusalSchema.safeParse(error.body).data?.current ?? null;
}

const CENTS_PER_EURO = 100;
const EURO_AMOUNT_PATTERN = /^\d{1,4}(?:[.,]\d{1,2})?$/;
const WHATSAPP_URL_PATTERN = /^https:\/\/\S+$/;
const CENTS_FRACTION_DIGITS = 2;
const SPACES_PATTERN = /\s+/gu;

// @FollowsBlueprint core-form-schema
export function buildSettingsFormDefaults(settings: SavedSettings): SettingsEditValues {
  const edited = readEditedSettings(settings);
  return { ...edited, seen: edited };
}

function readEditedSettings(settings: SavedSettings): RegistrationSettingsFormValues {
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
  | 'whatsappUrl'
  | 'stations'
  | 'organiserEmails';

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
  stations: (values) => values.stations.length <= MAXIMUM_STATIONS,
  organiserEmails: (values) => values.organiserEmails.length <= MAXIMUM_ORGANISERS,
};

const FIELD_NAMES: readonly SettingsFieldName[] = [
  'shotgunOpensAt',
  'price',
  'relayPrice',
  'payeeIban',
  'whatsappUrl',
  'stations',
  'organiserEmails',
];

export function listInvalidSettingsFields(
  values: RegistrationSettingsFormValues,
): readonly SettingsFieldName[] {
  return FIELD_NAMES.filter((name) => !FIELD_CHECKS[name](values));
}

type SettingsPayload = Omit<EditionSettingsVariables, 'seen'>;

export function buildSettingsPayload(values: SettingsEditValues): EditionSettingsVariables {
  return { ...buildBasePayload(values), seen: buildBasePayload(values.seen) };
}

function buildBasePayload(values: RegistrationSettingsFormValues): SettingsPayload {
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

type SettingsFieldValues = Omit<RegistrationSettingsFormValues, 'stations' | 'organiserEmails'>;

function splitSettings({
  stations,
  organiserEmails,
  ...fields
}: RegistrationSettingsFormValues): SettingsParts<SettingsFieldValues> {
  return { fields, stations, organiserEmails };
}

export function takeSavedSettings(
  { seen: _seen, ...typed }: SettingsEditValues,
  base: RegistrationSettingsFormValues,
  settings: SavedSettings,
): SettingsEditValues {
  const saved = readEditedSettings(settings);
  const { merged } = mergeSettings({
    seen: splitSettings(base),
    wanted: splitSettings(typed),
    saved: splitSettings(saved),
  });
  return {
    ...merged.fields,
    stations: merged.stations,
    organiserEmails: merged.organiserEmails,
    seen: saved,
  };
}

export function stepCounter(value: number, step: number, bounds: SeatCounterBounds): number {
  return Math.min(bounds.maximum, Math.max(bounds.minimum, value + step));
}

const organiserEmailSchema = z.email();

export function addOrganiserEmail(
  emails: readonly string[],
  candidate: string,
): readonly string[] | null {
  const email = candidate.trim().toLowerCase();
  if (!organiserEmailSchema.safeParse(email).success) return null;
  if (emails.includes(email)) return null;
  return [...emails, email];
}

export function isOrganiserListFull(emails: readonly string[]): boolean {
  return emails.length >= MAXIMUM_ORGANISERS;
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

export const INVALID_FIELD_NOTE_IDS =
  'config-invalid-date config-invalid-price config-invalid-iban config-invalid-whatsapp';

const INVALIDATABLE_FIELDS_BY_TAB: Readonly<Record<SettingsTab, readonly SettingsFieldName[]>> = {
  shotgun: ['shotgunOpensAt'],
  payment: ['price', 'relayPrice', 'payeeIban', 'whatsappUrl'],
  stations: ['stations'],
  organisers: ['organiserEmails'],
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

function hasInvalidPaymentRow(invalidFields: ReadonlySet<SettingsFieldName>): boolean {
  return hasInvalidPrice(invalidFields) || invalidFields.has('payeeIban');
}

export type PaymentLabelRoom = 'clear' | 'none';

export function selectPaymentLabelRoom(
  invalidFields: ReadonlySet<SettingsFieldName>,
): PaymentLabelRoom {
  return hasInvalidPaymentRow(invalidFields) && invalidFields.has('whatsappUrl') ? 'none' : 'clear';
}

export interface SettingsFormView {
  readonly invalidFields: ReadonlySet<SettingsFieldName>;
  readonly isTight: boolean;
  readonly paymentLabelRoom: PaymentLabelRoom;
  readonly isPriceInvalid: boolean;
  readonly isIbanInvalid: boolean;
  readonly isPaymentRowInvalid: boolean;
  readonly canSave: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeSettingsForm(
  values: RegistrationSettingsFormValues,
  save: { readonly isSaving: boolean; readonly isRefused: boolean },
): SettingsFormView {
  const invalidFields = new Set(listInvalidSettingsFields(values));
  const isValid = invalidFields.size === 0;
  return {
    invalidFields,
    isTight: save.isRefused || !isValid,
    paymentLabelRoom: selectPaymentLabelRoom(invalidFields),
    isPriceInvalid: hasInvalidPrice(invalidFields),
    isIbanInvalid: invalidFields.has('payeeIban'),
    isPaymentRowInvalid: hasInvalidPaymentRow(invalidFields),
    canSave: isValid && !save.isSaving,
  };
}

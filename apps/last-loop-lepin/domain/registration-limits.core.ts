export type RegistrationKind = 'solo' | 'relay';

export const REGISTRATION_KINDS = ['solo', 'relay'] as const satisfies readonly RegistrationKind[];

export const PAYMENT_DEADLINE_HOURS = 72;
export const PAYMENT_REMINDER_HOURS_BEFORE_DEADLINE = 24;
export const CLAIM_WINDOW_MINUTES = 10;
export const MAXIMUM_CLICKS_PER_LOOKUP = 10;

export const RELAY_BIB_OFFSET = 1_000;

export const MINIMUM_RELAY_TEAM_SIZE = 2;
export const MAXIMUM_RELAY_TEAM_SIZE = 8;
export const MAXIMUM_SEATS_PER_KIND = 500;
export const MAXIMUM_STATIONS = 30;
export const MAXIMUM_ORGANISERS = 30;
export const MAXIMUM_STATION_ID_LENGTH = 40;
export const MAXIMUM_STATION_NAME_LENGTH = 80;
export const MAXIMUM_STATION_DISTANCE_METERS = 100_000;
export const MAXIMUM_WERO_HANDLE_LENGTH = 80;
export const MAXIMUM_URL_LENGTH = 500;
export const MAXIMUM_TEAM_NAME_LENGTH = 80;
export const CAPTAIN_SLOT_INDEX = 1;

export const MAXIMUM_CONTACT_NAME_LENGTH = 120;
export const MAXIMUM_LICENCE_LENGTH = 40;
export const MAXIMUM_PHONE_LENGTH = 25;
export const MAXIMUM_IBAN_LENGTH = 44;
export const MAXIMUM_TYPED_NUMBER_LENGTH = 10;
export const MAXIMUM_PRICE_CENTS = 100_000;
export const IBAN_PATTERN = /^[A-Z]{2}[0-9]{2}[A-Z0-9 ]{11,40}$/;
export const PHONE_PATTERN = /^\+?[0-9 .()-]{6,24}$/;

const MILLISECONDS_PER_MINUTE = 60_000;
const MILLISECONDS_PER_HOUR = 3_600_000;

const FIRST_BIB_BY_KIND = {
  solo: 1,
  relay: RELAY_BIB_OFFSET + 1,
} as const satisfies Readonly<Record<RegistrationKind, number>>;

const BIB_RANGE_SIZE = RELAY_BIB_OFFSET;

const LAST_BIB_BY_KIND = {
  solo: RELAY_BIB_OFFSET,
  relay: RELAY_BIB_OFFSET + BIB_RANGE_SIZE,
} as const satisfies Readonly<Record<RegistrationKind, number>>;

function addHours(moment: Date, hours: number): Date {
  return new Date(moment.getTime() + hours * MILLISECONDS_PER_HOUR);
}

// @FollowsBlueprint domain-shared-selection
export function buildPaymentDeadline(holdingSince: Date): Date {
  return addHours(holdingSince, PAYMENT_DEADLINE_HOURS);
}

export function buildClaimDeadline(requestedAt: Date): Date {
  return new Date(requestedAt.getTime() + CLAIM_WINDOW_MINUTES * MILLISECONDS_PER_MINUTE);
}

export function buildPaymentReminderMoment(deadline: Date): Date {
  return addHours(deadline, -PAYMENT_REMINDER_HOURS_BEFORE_DEADLINE);
}

export function selectFirstBib(kind: RegistrationKind): number {
  return FIRST_BIB_BY_KIND[kind];
}

export function selectLastBib(kind: RegistrationKind): number {
  return LAST_BIB_BY_KIND[kind] - 1;
}

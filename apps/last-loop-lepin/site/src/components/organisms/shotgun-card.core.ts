import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_LICENCE_LENGTH,
  PHONE_PATTERN,
} from '@domain/registration-limits.core';
import { z } from 'zod';
import type {
  PublicRegistrationSettingsDto,
  RegistrationKindDto,
  RunnerProfileDto,
  SeatStatusDto,
} from '../../lib/race.types';
import {
  type EditedRecord,
  nameWhatWasSeen,
  pickChangedFields,
} from '../../lib/changed-fields.utils';
import { formatShortDay } from '../../lib/formatters.utils';
import type { NavigationItemState } from '../../routes/route.core';
import { selectPickerLocale } from '../molecules/date-picker-value.utils';
import { isPlaceLive } from './registration-status.core';

export type ShotgunPhase = 'unscheduled' | 'before-opening' | 'open';

// @FollowsBlueprint core-view-intent
export function selectShotgunPhase(opensAt: string | null, nowMs: number): ShotgunPhase {
  if (opensAt === null) return 'unscheduled';
  if (new Date(opensAt).getTime() > nowMs) return 'before-opening';
  return 'open';
}

export const SHOTGUN_SCHEDULE_POLL_INTERVAL_MS = 5_000;

export function selectScheduleRefetchIntervalMs(
  settings: PublicRegistrationSettingsDto | undefined,
  nowMs: number,
): number | false {
  if (settings === undefined) return false;
  if (selectShotgunPhase(settings.shotgunOpensAt, nowMs) === 'open') return false;
  return SHOTGUN_SCHEDULE_POLL_INTERVAL_MS;
}

export function listOfferedKinds(
  settings: PublicRegistrationSettingsDto,
): readonly RegistrationKindDto[] {
  if (settings.relaySeats === 0) return ['solo'];
  return ['solo', 'relay'];
}

export type ShotgunCardPlace = 'home' | 'shotgun';

export function listKindsPricedOnCard(
  place: ShotgunCardPlace,
  settings: PublicRegistrationSettingsDto,
): readonly RegistrationKindDto[] {
  const kinds = listOfferedKinds(settings);
  const isPricedOnKindChoice = place === 'shotgun' && kinds.length > 1;
  return isPricedOnKindChoice ? [] : kinds;
}

export interface SeatTally {
  readonly left: number;
  readonly count: number;
}

const SEAT_TALLY_BY_KIND: Readonly<
  Record<RegistrationKindDto, (settings: PublicRegistrationSettingsDto) => SeatTally>
> = {
  solo: (settings) => ({ left: settings.soloSeatsLeft, count: settings.soloSeats }),
  relay: (settings) => ({ left: settings.relaySeatsLeft, count: settings.relaySeats }),
};

export function selectSeatTally(
  settings: PublicRegistrationSettingsDto,
  kind: RegistrationKindDto,
): SeatTally {
  return SEAT_TALLY_BY_KIND[kind](settings);
}

export function isKindFull(
  settings: PublicRegistrationSettingsDto,
  kind: RegistrationKindDto,
): boolean {
  return selectSeatTally(settings, kind).left === 0;
}

export function areOfferedKindsFull(settings: PublicRegistrationSettingsDto): boolean {
  return listOfferedKinds(settings).every((kind) => isKindFull(settings, kind));
}

export function countOfferedSeats(settings: PublicRegistrationSettingsDto): number {
  return listOfferedKinds(settings).reduce(
    (total, kind) => total + selectSeatTally(settings, kind).count,
    0,
  );
}

const PRICE_CENTS_BY_KIND: Readonly<
  Record<RegistrationKindDto, (settings: PublicRegistrationSettingsDto) => number | null>
> = {
  solo: (settings) => settings.priceCents,
  relay: (settings) => settings.relayPriceCents,
};

export function selectPriceCents(
  settings: PublicRegistrationSettingsDto,
  kind: RegistrationKindDto,
): number | null {
  return PRICE_CENTS_BY_KIND[kind](settings);
}

export interface RunnerProfileFormValues {
  readonly birthDate: string;
  readonly emergencyContactName: string;
  readonly emergencyContactPhone: string;
  readonly phone: string;
  readonly licenceOrPpsNumber: string;
}

export interface ShotgunChoice {
  readonly kind: RegistrationKindDto;
  readonly teamName: string;
}

export const OPENING_SHOTGUN_CHOICE: ShotgunChoice = { kind: 'solo', teamName: '' };

export type ShotgunFormValues = RunnerProfileFormValues & ShotgunChoice;

const phoneSchema = z.string().trim().regex(PHONE_PATTERN);

const optionalPhoneSchema = z.union([z.literal(''), phoneSchema]);

// @FollowsBlueprint core-form-schema
export const runnerProfileFormSchema = z.object({
  birthDate: z.iso.date(),
  emergencyContactName: z.string().trim().min(1).max(MAXIMUM_CONTACT_NAME_LENGTH),
  emergencyContactPhone: phoneSchema,
  phone: optionalPhoneSchema,
  licenceOrPpsNumber: z.string().trim().max(MAXIMUM_LICENCE_LENGTH),
});

export function buildProfileFormDefaults(
  profile: RunnerProfileDto | null,
): RunnerProfileFormValues {
  return {
    birthDate: profile?.birthDate ?? '',
    emergencyContactName: profile?.emergencyContactName ?? '',
    emergencyContactPhone: profile?.emergencyContactPhone ?? '',
    phone: profile?.phone ?? '',
    licenceOrPpsNumber: profile?.licenceOrPpsNumber ?? '',
  };
}

function readOptionalText(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return trimmed;
}

function buildFullProfilePayload(values: RunnerProfileFormValues) {
  return {
    birthDate: values.birthDate,
    emergencyContactName: values.emergencyContactName.trim(),
    emergencyContactPhone: values.emergencyContactPhone.trim(),
    phone: readOptionalText(values.phone),
    licenceOrPpsNumber: readOptionalText(values.licenceOrPpsNumber),
  };
}

export type ProfilePayload = Partial<ReturnType<typeof buildFullProfilePayload>> & {
  readonly seen: Record<string, unknown>;
};

export function buildProfilePayload({
  seen,
  edited,
}: EditedRecord<RunnerProfileDto | null, RunnerProfileFormValues>): ProfilePayload {
  const opened = buildProfileFormDefaults(seen);
  return nameWhatWasSeen(
    seen ?? {},
    pickChangedFields(buildFullProfilePayload(opened), buildFullProfilePayload(edited)),
  );
}

export const STORED_PROFILE_FIELDS = [
  {
    field: 'birthDate',
    labelKey: 'profile.birth-date',
    read: ({ birthDate }: RunnerProfileDto, locale: string) =>
      birthDate === null ? null : formatShortDay(birthDate, selectPickerLocale(locale)),
  },
  {
    field: 'emergencyContactName',
    labelKey: 'profile.emergency-name',
    read: (profile: RunnerProfileDto) => profile.emergencyContactName,
  },
  {
    field: 'emergencyContactPhone',
    labelKey: 'profile.emergency-phone',
    read: (profile: RunnerProfileDto) => profile.emergencyContactPhone,
  },
  {
    field: 'phone',
    labelKey: 'profile.phone',
    read: (profile: RunnerProfileDto) => profile.phone,
  },
  {
    field: 'licenceOrPpsNumber',
    labelKey: 'profile.licence-or-pps',
    read: (profile: RunnerProfileDto) => profile.licenceOrPpsNumber,
  },
] as const;

export type ShotgunRequestPayload =
  | { readonly editionSlug: string; readonly kind: 'solo' }
  | { readonly editionSlug: string; readonly kind: 'relay'; readonly teamName: string };

const REQUEST_BY_KIND: Readonly<
  Record<RegistrationKindDto, (editionSlug: string, teamName: string) => ShotgunRequestPayload>
> = {
  solo: (editionSlug) => ({ editionSlug, kind: 'solo' }),
  relay: (editionSlug, teamName) => ({ editionSlug, kind: 'relay', teamName: teamName.trim() }),
};

export function buildShotgunRequestPayload(
  editionSlug: string,
  choice: ShotgunChoice,
): ShotgunRequestPayload {
  return REQUEST_BY_KIND[choice.kind](editionSlug, choice.teamName);
}

export interface ShotgunPageState {
  readonly isSignedOut: boolean;
  readonly hasReadSignedInState: boolean;
  readonly registrationStatus: SeatStatusDto | null;
  readonly hasLiveUnclaimedRequest: boolean;
}

function canClickAgain(registrationStatus: SeatStatusDto | null): boolean {
  return registrationStatus === null || !isPlaceLive(registrationStatus);
}

// @FollowsBlueprint core-view-intent
export function isShotgunFormShown(state: ShotgunPageState): boolean {
  if (state.hasLiveUnclaimedRequest) return false;
  if (state.isSignedOut) return true;
  return state.hasReadSignedInState && canClickAgain(state.registrationStatus);
}

export type ClaimFooter = 'none' | 'sign-in' | 'claim';

// @FollowsBlueprint core-view-intent
export function selectClaimFooter(hasClaimableRequest: boolean, isSignedIn: boolean): ClaimFooter {
  if (!hasClaimableRequest) return 'none';
  return isSignedIn ? 'claim' : 'sign-in';
}

export interface CountdownParts {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

const MILLISECONDS_PER_SECOND = 1_000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const SECONDS_PER_HOUR = SECONDS_PER_MINUTE * MINUTES_PER_HOUR;
const SECONDS_PER_DAY = SECONDS_PER_HOUR * HOURS_PER_DAY;

export function splitCountdown(remainingMs: number): CountdownParts {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / MILLISECONDS_PER_SECOND));
  return {
    days: Math.floor(totalSeconds / SECONDS_PER_DAY),
    hours: Math.floor((totalSeconds % SECONDS_PER_DAY) / SECONDS_PER_HOUR),
    minutes: Math.floor((totalSeconds % SECONDS_PER_HOUR) / SECONDS_PER_MINUTE),
    seconds: totalSeconds % SECONDS_PER_MINUTE,
  };
}

const TWO_DIGITS = 2;

export function formatMinutesAndSeconds(remainingMs: number): string {
  const { hours, minutes, seconds } = splitCountdown(remainingMs);
  const totalMinutes = hours * MINUTES_PER_HOUR + minutes;
  return `${totalMinutes}:${String(seconds).padStart(TWO_DIGITS, '0')}`;
}

export type SeatsLabelKey = 'shotgun.seats.solo' | 'shotgun.seats.relay';

const SEATS_LABEL_KEY_BY_KIND: Readonly<Record<RegistrationKindDto, SeatsLabelKey>> = {
  solo: 'shotgun.seats.solo',
  relay: 'shotgun.seats.relay',
};

export function selectSeatsLabelKey(kind: RegistrationKindDto): SeatsLabelKey {
  return SEATS_LABEL_KEY_BY_KIND[kind];
}

export type PriceLabelKey = 'shotgun.price.solo' | 'shotgun.price.relay';

const PRICE_LABEL_KEY_BY_KIND: Readonly<Record<RegistrationKindDto, PriceLabelKey>> = {
  solo: 'shotgun.price.solo',
  relay: 'shotgun.price.relay',
};

export function selectPriceLabelKey(kind: RegistrationKindDto): PriceLabelKey {
  return PRICE_LABEL_KEY_BY_KIND[kind];
}

export type KindLabelKey = 'shotgun.kind.solo' | 'shotgun.kind.relay';

const KIND_LABEL_KEY_BY_KIND: Readonly<Record<RegistrationKindDto, KindLabelKey>> = {
  solo: 'shotgun.kind.solo',
  relay: 'shotgun.kind.relay',
};

export function selectKindLabelKey(kind: RegistrationKindDto): KindLabelKey {
  return KIND_LABEL_KEY_BY_KIND[kind];
}

export function selectKindTabState(
  chosenKind: RegistrationKindDto,
  kind: RegistrationKindDto,
): NavigationItemState {
  if (chosenKind === kind) return 'active';
  return 'inactive';
}

export type SubmitLabelKey = 'shotgun.submitting' | 'shotgun.full.waitlist' | 'shotgun.submit';

export function selectSubmitLabelKey(
  isSubmitting: boolean,
  isChosenKindFull: boolean,
): SubmitLabelKey {
  if (isSubmitting) return 'shotgun.submitting';
  if (isChosenKindFull) return 'shotgun.full.waitlist';
  return 'shotgun.submit';
}

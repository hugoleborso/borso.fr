import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_LICENCE_LENGTH,
  MAXIMUM_TEAM_NAME_LENGTH,
  PHONE_PATTERN,
} from '@domain/registration-limits.core';
import { z } from 'zod';
import type {
  PublicRegistrationSettingsDto,
  RegistrationKindDto,
  RunnerProfileDto,
  SeatStatusDto,
} from '../../lib/race.types';
import type { NavigationItemState } from '../../routes/route.core';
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

export type OpeningLabelKey = 'shotgun.opens-at' | 'shotgun.opened-at';

export function selectOpeningLabelKey(phase: ShotgunPhase): OpeningLabelKey {
  return phase === 'open' ? 'shotgun.opened-at' : 'shotgun.opens-at';
}

export function listOfferedKinds(
  settings: PublicRegistrationSettingsDto,
): readonly RegistrationKindDto[] {
  if (settings.relaySeats === 0) return ['solo'];
  return ['solo', 'relay'];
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

export interface ShotgunFormValues extends RunnerProfileFormValues {
  readonly kind: RegistrationKindDto;
  readonly teamName: string;
  readonly hasAcceptedWaiver: boolean;
}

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

export function buildShotgunFormDefaults(profile: RunnerProfileDto | null): ShotgunFormValues {
  return {
    ...buildProfileFormDefaults(profile),
    kind: 'solo',
    teamName: '',
    hasAcceptedWaiver: false,
  };
}

function readOptionalText(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  return trimmed;
}

export interface ProfilePayload {
  readonly birthDate: string;
  readonly emergencyContactName: string;
  readonly emergencyContactPhone: string;
  readonly phone: string | null;
  readonly licenceOrPpsNumber: string | null;
}

export function buildProfilePayload(values: RunnerProfileFormValues): ProfilePayload {
  return {
    birthDate: values.birthDate,
    emergencyContactName: values.emergencyContactName.trim(),
    emergencyContactPhone: values.emergencyContactPhone.trim(),
    phone: readOptionalText(values.phone),
    licenceOrPpsNumber: readOptionalText(values.licenceOrPpsNumber),
  };
}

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
  values: ShotgunFormValues,
): ShotgunRequestPayload {
  return REQUEST_BY_KIND[values.kind](editionSlug, values.teamName);
}

export function isProfileFormComplete(
  values: RunnerProfileFormValues,
  requiresLicenceOrPps: boolean,
): boolean {
  if (!runnerProfileFormSchema.safeParse(values).success) return false;
  return !requiresLicenceOrPps || values.licenceOrPpsNumber.trim() !== '';
}

const teamNameSchema = z.string().trim().min(1).max(MAXIMUM_TEAM_NAME_LENGTH);

export function isClickFormComplete(values: Pick<ShotgunFormValues, 'kind' | 'teamName'>): boolean {
  return values.kind === 'solo' || teamNameSchema.safeParse(values.teamName).success;
}

export function isShotgunFormComplete(
  values: ShotgunFormValues,
  requiresLicenceOrPps: boolean,
): boolean {
  if (!values.hasAcceptedWaiver) return false;
  if (!isClickFormComplete(values)) return false;
  return isProfileFormComplete(values, requiresLicenceOrPps);
}

export function isShotgunFormReady(
  values: ShotgunFormValues,
  requiresLicenceOrPps: boolean,
  isSignedIn: boolean,
): boolean {
  if (!isSignedIn) return isClickFormComplete(values);
  return isShotgunFormComplete(values, requiresLicenceOrPps);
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

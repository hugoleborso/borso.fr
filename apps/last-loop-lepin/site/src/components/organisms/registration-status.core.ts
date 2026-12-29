import { z } from 'zod';
import { ApiError } from '../../lib/api-error';
import {
  ChangedMeanwhileUnreadError,
  listFieldsChangedMeanwhile,
} from '../../lib/change-conflict.utils';
import type {
  RegistrationDto,
  SeatStatusDto,
  TeamCompletenessDto,
  WaiverStatusDto,
} from '../../lib/race.types';

export type RegistrationStep = 'waitlisted' | 'pay' | 'confirmed' | 'closed';

export function isRegistrationConfirmed(registration: RegistrationDto): boolean {
  return registration.status === 'confirmed';
}

export type RegistrationPath = '/shotgun' | '/paiement' | '/confirmation';

const STEP_BY_STATUS: Readonly<Record<SeatStatusDto, RegistrationStep>> = {
  waitlisted: 'waitlisted',
  holding: 'pay',
  confirmed: 'confirmed',
  expired: 'closed',
  withdrawn: 'closed',
  refunded: 'closed',
};

// @FollowsBlueprint core-view-intent
export function selectRegistrationStep(status: SeatStatusDto): RegistrationStep {
  return STEP_BY_STATUS[status];
}

const PATH_BY_STEP: Readonly<Record<RegistrationStep, RegistrationPath>> = {
  waitlisted: '/paiement',
  pay: '/paiement',
  confirmed: '/confirmation',
  closed: '/paiement',
};

export function isPlaceLive(status: SeatStatusDto): boolean {
  return selectRegistrationStep(status) !== 'closed';
}

export function selectRegistrationPath(registration: RegistrationDto | null): RegistrationPath {
  if (registration === null) return '/shotgun';
  return PATH_BY_STEP[selectRegistrationStep(registration.status)];
}

export type SeatStatusLabelKey =
  | 'registration.status.waitlisted'
  | 'registration.status.holding'
  | 'registration.status.confirmed'
  | 'registration.status.expired'
  | 'registration.status.withdrawn'
  | 'registration.status.refunded';

const LABEL_KEY_BY_STATUS: Readonly<Record<SeatStatusDto, SeatStatusLabelKey>> = {
  waitlisted: 'registration.status.waitlisted',
  holding: 'registration.status.holding',
  confirmed: 'registration.status.confirmed',
  expired: 'registration.status.expired',
  withdrawn: 'registration.status.withdrawn',
  refunded: 'registration.status.refunded',
};

// @FollowsBlueprint core-label-key
export function selectSeatStatusLabelKey(status: SeatStatusDto): SeatStatusLabelKey {
  return LABEL_KEY_BY_STATUS[status];
}

export function hasSignedCurrentWaiver(waiver: WaiverStatusDto): boolean {
  return waiver.acceptedVersion === waiver.currentVersion;
}

export function requiresWaiverSignature(registration: RegistrationDto): boolean {
  if (selectRegistrationStep(registration.status) === 'closed') return false;
  return !hasSignedCurrentWaiver(registration.waiver);
}

export type PaymentView = 'transfer-and-waiver' | 'transfer' | 'waiver' | 'none';

// @FollowsBlueprint core-view-intent
export function selectPaymentView(registration: RegistrationDto): PaymentView {
  const isPaying = selectRegistrationStep(registration.status) === 'pay';
  const isUnsigned = requiresWaiverSignature(registration);
  if (isPaying) return isUnsigned ? 'transfer-and-waiver' : 'transfer';
  return isUnsigned ? 'waiver' : 'none';
}

export type PaymentTab = 'transfer' | 'waiver';

export type PaymentAction = 'declare' | 'sign' | 'withdraw' | 'alert';

const OPEN_TAB_BY_VIEW: Readonly<Record<PaymentView, (selected: PaymentTab) => PaymentTab | null>> =
  {
    'transfer-and-waiver': (selected) => selected,
    transfer: () => 'transfer',
    waiver: () => 'waiver',
    none: () => null,
  };

const TAB_BY_ACTION: Readonly<Record<PaymentAction, PaymentTab | null>> = {
  declare: 'transfer',
  sign: 'waiver',
  withdraw: null,
  alert: null,
};

export function selectPaymentRefusalPlace(
  action: PaymentAction,
  view: PaymentView,
  selected: PaymentTab,
): PaymentTab | 'page' {
  const tab = TAB_BY_ACTION[action];
  return tab !== null && tab === OPEN_TAB_BY_VIEW[view](selected) ? tab : 'page';
}

export function isTeamFull(completeness: TeamCompletenessDto): boolean {
  return completeness.memberCount >= completeness.size;
}

const WITHDRAWABLE_STATUSES: ReadonlySet<SeatStatusDto> = new Set(['waitlisted', 'holding']);

export function canWithdraw(registration: RegistrationDto): boolean {
  return registration.role !== 'relay-member' && WITHDRAWABLE_STATUSES.has(registration.status);
}

export function selectPaidAmountCents(registration: RegistrationDto): number | null {
  if (registration.paymentStatus !== 'paid') return null;
  return registration.amountDueCents;
}

export function canDeclareTransfer(registration: RegistrationDto): boolean {
  return (
    registration.status === 'holding' &&
    registration.role !== 'relay-member' &&
    registration.transferDeclaredAt === null
  );
}

const CENTS_PER_EURO = 100;
const WHOLE_EURO_DIGITS = 0;
const CENTS_DIGITS = 2;

export function formatEuros(cents: number, locale: string): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: cents % CENTS_PER_EURO === 0 ? WHOLE_EURO_DIGITS : CENTS_DIGITS,
  }).format(cents / CENTS_PER_EURO);
}

const REGISTRATION_REFUSALS = [
  'shotgun-not-open',
  'relay-unavailable',
  'profile-incomplete',
  'licence-required',
  'already-registered',
  'not-registered',
  'team-not-found',
  'team-full',
  'team-closed',
  'not-request-owner',
  'not-holding',
  'seat-expired',
  'request-withdrawn',
  'request-refunded',
  'runner-has-raced',
  'request-not-found',
  'waiver-version-unknown',
  'edition-not-found',
  'price-unset',
  'claim-token-invalid',
  'click-already-claimed',
  'claim-expired',
  'request-unclaimed',
] as const;

export type RegistrationRefusalDto = (typeof REGISTRATION_REFUSALS)[number];

export type RegistrationErrorKey =
  | `registration.error.${RegistrationRefusalDto}`
  | 'common.changed-meanwhile'
  | 'common.changed-meanwhile-unread'
  | 'admin.session-expired'
  | 'self-punch.no-connection'
  | 'registration.error.generic';

const UNAUTHORIZED_STATUS = 401;

const refusalBodySchema = z.object({ error: z.enum(REGISTRATION_REFUSALS) });

// @FollowsBlueprint core-error-to-key
export function selectRegistrationErrorKey(error: unknown): RegistrationErrorKey {
  if (error instanceof ChangedMeanwhileUnreadError) return 'common.changed-meanwhile-unread';
  if (error instanceof TypeError) return 'self-punch.no-connection';
  if (!(error instanceof ApiError)) return 'registration.error.generic';
  if (error.status === UNAUTHORIZED_STATUS) return 'admin.session-expired';
  if (listFieldsChangedMeanwhile(error).length > 0) return 'common.changed-meanwhile';
  const refusal = refusalBodySchema.safeParse(error.body);
  if (!refusal.success) return 'registration.error.generic';
  return `registration.error.${refusal.data.error}`;
}

export interface PageRead {
  readonly data: unknown;
  readonly error: unknown;
}

// @FollowsBlueprint core-error-to-key
export function selectFailedReadKey(
  isSignedOut: boolean,
  reads: readonly PageRead[],
): RegistrationErrorKey | null {
  if (isSignedOut) return null;
  const failedRead = reads.find(({ data, error }) => data === undefined && error !== null);
  return failedRead === undefined ? null : selectRegistrationErrorKey(failedRead.error);
}

const RUNNER_PROFILE_REFUSAL_KEYS: ReadonlySet<RegistrationErrorKey> = new Set([
  'registration.error.profile-incomplete',
  'registration.error.licence-required',
]);

export function isRunnerProfileRefusal(key: RegistrationErrorKey): boolean {
  return RUNNER_PROFILE_REFUSAL_KEYS.has(key);
}

export type UnclaimedStatusLabelKey = SeatStatusLabelKey | 'shotgun.claim.held';

const UNCLAIMED_LABEL_KEY_BY_STATUS: Readonly<Record<SeatStatusDto, UnclaimedStatusLabelKey>> = {
  ...LABEL_KEY_BY_STATUS,
  holding: 'shotgun.claim.held',
};

// @FollowsBlueprint core-label-key
export function selectUnclaimedStatusLabelKey(status: SeatStatusDto): UnclaimedStatusLabelKey {
  return UNCLAIMED_LABEL_KEY_BY_STATUS[status];
}

export interface WaiverSigningView {
  readonly canSign: boolean;
  readonly labelKey: 'payment.signing' | 'payment.sign';
}

// @FollowsBlueprint core-view-intent
export function describeWaiverSigning(isTicked: boolean, isSigning: boolean): WaiverSigningView {
  return {
    canSign: isTicked && !isSigning,
    labelKey: isSigning ? 'payment.signing' : 'payment.sign',
  };
}

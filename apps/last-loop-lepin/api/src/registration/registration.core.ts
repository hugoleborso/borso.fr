import { buildAmountDueCents } from '@domain/amount-due.core';
import { buildBibLabel } from '@domain/bib-label.core';
import { CAPTAIN_SLOT_INDEX } from '@domain/registration-limits.core';
import type { SeatAllocation } from '@domain/seat-allocation.core';
import { type EditionSettings, selectRelayPriceCents } from '../edition/edition-settings.core';
import type { TaggedFailure } from '../helpers/observability/error-reporting.core';
import { buildPaymentInstructions } from './payment-method.core';
import type {
  AdminRegistrationRow,
  ParticipantRole,
  RegistrationKind,
  RegistrationFacts,
  RegistrationRefusal,
  RegistrationView,
  ShotgunRequestChange,
  ShotgunRequestRecord,
  Team,
  TeamCompleteness,
  TeamMember,
  TeamView,
} from './registration.types';

const HTTP_STATUS_BY_REFUSAL = {
  'shotgun-not-open': 409,
  'relay-unavailable': 409,
  'profile-incomplete': 422,
  'licence-required': 422,
  'already-registered': 409,
  'not-registered': 404,
  'team-not-found': 404,
  'team-full': 409,
  'team-closed': 409,
  'not-request-owner': 403,
  'not-holding': 409,
  'seat-expired': 409,
  'request-withdrawn': 409,
  'request-refunded': 409,
  'runner-has-raced': 409,
  'request-not-found': 404,
  'waiver-version-unknown': 422,
} as const satisfies Readonly<Record<RegistrationRefusal, number>>;

export type RegistrationRefusalStatus =
  (typeof HTTP_STATUS_BY_REFUSAL)[keyof typeof HTTP_STATUS_BY_REFUSAL];

// @FollowsBlueprint core-lookup-table
export function selectHttpStatusForRefusal(reason: RegistrationRefusal): RegistrationRefusalStatus {
  return HTTP_STATUS_BY_REFUSAL[reason];
}

export interface RunnerProfile {
  readonly birthDate: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly licenceOrPpsNumber: string | null;
}

export function isProfileComplete(profile: RunnerProfile): boolean {
  return (
    profile.birthDate !== null &&
    profile.emergencyContactName !== null &&
    profile.emergencyContactPhone !== null
  );
}

function selectProfileRefusal(
  profile: RunnerProfile,
  requiresLicenceOrPps: boolean,
): RegistrationRefusal | null {
  if (!isProfileComplete(profile)) return 'profile-incomplete';
  if (requiresLicenceOrPps && profile.licenceOrPpsNumber === null) return 'licence-required';
  return null;
}

export interface ShotgunEligibility {
  readonly isShotgunOpen: boolean;
  readonly kind: RegistrationKind;
  readonly relaySeats: number;
  readonly requiresLicenceOrPps: boolean;
  readonly profile: RunnerProfile;
}

// @FollowsBlueprint core-decision
export function selectShotgunRefusal(eligibility: ShotgunEligibility): RegistrationRefusal | null {
  if (!eligibility.isShotgunOpen) return 'shotgun-not-open';
  if (eligibility.kind === 'relay' && eligibility.relaySeats === 0) return 'relay-unavailable';
  return selectProfileRefusal(eligibility.profile, eligibility.requiresLicenceOrPps);
}

export interface TeamJoinEligibility {
  readonly teamStatus: SeatAllocation['status'];
  readonly requiresLicenceOrPps: boolean;
  readonly profile: RunnerProfile;
}

const CLOSED_TEAM_STATUSES: ReadonlySet<SeatAllocation['status']> = new Set([
  'expired',
  'withdrawn',
  'refunded',
]);

// @FollowsBlueprint core-decision
export function selectTeamJoinRefusal(
  eligibility: TeamJoinEligibility,
): RegistrationRefusal | null {
  if (CLOSED_TEAM_STATUSES.has(eligibility.teamStatus)) return 'team-closed';
  return selectProfileRefusal(eligibility.profile, eligibility.requiresLicenceOrPps);
}

export function listFreeSlotIndexes(
  takenSlotIndexes: readonly number[],
  teamSize: number,
): readonly number[] {
  const taken = new Set(takenSlotIndexes);
  return Array.from({ length: teamSize }, (_unused, index) => index + CAPTAIN_SLOT_INDEX).filter(
    (slotIndex) => !taken.has(slotIndex),
  );
}

// @FollowsBlueprint core-decision
export function selectUnpayableRequestRefusal(
  request: ShotgunRequestRecord,
): RegistrationRefusal | null {
  if (request.paymentStatus === 'refunded') return 'request-refunded';
  if (request.withdrawnAt !== null) return 'request-withdrawn';
  if (request.expiredAt !== null) return 'seat-expired';
  return null;
}

export function isRequestPaid(request: Pick<ShotgunRequestRecord, 'paymentStatus'>): boolean {
  return request.paymentStatus === 'paid';
}

// @FollowsBlueprint core-decision
export function buildPaymentChange(
  request: Pick<ShotgunRequestRecord, 'kind' | 'paidAmountCents' | 'paymentStatus' | 'runnerSlug'>,
  settings: Pick<EditionSettings, 'priceCents' | 'relayPriceCents'>,
  payment: { readonly runnerSlug: string; readonly paidByAccountId: string; readonly paidAt: Date },
): ShotgunRequestChange {
  const runnerChange = request.runnerSlug === null ? { runnerSlug: payment.runnerSlug } : {};
  if (isRequestPaid(request)) return runnerChange;
  return {
    ...runnerChange,
    paymentStatus: 'paid',
    paidAt: payment.paidAt,
    paidByAccountId: payment.paidByAccountId,
    paidAmountCents: selectAmountDueCents(request, settings),
  };
}

const SHOTGUN_TAG = 'shotgun';
const SHOTGUN_REQUEST_REFUSED = 'ShotgunRequestRefused';
const SHOTGUN_COMMIT_CONFLICT = 'ShotgunCommitConflict';
const COMMIT_CONFLICT_TAG_VALUE = 'commit-conflict';

// @FollowsBlueprint core-decision
export function selectShotgunFailure(
  refusal: RegistrationRefusal | null,
  isCommitConflict: boolean,
): TaggedFailure | null {
  if (refusal !== null) return { name: SHOTGUN_REQUEST_REFUSED, tags: { [SHOTGUN_TAG]: refusal } };
  if (isCommitConflict) {
    return { name: SHOTGUN_COMMIT_CONFLICT, tags: { [SHOTGUN_TAG]: COMMIT_CONFLICT_TAG_VALUE } };
  }
  return null;
}

const PAYMENT_TAG = 'payment';
const PAYMENT_REFUSED = 'PaymentMarkRefused';

export function buildPaymentRefusal(refusal: RegistrationRefusal): TaggedFailure {
  return { name: PAYMENT_REFUSED, tags: { [PAYMENT_TAG]: refusal } };
}

export function buildRequestTeam(
  input: { readonly editionSlug: string } & (
    | { readonly kind: 'solo' }
    | { readonly kind: 'relay'; readonly teamName: string }
  ),
  teamId: string,
  captainAccountId: string,
  now: Date,
): Team | null {
  if (input.kind === 'solo') return null;
  return {
    id: teamId,
    editionSlug: input.editionSlug,
    name: input.teamName,
    captainAccountId,
    createdAt: now,
  };
}

export function selectRoleForKind(kind: RegistrationKind): ParticipantRole {
  return kind === 'solo' ? 'solo' : 'relay-captain';
}

function toIsoOrNull(moment: Date | null): string | null {
  return moment?.toISOString() ?? null;
}

export interface TeamRoster {
  readonly team: Team;
  readonly code: string;
  readonly members: readonly TeamMember[];
}

export function projectTeamCompleteness(
  members: readonly TeamMember[],
  signedAccountIds: ReadonlySet<string>,
  size: number,
): TeamCompleteness {
  return {
    memberCount: members.length,
    signedCount: members.filter((member) => signedAccountIds.has(member.accountId)).length,
    size,
  };
}

export function projectTeamView(
  roster: TeamRoster,
  displayNameById: ReadonlyMap<string, string>,
  signedAccountIds: ReadonlySet<string>,
  size: number,
): TeamView {
  return {
    name: roster.team.name,
    code: roster.code,
    members: roster.members
      .toSorted((left, right) => left.slotIndex - right.slotIndex)
      .map((member) => ({
        slotIndex: member.slotIndex,
        displayName: displayNameById.get(member.accountId) ?? '',
        isCaptain: member.accountId === roster.team.captainAccountId,
        hasSignedWaiver: signedAccountIds.has(member.accountId),
      })),
    completeness: projectTeamCompleteness(roster.members, signedAccountIds, size),
  };
}

// @FollowsBlueprint core-decision
export function selectAmountDueCents(
  request: Pick<ShotgunRequestRecord, 'kind' | 'paidAmountCents'>,
  settings: Pick<EditionSettings, 'priceCents' | 'relayPriceCents'>,
): number | null {
  if (request.paidAmountCents !== null) return request.paidAmountCents;
  return buildAmountDueCents(request.kind, {
    solo: settings.priceCents,
    relay: selectRelayPriceCents(settings),
  });
}

function projectPaymentInstructions(
  facts: RegistrationFacts,
): RegistrationView['paymentInstructions'] {
  const { allocation, request, settings } = facts;
  if (allocation.status !== 'holding') return null;
  const amountCents = selectAmountDueCents(request, settings);
  if (amountCents === null) return null;
  return buildPaymentInstructions(request.paymentMethod, settings, {
    amountCents,
    reference: request.paymentReference,
    deadline: allocation.deadline,
  });
}

// @FollowsBlueprint core-view-projection
export function projectRegistrationView(facts: RegistrationFacts): RegistrationView {
  const { allocation, request } = facts;
  const isConfirmed = allocation.status === 'confirmed';
  return {
    requestId: request.id,
    editionSlug: request.editionSlug,
    kind: request.kind,
    role: facts.role,
    status: allocation.status,
    rank: allocation.rank,
    waitlistPosition: facts.waitlistPosition,
    deadline: toIsoOrNull(allocation.deadline),
    requestedAt: request.requestedAt.toISOString(),
    paymentStatus: request.paymentStatus,
    paymentMethod: request.paymentMethod,
    paymentReference: request.paymentReference,
    transferDeclaredAt: toIsoOrNull(request.transferDeclaredAt),
    paidAt: toIsoOrNull(request.paidAt),
    paymentInstructions: projectPaymentInstructions(facts),
    amountDueCents: selectAmountDueCents(request, facts.settings),
    bibLabel: facts.bib === null ? null : buildBibLabel(facts.bib, request.kind),
    runnerSlug: request.runnerSlug,
    whatsappUrl: isConfirmed ? facts.settings.whatsappUrl : null,
    team: facts.team,
    waiver: {
      currentVersion: facts.currentWaiverVersion,
      acceptedVersion: facts.waiver?.textVersion ?? null,
      acceptedAt: toIsoOrNull(facts.waiver?.acceptedAt ?? null),
    },
  };
}

export interface AdminRowFacts {
  readonly request: ShotgunRequestRecord;
  readonly allocation: SeatAllocation;
  readonly displayName: string;
  readonly email: string;
  readonly team: TeamView | null;
  readonly hasSignedWaiver: boolean;
  readonly bib: number | null;
}

// @FollowsBlueprint core-view-projection
export function projectAdminRegistrationRow(facts: AdminRowFacts): AdminRegistrationRow {
  const { allocation, request } = facts;
  return {
    requestId: request.id,
    kind: request.kind,
    status: allocation.status,
    rank: allocation.rank,
    requestedAt: request.requestedAt.toISOString(),
    deadline: toIsoOrNull(allocation.deadline),
    displayName: facts.displayName,
    email: facts.email,
    teamName: facts.team?.name ?? null,
    teamCompleteness: facts.team?.completeness ?? null,
    paymentReference: request.paymentReference,
    paymentStatus: request.paymentStatus,
    transferDeclaredAt: toIsoOrNull(request.transferDeclaredAt),
    paidAt: toIsoOrNull(request.paidAt),
    refundedAt: toIsoOrNull(request.refundedAt),
    hasSignedWaiver: facts.hasSignedWaiver,
    bibLabel: facts.bib === null ? null : buildBibLabel(facts.bib, request.kind),
  };
}

export function compareAdminRows(left: AdminRegistrationRow, right: AdminRegistrationRow): number {
  return (
    left.requestedAt.localeCompare(right.requestedAt) ||
    left.requestId.localeCompare(right.requestId)
  );
}

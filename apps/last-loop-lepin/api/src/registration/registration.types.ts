import type { RegistrationKind } from '@domain/registration-limits.core';
import type {
  PaymentStatus,
  SeatAllocation,
  SeatRequest,
  SeatStatus,
} from '@domain/seat-allocation.core';
import type { EditionSettings } from '../edition/edition-settings.core';
import type { PaymentInstructions, PaymentMethod } from './payment-method.core';

export type { RegistrationKind } from '@domain/registration-limits.core';
export type { PaymentStatus, SeatRequest, SeatStatus } from '@domain/seat-allocation.core';
export type { PaymentInstructions, PaymentMethod } from './payment-method.core';

// @FollowsBlueprint domain-types-module
export type ParticipantRole = 'solo' | 'relay-captain' | 'relay-member';

export interface ShotgunRequestRecord extends SeatRequest {
  readonly editionSlug: string;
  readonly accountId: string | null;
  readonly claimTokenSha256: string | null;
  readonly pendingTeamName: string | null;
  readonly teamId: string | null;
  readonly paymentMethod: PaymentMethod;
  readonly paymentReference: string | null;
  readonly transferDeclaredAt: Date | null;
  readonly paidAt: Date | null;
  readonly paidByAccountId: string | null;
  readonly paidAmountCents: number | null;
  readonly refundedAt: Date | null;
  readonly refundedByAccountId: string | null;
  readonly runnerSlug: string | null;
}

export type ClaimedShotgunRequest = ShotgunRequestRecord & {
  readonly accountId: string;
  readonly paymentReference: string;
};

export type ShotgunRequestChange = Partial<
  Pick<
    ShotgunRequestRecord,
    | 'paymentStatus'
    | 'paidAt'
    | 'paidByAccountId'
    | 'paidAmountCents'
    | 'withdrawnAt'
    | 'runnerSlug'
    | 'accountId'
    | 'claimDeadline'
    | 'teamId'
    | 'paymentReference'
  >
>;

export interface RefundChange {
  readonly paymentStatus: 'refunded';
  readonly refundedAt: Date;
  readonly refundedByAccountId: string;
  readonly runnerSlug: null;
}

export type ShotgunRequestOwner =
  | { readonly kind: 'account'; readonly accountId: string }
  | { readonly kind: 'browser'; readonly claimTokenSha256: string };

export type RequestClaimStep =
  | { readonly kind: 'claim' }
  | { readonly kind: 'already-claimed' }
  | { readonly kind: 'refused'; readonly reason: RegistrationRefusal };

export interface HeldPlace {
  readonly claim: ParticipantClaim;
  readonly request: ShotgunRequestRecord;
}

export interface ParticipantClaim {
  readonly editionSlug: string;
  readonly accountId: string;
  readonly role: ParticipantRole;
  readonly shotgunRequestId: string;
  readonly teamId: string | null;
}

export interface Team {
  readonly id: string;
  readonly editionSlug: string;
  readonly name: string;
  readonly captainAccountId: string;
  readonly createdAt: Date;
}

export interface TeamMember {
  readonly teamId: string;
  readonly slotIndex: number;
  readonly accountId: string;
  readonly joinedAt: Date;
}

export interface WaiverAcceptance {
  readonly editionSlug: string;
  readonly accountId: string;
  readonly textVersion: string;
  readonly textSha256: string;
  readonly acceptedAt: Date;
}

export type RegistrationRefusal =
  | 'shotgun-not-open'
  | 'relay-unavailable'
  | 'profile-incomplete'
  | 'licence-required'
  | 'already-registered'
  | 'not-registered'
  | 'team-not-found'
  | 'team-full'
  | 'team-closed'
  | 'not-request-owner'
  | 'not-holding'
  | 'seat-expired'
  | 'request-withdrawn'
  | 'request-refunded'
  | 'runner-has-raced'
  | 'request-not-found'
  | 'waiver-version-unknown'
  | 'price-unset'
  | 'claim-token-invalid'
  | 'click-already-claimed'
  | 'claim-expired'
  | 'request-unclaimed';

export interface TeamMemberView {
  readonly slotIndex: number;
  readonly displayName: string;
  readonly isCaptain: boolean;
  readonly hasSignedWaiver: boolean;
}

export interface TeamCompleteness {
  readonly memberCount: number;
  readonly signedCount: number;
  readonly size: number;
}

export interface TeamView {
  readonly name: string;
  readonly code: string;
  readonly members: readonly TeamMemberView[];
  readonly completeness: TeamCompleteness;
}

export interface WaiverStatus {
  readonly currentVersion: string;
  readonly acceptedVersion: string | null;
  readonly acceptedAt: string | null;
}

export interface RegistrationView {
  readonly requestId: string;
  readonly editionSlug: string;
  readonly kind: RegistrationKind;
  readonly role: ParticipantRole;
  readonly status: SeatStatus;
  readonly rank: number | null;
  readonly waitlistPosition: number | null;
  readonly deadline: string | null;
  readonly requestedAt: string;
  readonly paymentStatus: PaymentStatus;
  readonly paymentMethod: PaymentMethod;
  readonly paymentReference: string;
  readonly transferDeclaredAt: string | null;
  readonly paidAt: string | null;
  readonly paymentInstructions: PaymentInstructions | null;
  readonly amountDueCents: number | null;
  readonly bibLabel: string | null;
  readonly runnerSlug: string | null;
  readonly whatsappUrl: string | null;
  readonly team: TeamView | null;
  readonly waiver: WaiverStatus;
}

export interface UnclaimedRequestView {
  readonly requestId: string;
  readonly editionSlug: string;
  readonly kind: RegistrationKind;
  readonly status: SeatStatus;
  readonly rank: number | null;
  readonly waitlistPosition: number | null;
  readonly claimDeadline: string | null;
  readonly claimToken: string;
}

export interface RegistrationFacts {
  readonly request: ClaimedShotgunRequest;
  readonly role: ParticipantRole;
  readonly allocation: SeatAllocation;
  readonly settings: EditionSettings;
  readonly bib: number | null;
  readonly team: TeamView | null;
  readonly waiver: WaiverAcceptance | null;
  readonly currentWaiverVersion: string;
  readonly waitlistPosition: number | null;
}

export interface AdminRegistrationRow {
  readonly requestId: string;
  readonly kind: RegistrationKind;
  readonly status: SeatStatus;
  readonly rank: number | null;
  readonly requestedAt: string;
  readonly deadline: string | null;
  readonly displayName: string;
  readonly email: string;
  readonly usesPassword: boolean;
  readonly teamName: string | null;
  readonly teamCompleteness: TeamCompleteness | null;
  readonly paymentReference: string | null;
  readonly paymentStatus: PaymentStatus;
  readonly transferDeclaredAt: string | null;
  readonly paidAt: string | null;
  readonly refundedAt: string | null;
  readonly hasSignedWaiver: boolean;
  readonly bibLabel: string | null;
}

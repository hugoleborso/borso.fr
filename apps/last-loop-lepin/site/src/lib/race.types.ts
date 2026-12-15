export type EditionStatus = 'setup' | 'live' | 'finished';

export interface LatLngDto {
  readonly lat: number;
  readonly lng: number;
}

/**
 * @Blueprint domain-types-module
 * @BlueprintName Domain Types Module
 * @BlueprintUsage Use for the shapes a front end reads off its API, when those shapes are shared by several components.
 * @BlueprintDescription Every field is `readonly` and every collection a `readonly T[]`, so a component cannot write into a response it was handed. Slugs stay plain `string` rather than branded types, because a brand needs a type assertion and this repository bans them, and the header records that decision along with why a field is optional on the wire. Validation stays on the server; these interfaces only describe what comes back.
 */
export interface RaceEditionDto {
  readonly slug: string;
  readonly displayName: string;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly sunriseAt: string;
  readonly sunsetAt: string;
  readonly intervalMinutes: number;
  readonly gpx: {
    readonly distanceMeters: number;
    readonly elevationGainMeters: number;
    readonly trackJson: {
      readonly points: readonly { readonly lat: number; readonly lng: number }[];
      readonly pointTimeFractions?: readonly number[];
      readonly pointElevations?: readonly number[];
    };
    readonly startLatLng: { readonly lat: number; readonly lng: number };
  };
  readonly status: EditionStatus;
}

export interface RunnerDto {
  readonly editionSlug: string;
  readonly slug: string;
  readonly displayName: string;
  readonly photoKey: string | null;
  readonly photoUrl?: string | null;
  readonly bib: number | null;
}

export type PunchSourceDto = 'admin' | 'self';

export interface LoopPunchDto {
  readonly id: string;
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly finishedAt: string;
  readonly correctedAt: string | null;
  readonly voidedAt: string | null;
  readonly source: PunchSourceDto;
  readonly clientLat: number | null;
  readonly clientLng: number | null;
  readonly clientAccuracyM: number | null;
  readonly distanceFromCenterM: number | null;
  readonly userAgent: string | null;
}

export type RunnerStatusDto =
  | { readonly kind: 'in-race'; readonly lastLoop: number }
  | { readonly kind: 'finisher'; readonly lastLoop: number }
  | { readonly kind: 'dnf'; readonly outAtLoop: number; readonly reason: OutReasonDto };

export type OutReasonDto = 'late' | 'manual' | 'did-not-start';

export interface RankedRunnerDto {
  readonly runner: RunnerDto;
  readonly rank: number | 'ex-aequo';
  readonly status: RunnerStatusDto;
  readonly lastLoopDurationMs: number | null;
  readonly lastFinishedAt: string | null;
}

export type RegistrationKindDto = 'solo' | 'relay';

export type SeatStatusDto =
  | 'waitlisted'
  | 'holding'
  | 'confirmed'
  | 'expired'
  | 'withdrawn'
  | 'refunded';

export type PaymentStatusDto = 'unpaid' | 'declared' | 'paid' | 'refunded';

export type ParticipantRoleDto = 'solo' | 'relay-captain' | 'relay-member';

export interface StationDto {
  readonly id: string;
  readonly name: string;
  readonly distanceMeters: number;
}

export interface PublicRegistrationSettingsDto {
  readonly editionSlug: string;
  readonly shotgunOpensAt: string | null;
  readonly soloSeats: number;
  readonly relaySeats: number;
  readonly soloSeatsLeft: number;
  readonly relaySeatsLeft: number;
  readonly relayTeamSize: number;
  readonly priceCents: number | null;
  readonly relayPriceCents: number | null;
  readonly requiresLicenceOrPps: boolean;
  readonly stations: readonly StationDto[];
}

export interface EditionSettingsDto extends Omit<
  PublicRegistrationSettingsDto,
  'soloSeatsLeft' | 'relaySeatsLeft'
> {
  readonly organiserEmails: readonly string[];
  readonly payeeIban: string | null;
  readonly weroHandle: string | null;
  readonly whatsappUrl: string | null;
}

export interface TeamCompletenessDto {
  readonly memberCount: number;
  readonly signedCount: number;
  readonly size: number;
}

export interface TeamMemberDto {
  readonly slotIndex: number;
  readonly displayName: string;
  readonly isCaptain: boolean;
  readonly hasSignedWaiver: boolean;
}

export interface TeamDto {
  readonly name: string;
  readonly code: string;
  readonly members: readonly TeamMemberDto[];
  readonly completeness: TeamCompletenessDto;
}

export type PaymentMethodDto = 'transfer';

export interface PaymentInstructionsDto {
  readonly amountCents: number;
  readonly iban: string;
  readonly reference: string;
  readonly weroHandle: string | null;
  readonly deadline: string;
}

export interface WaiverStatusDto {
  readonly currentVersion: string;
  readonly acceptedVersion: string | null;
  readonly acceptedAt: string | null;
}

export interface RegistrationDto {
  readonly requestId: string;
  readonly editionSlug: string;
  readonly kind: RegistrationKindDto;
  readonly role: ParticipantRoleDto;
  readonly status: SeatStatusDto;
  readonly rank: number | null;
  readonly waitlistPosition: number | null;
  readonly deadline: string | null;
  readonly requestedAt: string;
  readonly paymentStatus: PaymentStatusDto;
  readonly paymentMethod: PaymentMethodDto;
  readonly paymentReference: string;
  readonly transferDeclaredAt: string | null;
  readonly paidAt: string | null;
  readonly paymentInstructions: PaymentInstructionsDto | null;
  readonly amountDueCents: number | null;
  readonly bibLabel: string | null;
  readonly runnerSlug: string | null;
  readonly whatsappUrl: string | null;
  readonly team: TeamDto | null;
  readonly waiver: WaiverStatusDto;
}

export interface UnclaimedRequestDto {
  readonly requestId: string;
  readonly editionSlug: string;
  readonly kind: RegistrationKindDto;
  readonly status: SeatStatusDto;
  readonly rank: number | null;
  readonly waitlistPosition: number | null;
  readonly claimDeadline: string;
  readonly claimToken: string;
}

export interface AdminRegistrationRowDto {
  readonly requestId: string;
  readonly kind: RegistrationKindDto;
  readonly status: SeatStatusDto;
  readonly rank: number | null;
  readonly requestedAt: string;
  readonly deadline: string | null;
  readonly displayName: string;
  readonly email: string;
  readonly teamName: string | null;
  readonly teamCompleteness: TeamCompletenessDto | null;
  readonly paymentReference: string;
  readonly paymentStatus: PaymentStatusDto;
  readonly transferDeclaredAt: string | null;
  readonly paidAt: string | null;
  readonly refundedAt: string | null;
  readonly hasSignedWaiver: boolean;
  readonly bibLabel: string | null;
}

export interface RunnerProfileDto {
  readonly birthDate: string | null;
  readonly emergencyContactName: string | null;
  readonly emergencyContactPhone: string | null;
  readonly phone: string | null;
  readonly licenceOrPpsNumber: string | null;
}

export interface RankedRelayTeamDto extends RankedRunnerDto {
  readonly currentRunnerName: string | null;
}

export interface LoopFinishEventDto {
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly finishedAt: string;
}

export interface RunnerOutEventDto {
  readonly runnerSlug: string;
  readonly outAtLoop: number;
  readonly reason: 'late' | 'manual';
  readonly decidedAt: string;
}

export interface LiveEventsDto {
  readonly loopFinishes: readonly LoopFinishEventDto[];
  readonly runnersOut: readonly RunnerOutEventDto[];
}

export type PassageSourceDto = 'volunteer' | 'qr' | 'nfc' | 'gps' | 'admin';

export interface StationPassageDto {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly stationId: string;
  readonly passedAt: string;
  readonly source: PassageSourceDto;
}

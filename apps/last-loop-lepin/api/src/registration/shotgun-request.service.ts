import { randomBytes, randomUUID } from 'node:crypto';
import {
  buildPaymentReference,
  PAYMENT_REFERENCE_CODE_LENGTH,
} from '@domain/payment-reference.core';
import { CAPTAIN_SLOT_INDEX } from '@domain/registration-limits.core';
import { selectWaitlistPosition } from '@domain/seat-allocation.core';
import { getAccountWithProfile } from '../auth/auth.service';
import {
  type EditionSettings,
  getEditionSettingsOfExistingEdition,
  isShotgunOpen,
} from '../edition/edition-settings.service';
import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import type { DatabaseExecutor } from '../database/client';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { DEFAULT_PAYMENT_METHOD } from './payment-method.core';
import {
  getAllocation,
  readEditionAllocation,
  refuseRegistration,
  readRefusalReason,
} from './registration-facts.service';
import {
  buildRequestTeam,
  selectRoleForKind,
  selectShotgunOpeningRefusal,
  selectShotgunRefusal,
} from './registration.core';
import { selectShotgunFailure } from './registration-failure.core';
import {
  didClaimParticipation,
  didClaimPaymentReference,
  didStartHolding,
  didTakeTeamSlot,
  insertShotgunRequest,
  insertTeam,
  runInOneTransaction,
} from './registration.repository';
import type { ShotgunRequestInput } from './registration.schema';
import { getMyRegistration } from './registration.service';
import {
  buildRequestOwnership,
  hashClaimToken,
  projectUnclaimedRequestView,
} from './shotgun-claim.core';
import type {
  RegistrationView,
  ShotgunRequestOwner,
  ShotgunRequestRecord,
  Team,
  UnclaimedRequestView,
} from './registration.types';

const PAYMENT_REFERENCE_ATTEMPTS = 8;
const CLAIM_TOKEN_BYTES = 32;

// @FollowsBlueprint named-domain-error
class PaymentReferenceTakenError extends Error {
  override readonly name = 'PaymentReferenceTakenError';
}

function buildShotgunRequest(
  id: string,
  owner: ShotgunRequestOwner,
  input: ShotgunRequestInput,
  teamId: string | null,
  reference: string | null,
  now: Date,
): ShotgunRequestRecord {
  return {
    id,
    editionSlug: input.editionSlug,
    ...buildRequestOwnership(owner, input.kind === 'relay' ? input.teamName : null, now),
    kind: input.kind,
    teamId,
    requestedAt: now,
    holdingSince: null,
    expiredAt: null,
    withdrawnAt: null,
    paymentMethod: DEFAULT_PAYMENT_METHOD,
    paymentReference: reference,
    paymentStatus: 'unpaid',
    transferDeclaredAt: null,
    paidAt: null,
    paidByAccountId: null,
    paidAmountCents: null,
    refundedAt: null,
    refundedByAccountId: null,
    runnerSlug: null,
  };
}

export async function insertTeamWithCaptain(executor: DatabaseExecutor, team: Team): Promise<void> {
  await insertTeam(executor, team);
  await didTakeTeamSlot(executor, {
    teamId: team.id,
    slotIndex: CAPTAIN_SLOT_INDEX,
    accountId: team.captainAccountId,
    joinedAt: team.createdAt,
  });
}

// @FollowsBlueprint service-orchestration
export async function didTakeAccountPlaceWithin(
  executor: DatabaseExecutor,
  accountId: string,
  request: Pick<ShotgunRequestRecord, 'id' | 'editionSlug' | 'kind'>,
  team: Team | null,
): Promise<boolean> {
  const isClaimed = await didClaimParticipation(executor, {
    editionSlug: request.editionSlug,
    accountId,
    role: selectRoleForKind(request.kind),
    shotgunRequestId: request.id,
    teamId: team?.id ?? null,
  });
  if (!isClaimed) return false;
  if (team !== null) await insertTeamWithCaptain(executor, team);
  return true;
}

export async function claimPaymentReferenceWithin(
  executor: DatabaseExecutor,
  reference: string,
  requestId: string,
): Promise<void> {
  if (!(await didClaimPaymentReference(executor, reference, requestId))) {
    throw new PaymentReferenceTakenError(reference);
  }
}

function drawPaymentReference(): string {
  return buildPaymentReference([...randomBytes(PAYMENT_REFERENCE_CODE_LENGTH)]);
}

// @FollowsBlueprint service-orchestration
export async function withFreshPaymentReference<Result>(
  writeUnderReference: (reference: string) => Promise<Result>,
): Promise<Result> {
  for (let attempt = 1; attempt < PAYMENT_REFERENCE_ATTEMPTS; attempt += 1) {
    try {
      return await writeUnderReference(drawPaymentReference());
    } catch (error) {
      if (!(error instanceof PaymentReferenceTakenError)) throw error;
    }
  }
  return writeUnderReference(drawPaymentReference());
}

async function insertAccountRequestUnderReference(
  accountId: string,
  input: ShotgunRequestInput,
  reference: string,
  now: Date,
): Promise<ShotgunRequestRecord> {
  const team = buildRequestTeam(input, randomUUID(), accountId, now);
  const owner = { kind: 'account', accountId } as const;
  const request = buildShotgunRequest(randomUUID(), owner, input, team?.id ?? null, reference, now);
  await runInOneTransaction(async (executor) => {
    if (!(await didTakeAccountPlaceWithin(executor, accountId, request, team))) {
      throw refuseRegistration('already-registered');
    }
    await claimPaymentReferenceWithin(executor, reference, request.id);
    await insertShotgunRequest(executor, request);
  });
  return request;
}

async function insertShotgunRequestOf(
  owner: ShotgunRequestOwner,
  input: ShotgunRequestInput,
  now: Date,
): Promise<ShotgunRequestRecord> {
  if (owner.kind === 'account') {
    return withFreshPaymentReference(async (reference) =>
      insertAccountRequestUnderReference(owner.accountId, input, reference, now),
    );
  }
  const request = buildShotgunRequest(randomUUID(), owner, input, null, null, now);
  await runInOneTransaction(async (executor) => insertShotgunRequest(executor, request));
  return request;
}

async function startHoldingWhenInsideSeats(
  request: ShotgunRequestRecord,
  settings: EditionSettings,
  now: Date,
): Promise<void> {
  const allocation = getAllocation(await readEditionAllocation(settings, now), request.id);
  if (allocation.status !== 'holding') return;
  await didStartHolding(request.id, request.requestedAt);
  addWideEventFields({ 'registration.seat_won': true });
}

async function placeShotgunRequest(
  owner: ShotgunRequestOwner,
  input: ShotgunRequestInput,
  settings: EditionSettings,
  now: Date,
): Promise<ShotgunRequestRecord> {
  const request = await insertShotgunRequestOf(owner, input, now);
  addWideEventFields({
    'registration.event': 'shotgun_request_created',
    'registration.kind': input.kind,
    'registration.owner': owner.kind,
    'registration.request_id': request.id,
  });
  await startHoldingWhenInsideSeats(request, settings, now);
  return request;
}

async function placeAccountShotgunRequest(
  accountId: string,
  input: ShotgunRequestInput,
  now: Date,
): Promise<RegistrationView> {
  const settings = await getEditionSettingsOfExistingEdition(input.editionSlug);
  const account = await getAccountWithProfile(accountId);
  const refusal = selectShotgunRefusal({
    isShotgunOpen: isShotgunOpen(settings, now),
    kind: input.kind,
    relaySeats: settings.relaySeats,
    requiresLicenceOrPps: settings.requiresLicenceOrPps,
    profile: account,
  });
  if (refusal !== null) throw refuseRegistration(refusal, settings.shotgunOpensAt);
  await placeShotgunRequest({ kind: 'account', accountId }, input, settings, now);
  return getMyRegistration(accountId, input.editionSlug, now);
}

async function projectUnclaimedRequest(
  request: ShotgunRequestRecord,
  settings: EditionSettings,
  claimToken: string,
  now: Date,
): Promise<UnclaimedRequestView> {
  const facts = await readEditionAllocation(settings, now);
  return projectUnclaimedRequestView({
    request,
    allocation: getAllocation(facts, request.id),
    waitlistPosition: selectWaitlistPosition(
      facts.requests,
      [...facts.allocationById.values()],
      request.id,
    ),
    claimToken,
  });
}

async function placeBrowserShotgunRequest(
  input: ShotgunRequestInput,
  now: Date,
): Promise<UnclaimedRequestView> {
  const settings = await getEditionSettingsOfExistingEdition(input.editionSlug);
  const refusal = selectShotgunOpeningRefusal({
    isShotgunOpen: isShotgunOpen(settings, now),
    kind: input.kind,
    relaySeats: settings.relaySeats,
  });
  if (refusal !== null) throw refuseRegistration(refusal, settings.shotgunOpensAt);
  const claimToken = randomBytes(CLAIM_TOKEN_BYTES).toString('base64url');
  const owner = { kind: 'browser', claimTokenSha256: hashClaimToken(claimToken) } as const;
  const request = await placeShotgunRequest(owner, input, settings, now);
  return projectUnclaimedRequest(request, settings, claimToken, now);
}

function reportShotgunFailure(error: unknown): void {
  const failure = selectShotgunFailure(readRefusalReason(error), isConflictAbort(error));
  if (failure !== null) reportTaggedFailure(failure);
}

async function reportingShotgunFailure<Result>(place: () => Promise<Result>): Promise<Result> {
  try {
    return await place();
  } catch (error) {
    reportShotgunFailure(error);
    throw error;
  }
}

// @FollowsBlueprint service-orchestration
export async function requestSeat(
  accountId: string,
  input: ShotgunRequestInput,
  now: Date,
): Promise<RegistrationView> {
  return reportingShotgunFailure(async () => placeAccountShotgunRequest(accountId, input, now));
}

// @FollowsBlueprint service-orchestration
export async function requestSeatWithoutAccount(
  input: ShotgunRequestInput,
  now: Date,
): Promise<UnclaimedRequestView> {
  return reportingShotgunFailure(async () => placeBrowserShotgunRequest(input, now));
}

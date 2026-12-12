import { randomBytes, randomUUID } from 'node:crypto';
import {
  buildPaymentReference,
  PAYMENT_REFERENCE_CODE_LENGTH,
} from '@domain/payment-reference.core';
import { CAPTAIN_SLOT_INDEX } from '@domain/registration-limits.core';
import { selectWaitlistPosition } from '@domain/seat-allocation.core';
import {
  type AccountProfile,
  type AccountWithProfile,
  getAccountWithProfile,
  replaceAccountProfile,
} from '../auth/auth.service';
import {
  type EditionSettings,
  getEditionSettings,
  getEditionSettingsOfExistingEdition,
  isShotgunOpen,
} from '../edition/edition-settings.service';
import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { DEFAULT_PAYMENT_METHOD } from './payment-method.core';
import {
  buildTeamViews,
  getAllocation,
  getRequestAmong,
  readEditionAllocation,
  readEditionFacts,
  refuseRegistration,
  readRefusalReason,
  withdrawRequest,
} from './registration-facts.service';
import { handOverFreedSeats } from './registration-sweep.service';
import {
  buildRequestTeam,
  projectRegistrationView,
  selectRoleForKind,
  selectShotgunRefusal,
} from './registration.core';
import { selectShotgunFailure } from './registration-failure.core';
import {
  didClaimParticipation,
  didClaimPaymentReference,
  didDeclareTransfer,
  didStartHolding,
  didTakeTeamSlot,
  findParticipantClaim,
  findShotgunRequest,
  findTeam,
  insertShotgunRequest,
  insertTeam,
  runInOneTransaction,
} from './registration.repository';
import type { ShotgunRequestInput } from './registration.schema';
import type { RegistrationView, ShotgunRequestRecord } from './registration.types';
import { CURRENT_WAIVER_VERSION } from './waiver-text.core';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export {
  answerRegistrationError,
  getPublicRegistrationSettings,
} from './registration-facts.service';
export { getTeamByCode, joinTeam } from './team.service';
export { acceptWaiver, getCurrentWaiver } from './waiver.service';

const PAYMENT_REFERENCE_ATTEMPTS = 8;

// @FollowsBlueprint named-domain-error
class PaymentReferenceTakenError extends Error {
  override readonly name = 'PaymentReferenceTakenError';
}

// @FollowsBlueprint service-read-model
export async function getMyProfile(accountId: string): Promise<AccountWithProfile> {
  return getAccountWithProfile(accountId);
}

export async function replaceMyProfile(
  accountId: string,
  profile: AccountProfile,
  now: Date,
): Promise<AccountWithProfile> {
  return replaceAccountProfile(accountId, profile, now);
}

function buildShotgunRequest(
  id: string,
  accountId: string,
  input: ShotgunRequestInput,
  teamId: string | null,
  reference: string,
  now: Date,
): ShotgunRequestRecord {
  return {
    id,
    editionSlug: input.editionSlug,
    accountId,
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

async function insertRequestUnderReference(
  accountId: string,
  input: ShotgunRequestInput,
  reference: string,
  now: Date,
): Promise<ShotgunRequestRecord> {
  const requestId = randomUUID();
  const team = buildRequestTeam(input, randomUUID(), accountId, now);
  const teamId = team?.id ?? null;
  const request = buildShotgunRequest(requestId, accountId, input, teamId, reference, now);
  await runInOneTransaction(async (executor) => {
    const isClaimed = await didClaimParticipation(executor, {
      editionSlug: input.editionSlug,
      accountId,
      role: selectRoleForKind(input.kind),
      shotgunRequestId: requestId,
      teamId,
    });
    if (!isClaimed) throw refuseRegistration('already-registered');
    if (!(await didClaimPaymentReference(executor, reference, requestId))) {
      throw new PaymentReferenceTakenError(reference);
    }
    if (team !== null) {
      await insertTeam(executor, team);
      await didTakeTeamSlot(executor, {
        teamId: team.id,
        slotIndex: CAPTAIN_SLOT_INDEX,
        accountId,
        joinedAt: now,
      });
    }
    await insertShotgunRequest(executor, request);
  });
  return request;
}

function drawPaymentReference(): string {
  return buildPaymentReference([...randomBytes(PAYMENT_REFERENCE_CODE_LENGTH)]);
}

async function insertRequestUnderFreshReference(
  accountId: string,
  input: ShotgunRequestInput,
  now: Date,
): Promise<ShotgunRequestRecord> {
  for (let attempt = 1; attempt < PAYMENT_REFERENCE_ATTEMPTS; attempt += 1) {
    try {
      return await insertRequestUnderReference(accountId, input, drawPaymentReference(), now);
    } catch (error) {
      if (!(error instanceof PaymentReferenceTakenError)) throw error;
    }
  }
  return insertRequestUnderReference(accountId, input, drawPaymentReference(), now);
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
  const request = await insertRequestUnderFreshReference(accountId, input, now);
  addWideEventFields({
    'registration.event': 'shotgun_request_created',
    'registration.kind': input.kind,
    'registration.request_id': request.id,
  });
  await startHoldingWhenInsideSeats(request, settings, now);
  return getMyRegistration(accountId, input.editionSlug, now);
}

function reportShotgunFailure(error: unknown): void {
  const failure = selectShotgunFailure(readRefusalReason(error), isConflictAbort(error));
  if (failure !== null) reportTaggedFailure(failure);
}

// @FollowsBlueprint service-orchestration
export async function requestSeat(
  accountId: string,
  input: ShotgunRequestInput,
  now: Date,
): Promise<RegistrationView> {
  try {
    return await placeShotgunRequest(accountId, input, now);
  } catch (error) {
    reportShotgunFailure(error);
    throw error;
  }
}

// @FollowsBlueprint service-read-model
export async function getMyRegistration(
  accountId: string,
  editionSlug: string,
  now: Date,
): Promise<RegistrationView> {
  const claim = await findParticipantClaim(editionSlug, accountId);
  if (claim === null) throw refuseRegistration('not-registered');
  const facts = await readEditionFacts(editionSlug, now);
  const request = getRequestAmong(facts.requests, claim.shotgunRequestId);
  const team = request.teamId === null ? null : await findTeam(request.teamId);
  const teamViews = await buildTeamViews(team === null ? [] : [team], [request], facts);
  return projectRegistrationView({
    request,
    role: claim.role,
    allocation: getAllocation(facts, request.id),
    settings: facts.settings,
    bib:
      request.runnerSlug === null ? null : (facts.bibByRunnerSlug.get(request.runnerSlug) ?? null),
    team: team === null ? null : (teamViews.get(team.id) ?? null),
    waiver: facts.waivers.find((waiver) => waiver.accountId === accountId) ?? null,
    currentWaiverVersion: CURRENT_WAIVER_VERSION,
    waitlistPosition: selectWaitlistPosition(
      facts.requests,
      [...facts.allocationById.values()],
      request.id,
    ),
  });
}

// @FollowsBlueprint service-read-model
export async function findMyRegistration(
  accountId: string,
  editionSlug: string,
  now: Date,
): Promise<RegistrationView | null> {
  if ((await findParticipantClaim(editionSlug, accountId)) === null) return null;
  return getMyRegistration(accountId, editionSlug, now);
}

async function getOwnedRequest(
  accountId: string,
  editionSlug: string,
): Promise<ShotgunRequestRecord> {
  const claim = await findParticipantClaim(editionSlug, accountId);
  if (claim === null) throw refuseRegistration('not-registered');
  const request = await findShotgunRequest(claim.shotgunRequestId);
  if (request === null) throw refuseRegistration('request-not-found');
  if (request.accountId !== accountId) throw refuseRegistration('not-request-owner');
  return request;
}

// @FollowsBlueprint service-orchestration
export async function declareTransferSent(
  accountId: string,
  editionSlug: string,
  now: Date,
): Promise<RegistrationView> {
  const request = await getOwnedRequest(accountId, editionSlug);
  const settings = await getEditionSettings(editionSlug);
  const allocation = getAllocation(await readEditionAllocation(settings, now), request.id);
  if (allocation.status !== 'holding') throw refuseRegistration('not-holding');
  await didDeclareTransfer(request.id, now);
  return getMyRegistration(accountId, editionSlug, now);
}

// @FollowsBlueprint service-orchestration
export async function withdrawMyRegistration(
  accountId: string,
  editionSlug: string,
  now: Date,
): Promise<RegistrationView> {
  const request = await getOwnedRequest(accountId, editionSlug);
  await withdrawRequest(request.id, now);
  await handOverFreedSeats(editionSlug, now);
  return getMyRegistration(accountId, editionSlug, now);
}

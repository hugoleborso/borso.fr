import { selectRunnerProfileGap } from '@domain/runner-profile.core';
import { selectWaitlistPosition } from '@domain/seat-allocation.core';
import {
  type AccountProfileChange,
  type AccountWithProfile,
  getAccountWithProfile,
  replaceAccountProfile,
} from '../auth/auth.service';
import { getEditionSettingsOfExistingEdition } from '../edition/edition-settings.service';
import { runInKeptEdition } from '../edition/edition.service';
import {
  buildTeamViews,
  type EditionFacts,
  getAllocation,
  getClaimedRequestAmong,
  readEditionAllocation,
  readEditionFacts,
  refuseRegistration,
  withdrawRequest,
} from './registration-facts.service';
import { handOverFreedSeats } from './registration-sweep.service';
import { projectRegistrationView } from './registration.core';
import {
  didDeclareTransfer,
  findParticipantClaim,
  findShotgunRequest,
  findTeam,
} from './registration.repository';
import type {
  ParticipantClaim,
  RegistrationView,
  ShotgunRequestRecord,
} from './registration.types';
import { hasClaimedRequest } from './shotgun-claim.core';
import { CURRENT_WAIVER_VERSION } from './waiver-text.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export {
  answerRegistrationError,
  getPublicRegistrationSettings,
} from './registration-facts.service';
export { getTeamByCode, joinTeam } from './team.service';
export { acceptWaiver, getCurrentWaiver } from './waiver.service';

// @FollowsBlueprint service-read-model
export async function getMyProfile(accountId: string): Promise<AccountWithProfile> {
  return getAccountWithProfile(accountId);
}

export async function replaceMyProfile(
  accountId: string,
  change: AccountProfileChange,
  now: Date,
): Promise<AccountWithProfile> {
  return replaceAccountProfile(accountId, change, now);
}

interface AccountPlace {
  readonly claim: ParticipantClaim;
  readonly facts: EditionFacts;
}

async function readAccountPlace(
  accountId: string,
  editionSlug: string,
  now: Date,
): Promise<AccountPlace> {
  const claim = await findParticipantClaim(editionSlug, accountId);
  if (claim === null) throw refuseRegistration('not-registered');
  const facts = await readEditionFacts(editionSlug, now);
  if (hasClaimedRequest(facts.requests, claim.shotgunRequestId)) return { claim, facts };
  const latest = await findParticipantClaim(editionSlug, accountId);
  const hasMovedSince = latest !== null && latest.shotgunRequestId !== claim.shotgunRequestId;
  return hasMovedSince ? readAccountPlace(accountId, editionSlug, now) : { claim, facts };
}

// @FollowsBlueprint service-read-model
export async function getMyRegistration(
  accountId: string,
  editionSlug: string,
  now: Date,
): Promise<RegistrationView> {
  const { claim, facts } = await readAccountPlace(accountId, editionSlug, now);
  const request = getClaimedRequestAmong(facts.requests, claim.shotgunRequestId);
  const team = request.teamId === null ? null : await findTeam(request.teamId);
  const teamViews = await buildTeamViews(team === null ? [] : [team], [request], facts);
  const allocation = getAllocation(facts, request.id);
  addWideEventFields({
    'registration.request_id': request.id,
    'registration.role': claim.role,
    'registration.status': allocation.status,
  });
  return projectRegistrationView({
    request,
    role: claim.role,
    allocation,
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
  const settings = await getEditionSettingsOfExistingEdition(editionSlug);
  const allocation = getAllocation(await readEditionAllocation(settings, now), request.id);
  if (allocation.status !== 'holding') throw refuseRegistration('not-holding');
  const profileRefusal = selectRunnerProfileGap(
    await getAccountWithProfile(accountId),
    settings.requiresLicenceOrPps,
  );
  if (profileRefusal !== null) throw refuseRegistration(profileRefusal);
  await runInKeptEdition(editionSlug, async (edition) =>
    didDeclareTransfer(edition, request.id, now),
  );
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

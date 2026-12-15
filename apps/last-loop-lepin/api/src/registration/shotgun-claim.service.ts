import { randomUUID } from 'node:crypto';
import type { DatabaseExecutor } from '../database/client';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { refuseRegistration } from './registration-facts.service';
import { handOverFreedSeats } from './registration-sweep.service';
import { selectRoleForKind } from './registration.core';
import {
  findShotgunRequestForUpdate,
  runInOneTransaction,
  updateShotgunRequest,
} from './registration.repository';
import { getMyRegistration } from './registration.service';
import { listHeldPlacesWithin, moveParticipantClaim } from './shotgun-claim.repository';
import {
  buildClaimTeam,
  hashClaimToken,
  isClaimedRequestKept,
  selectRequestClaimStep,
} from './shotgun-claim.core';
import { didTakeAccountPlaceWithin, insertTeamWithCaptain } from './shotgun-request.service';
import type { RegistrationView, ShotgunRequestRecord, Team } from './registration.types';

interface ClaimOutcome {
  readonly editionSlug: string;
  readonly hasWithdrawnAClick: boolean;
}

async function moveHeldPlaceToClaimedRequest(
  executor: DatabaseExecutor,
  accountId: string,
  request: ShotgunRequestRecord,
  team: Team | null,
  now: Date,
): Promise<void> {
  const heldPlaces = await listHeldPlacesWithin(executor, request.editionSlug, accountId);
  const isKept = isClaimedRequestKept(request, heldPlaces);
  if (!isKept) {
    await updateShotgunRequest(executor, request.id, {
      accountId,
      claimDeadline: null,
      withdrawnAt: now,
    });
    return;
  }
  await moveParticipantClaim(executor, {
    editionSlug: request.editionSlug,
    accountId,
    role: selectRoleForKind(request.kind),
    shotgunRequestId: request.id,
    teamId: team?.id ?? null,
  });
  if (team !== null) await insertTeamWithCaptain(executor, team);
  for (const held of heldPlaces) {
    await updateShotgunRequest(executor, held.request.id, { withdrawnAt: now });
  }
  await updateShotgunRequest(executor, request.id, {
    accountId,
    claimDeadline: null,
    teamId: team?.id ?? null,
  });
}

async function didWithdrawAClickWithin(
  executor: DatabaseExecutor,
  accountId: string,
  request: ShotgunRequestRecord,
  now: Date,
): Promise<boolean> {
  const team = buildClaimTeam(request, randomUUID(), accountId, now);
  const hasTakenAccountPlace = await didTakeAccountPlaceWithin(executor, accountId, request, team);
  if (hasTakenAccountPlace) {
    await updateShotgunRequest(executor, request.id, {
      accountId,
      claimDeadline: null,
      teamId: team?.id ?? null,
    });
    return false;
  }
  await moveHeldPlaceToClaimedRequest(executor, accountId, request, team, now);
  return true;
}

async function settleClaim(
  accountId: string,
  requestId: string,
  claimToken: string,
  now: Date,
): Promise<ClaimOutcome> {
  return runInOneTransaction(async (executor) => {
    const request = await findShotgunRequestForUpdate(executor, requestId);
    if (request === null) throw refuseRegistration('request-not-found');
    const step = selectRequestClaimStep(request, {
      accountId,
      claimTokenSha256: hashClaimToken(claimToken),
      now,
    });
    if (step.kind === 'refused') throw refuseRegistration(step.reason);
    const hasWithdrawnAClick =
      step.kind === 'claim' && (await didWithdrawAClickWithin(executor, accountId, request, now));
    return { editionSlug: request.editionSlug, hasWithdrawnAClick };
  });
}

// @FollowsBlueprint service-orchestration
export async function claimShotgunRequest(
  accountId: string,
  requestId: string,
  claimToken: string,
  now: Date,
): Promise<RegistrationView> {
  const outcome = await settleClaim(accountId, requestId, claimToken, now);
  addWideEventFields({
    'registration.event': 'shotgun_request_claimed',
    'registration.request_id': requestId,
    'registration.click_withdrawn': outcome.hasWithdrawnAClick,
  });
  if (outcome.hasWithdrawnAClick) await handOverFreedSeats(outcome.editionSlug, now);
  return getMyRegistration(accountId, outcome.editionSlug, now);
}

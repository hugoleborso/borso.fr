import { randomUUID } from 'node:crypto';
import { selectWaitlistPosition } from '@domain/seat-allocation.core';
import {
  getEditionSettings,
  getEditionSettingsOfExistingEdition,
} from '../edition/edition-settings.service';
import { type KeptEdition, runInKeptEdition } from '../edition/edition.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  type EditionAllocation,
  getAllocation,
  getRequestById,
  readEditionAllocation,
  refuseRegistration,
} from './registration-facts.service';
import { handOverFreedSeats } from './registration-sweep.service';
import { selectRoleForKind } from './registration.core';
import {
  didWithdrawOpenRequestWithin,
  findShotgunRequestForUpdate,
  updateShotgunRequest,
} from './registration.repository';
import { getMyRegistration } from './registration.service';
import { didMoveParticipantClaim, findHeldPlaceWithin } from './shotgun-claim.repository';
import {
  buildClaimTeam,
  hashClaimToken,
  isClaimedRequestKept,
  isPlaceEnded,
  listWithdrawnOnClaim,
  projectUnclaimedRequestView,
  selectReadableClicks,
  selectRequestClaimStep,
} from './shotgun-claim.core';
import {
  getHeldPlaceStatus,
  PlaceRaceError,
  refuseOnRace,
  releaseFormerPlaceWithin,
} from './former-place.service';
import { settleReferenceWithin, withFreshPaymentReference } from './payment-reference.service';
import { didTakeAccountPlaceWithin, insertTeamWithCaptain } from './shotgun-request.service';
import type { UnclaimedLookupInput } from './registration.schema';
import type {
  HeldPlace,
  RegistrationView,
  ShotgunRequestRecord,
  Team,
  UnclaimedRequestView,
} from './registration.types';

interface ClaimOutcome {
  readonly editionSlug: string;
  readonly hasWithdrawnAClick: boolean;
}

interface ClaimWrite {
  readonly edition: KeptEdition;
  readonly accountId: string;
  readonly request: ShotgunRequestRecord;
  readonly team: Team | null;
  readonly reference: string;
  readonly now: Date;
}

async function keepClaimedRequestWithin(
  write: ClaimWrite,
  formerPlace: HeldPlace | null,
): Promise<void> {
  const reference = await settleReferenceWithin(write.edition, {
    accountId: write.accountId,
    formerPlace,
    drawnReference: write.reference,
    requestId: write.request.id,
  });
  await updateShotgunRequest(write.edition, write.request.id, {
    accountId: write.accountId,
    claimDeadline: null,
    teamId: write.team?.id ?? null,
    paymentReference: reference,
  });
}

async function keepHeldPlaceWithin(write: ClaimWrite, held: HeldPlace): Promise<void> {
  refuseOnRace(
    await didMoveParticipantClaim(write.edition, held.claim, held.claim.shotgunRequestId),
  );
  refuseOnRace(
    await didWithdrawOpenRequestWithin(write.edition, write.request.id, {
      accountId: write.accountId,
      claimDeadline: null,
      withdrawnAt: write.now,
    }),
  );
}

async function moveHeldPlaceToClaimedRequest(
  write: ClaimWrite,
  held: HeldPlace,
  allocation: EditionAllocation,
): Promise<void> {
  const claim = {
    editionSlug: write.request.editionSlug,
    accountId: write.accountId,
    role: selectRoleForKind(write.request.kind),
    shotgunRequestId: write.request.id,
    teamId: write.team?.id ?? null,
  };
  refuseOnRace(await didMoveParticipantClaim(write.edition, claim, held.request.id));
  if (write.team !== null) await insertTeamWithCaptain(write.edition, write.team);
  const heldPlacement = {
    request: held.request,
    status: getHeldPlaceStatus(allocation, held),
  };
  for (const requestId of listWithdrawnOnClaim(heldPlacement)) {
    refuseOnRace(
      await didWithdrawOpenRequestWithin(write.edition, requestId, { withdrawnAt: write.now }),
    );
  }
  await keepClaimedRequestWithin(write, held);
  await releaseFormerPlaceWithin(write.edition, {
    request: held.request,
    accountId: write.accountId,
    hadEnded: isPlaceEnded(heldPlacement.status),
  });
}

async function settleHeldPlaceWithin(write: ClaimWrite): Promise<void> {
  const held = await findHeldPlaceWithin(
    write.edition.executor,
    write.request.editionSlug,
    write.accountId,
  );
  if (held === null) throw new PlaceRaceError('the participant claim vanished before the read');
  const settings = await getEditionSettings(write.request.editionSlug);
  const allocation = await readEditionAllocation(settings, write.now, write.edition.executor);
  const isKept = isClaimedRequestKept(
    { request: write.request, status: getAllocation(allocation, write.request.id).status },
    {
      request: held.request,
      status: getHeldPlaceStatus(allocation, held),
      role: held.claim.role,
    },
  );
  if (!isKept) {
    await keepHeldPlaceWithin(write, held);
    return;
  }
  await moveHeldPlaceToClaimedRequest(write, held, allocation);
}

async function didWithdrawAClickWithin(write: ClaimWrite): Promise<boolean> {
  const hasTakenAccountPlace = await didTakeAccountPlaceWithin(
    write.edition,
    write.accountId,
    write.request,
    write.team,
  );
  if (hasTakenAccountPlace) {
    await keepClaimedRequestWithin(write, null);
    return false;
  }
  await settleHeldPlaceWithin(write);
  return true;
}

async function settleClaim(
  accountId: string,
  requestId: string,
  claimToken: string,
  reference: string,
  now: Date,
): Promise<ClaimOutcome> {
  const { editionSlug } = await getRequestById(requestId);
  return runInKeptEdition(editionSlug, async (edition) => {
    const request = await findShotgunRequestForUpdate(edition.executor, requestId);
    if (request === null) throw refuseRegistration('request-not-found');
    const step = selectRequestClaimStep(request, {
      accountId,
      claimTokenSha256: hashClaimToken(claimToken),
      now,
    });
    if (step.kind === 'refused') throw refuseRegistration(step.reason);
    const team = buildClaimTeam(request, randomUUID(), accountId, now);
    const hasWithdrawnAClick =
      step.kind === 'claim' &&
      (await didWithdrawAClickWithin({ edition, accountId, request, team, reference, now }));
    return { editionSlug, hasWithdrawnAClick };
  });
}

// @FollowsBlueprint service-orchestration
export async function claimShotgunRequest(
  accountId: string,
  requestId: string,
  claimToken: string,
  now: Date,
): Promise<RegistrationView> {
  const outcome = await withFreshPaymentReference(async (reference) =>
    settleClaim(accountId, requestId, claimToken, reference, now),
  );
  addWideEventFields({
    'registration.event': 'shotgun_request_claimed',
    'registration.request_id': requestId,
    'registration.click_withdrawn': outcome.hasWithdrawnAClick,
  });
  if (outcome.hasWithdrawnAClick) await handOverFreedSeats(outcome.editionSlug, now);
  return getMyRegistration(accountId, outcome.editionSlug, now);
}

// @FollowsBlueprint service-read-model
export async function lookUpUnclaimedRequests(
  input: UnclaimedLookupInput,
  now: Date,
): Promise<readonly UnclaimedRequestView[]> {
  const settings = await getEditionSettingsOfExistingEdition(input.editionSlug);
  const facts = await readEditionAllocation(settings, now);
  const allocations = [...facts.allocationById.values()];
  addWideEventFields({ 'registration.clicks_looked_up': input.clicks.length });
  return selectReadableClicks(facts.requests, input.clicks).map(({ request, claimToken }) =>
    projectUnclaimedRequestView({
      request,
      allocation: getAllocation(facts, request.id),
      waitlistPosition: selectWaitlistPosition(facts.requests, allocations, request.id),
      claimToken,
    }),
  );
}

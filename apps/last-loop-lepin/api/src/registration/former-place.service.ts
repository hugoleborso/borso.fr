import type { SeatStatus } from '@domain/seat-allocation.core';
import type { EditionSettings } from '../edition/edition-settings.service';
import type { KeptEdition } from '../edition/edition.service';
import {
  type EditionAllocation,
  readEditionAllocation,
  refuseRegistration,
} from './registration-facts.service';
import { didClaimParticipation, updateShotgunRequest } from './registration.repository';
import { isPlaceEnded } from './shotgun-claim.core';
import {
  deleteTeamWithin,
  didDeleteMoneylessEndedRequestWithin,
  didMoveParticipantClaim,
  findHeldPlaceWithin,
  hasParticipantClaimOnForUpdate,
} from './shotgun-claim.repository';
import type { HeldPlace, ParticipantClaim, ShotgunRequestRecord } from './registration.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

const SERIALIZATION_FAILURE_CODE = '40001';

// @FollowsBlueprint named-domain-error
export class PlaceRaceError extends Error {
  override readonly name = 'PlaceRaceError';
  readonly code = SERIALIZATION_FAILURE_CODE;
}

export function refuseOnRace(hasWritten: boolean): void {
  if (!hasWritten) throw new PlaceRaceError('the place this write read moved before it');
}

export function getHeldPlaceStatus(allocation: EditionAllocation, held: HeldPlace): SeatStatus {
  const found = allocation.allocationById.get(held.request.id);
  if (found === undefined) throw new PlaceRaceError('the held place was deleted after its read');
  return found.status;
}

interface FormerPlace {
  readonly request: ShotgunRequestRecord;
  readonly accountId: string;
  readonly hadEnded: boolean;
}

async function dropTeamOfWithin(
  edition: KeptEdition,
  request: ShotgunRequestRecord,
): Promise<void> {
  if (request.teamId !== null) await deleteTeamWithin(edition, request.teamId);
}

// @FollowsBlueprint service-orchestration
export async function releaseFormerPlaceWithin(
  edition: KeptEdition,
  former: FormerPlace,
): Promise<void> {
  if (await hasParticipantClaimOnForUpdate(edition.executor, former.request.id)) return;
  if (!former.hadEnded) {
    await updateShotgunRequest(edition, former.request.id, {
      teamId: null,
      paymentReference: null,
    });
    await dropTeamOfWithin(edition, former.request);
    return;
  }
  const isDeleted = await didDeleteMoneylessEndedRequestWithin(
    edition,
    former.request.id,
    former.accountId,
  );
  if (isDeleted) await dropTeamOfWithin(edition, former.request);
}

async function takeEndedPlaceWithin(
  edition: KeptEdition,
  claim: ParticipantClaim,
  settings: EditionSettings,
  now: Date,
): Promise<HeldPlace> {
  const held = await findHeldPlaceWithin(edition.executor, claim.editionSlug, claim.accountId);
  if (held === null) throw new PlaceRaceError('the participant claim vanished before the read');
  const allocation = await readEditionAllocation(settings, now, edition.executor);
  if (!isPlaceEnded(getHeldPlaceStatus(allocation, held))) {
    throw refuseRegistration('already-registered');
  }
  refuseOnRace(await didMoveParticipantClaim(edition, claim, held.request.id));
  addWideEventFields({ 'registration.replaced_request_id': held.request.id });
  return held;
}

// @FollowsBlueprint service-orchestration
export async function claimAccountPlaceWithin(
  edition: KeptEdition,
  claim: ParticipantClaim,
  settings: EditionSettings,
  now: Date,
): Promise<HeldPlace | null> {
  if (await didClaimParticipation(edition, claim)) return null;
  return takeEndedPlaceWithin(edition, claim, settings, now);
}

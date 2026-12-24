import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { randomUUID } from 'node:crypto';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';
import { getPortraitKey } from '../members/members.service';
import { buildPhotoKey, isPhotoKeyOf } from './photo-key.core';
import { resolvePhotoStore } from './photo-store.setup';
import type { PhotoOwnership } from './photo.types';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

const ADDRESS_LIFETIME_SECONDS = 300;

export interface PhotoUploadRequest extends PhotoOwnership {
  readonly contentLength: number;
  readonly now: Date;
}

export interface PhotoUpload {
  readonly uploadUrl: string;
  readonly objectKey: string;
}

export interface PhotoUse extends PhotoOwnership {
  readonly objectKey: string;
}

// @FollowsBlueprint service-clock-injected
export async function mintPhotoUpload(request: PhotoUploadRequest): Promise<PhotoUpload> {
  addWideEventFields({ 'photo.purpose': request.purpose, 'photo.bytes': request.contentLength });
  assertCompetitionIsOpen(request.now);
  const objectKey = buildPhotoKey(request, randomUUID());
  const uploadUrl = await resolvePhotoStore().presignUpload({
    objectKey,
    contentLength: request.contentLength,
    expiresInSeconds: ADDRESS_LIFETIME_SECONDS,
  });
  return { uploadUrl, objectKey };
}

export async function assertPhotoCanBeUsed(use: PhotoUse): Promise<void> {
  addWideEventFields({ 'photo.purpose': use.purpose });
  if (!isPhotoKeyOf(use.objectKey, use)) throw new CompetitionRefusalError('photo-not-owned');
  const isStored = await resolvePhotoStore().isStored(use.objectKey);
  if (!isStored) throw new CompetitionRefusalError('photo-not-found');
}

export async function mintPhotoReadAddress(objectKey: string): Promise<string> {
  return await resolvePhotoStore().presignRead({
    objectKey,
    expiresInSeconds: ADDRESS_LIFETIME_SECONDS,
  });
}

export async function mintPortraitAddress(memberId: string): Promise<string> {
  addWideEventFields({ 'photo.purpose': 'portrait', 'photo.member_id': memberId });
  return await mintPhotoReadAddress(await getPortraitKey(memberId));
}

import type { PhotoOwnership, PhotoPurpose } from './photo.types';

const FOLDER_BY_PURPOSE = {
  proof: 'proofs',
  portrait: 'portraits',
} as const satisfies Readonly<Record<PhotoPurpose, string>>;

const PHOTO_KEY = /^(?:proofs|portraits)\/[\w-]+\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}\.jpg$/u;
const EXTENSION = '.jpg';
const VERSION_LENGTH = 36;

function buildOwnerFolder(ownership: PhotoOwnership): string {
  return `${FOLDER_BY_PURPOSE[ownership.purpose]}/${ownership.memberId}`;
}

export function buildPhotoKey(ownership: PhotoOwnership, randomId: string): string {
  return `${buildOwnerFolder(ownership)}/${randomId}${EXTENSION}`;
}

export function isPhotoKey(objectKey: string): boolean {
  return PHOTO_KEY.test(objectKey);
}

// @FollowsBlueprint core-decision
export function isPhotoKeyOf(objectKey: string, ownership: PhotoOwnership): boolean {
  return isPhotoKey(objectKey) && objectKey.startsWith(`${buildOwnerFolder(ownership)}/`);
}

export function selectPhotoVersion(photoKey: string | null): string | null {
  return photoKey?.slice(-VERSION_LENGTH - EXTENSION.length, -EXTENSION.length) ?? null;
}

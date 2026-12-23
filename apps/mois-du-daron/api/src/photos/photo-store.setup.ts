import type { PhotoStore } from './photo.types';
import { readPhotosBucket } from './photos.environment';
import { openS3PhotoStore } from './s3-photo-store.adapter';

interface PhotoStoreHolder {
  chosen: PhotoStore | null;
  fromEnvironment: PhotoStore | null;
}

const holder: PhotoStoreHolder = { chosen: null, fromEnvironment: null };

export function usePhotoStore(store: PhotoStore): void {
  holder.chosen = store;
}

function openStoreFromEnvironment(): PhotoStore {
  const bucket = readPhotosBucket();
  if (bucket === null) throw new Error('PHOTOS_BUCKET is not set');
  return openS3PhotoStore(bucket);
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export function resolvePhotoStore(): PhotoStore {
  if (holder.chosen !== null) return holder.chosen;
  holder.fromEnvironment ??= openStoreFromEnvironment();
  return holder.fromEnvironment;
}

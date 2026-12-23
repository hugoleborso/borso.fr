import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { isUploadAsSigned } from './local-upload.core';
import { isPhotoKey } from './photo-key.core';
import type { LocalPhotoStore } from './photo.types';

export const LOCAL_PHOTOS_PATH = '/api/__local-photos';
export const DEVELOPMENT_PHOTOS_FOLDER = join(tmpdir(), 'mois-des-darons-photos');

async function isReadable(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

// @FollowsBlueprint adapter-external-service
export function openLocalPhotoStore(folder: string): LocalPhotoStore {
  const isStored = async (objectKey: string): Promise<boolean> =>
    isPhotoKey(objectKey) && (await isReadable(join(folder, objectKey)));
  const save = async (objectKey: string, bytes: Uint8Array): Promise<void> => {
    const path = join(folder, objectKey);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes);
  };
  return {
    isStored,
    save,
    presignUpload: async ({ objectKey, contentLength }) =>
      await Promise.resolve(`${LOCAL_PHOTOS_PATH}/${objectKey}?length=${contentLength}`),
    presignRead: async ({ objectKey }) =>
      await Promise.resolve(`${LOCAL_PHOTOS_PATH}/${objectKey}`),
    write: async (upload) => {
      const isAccepted = isUploadAsSigned(upload);
      if (!isAccepted) return 'refused';
      await save(upload.objectKey, upload.bytes);
      return 'stored';
    },
    read: async (objectKey) => {
      const isKnown = await isStored(objectKey);
      if (!isKnown) return null;
      return new Uint8Array(await readFile(join(folder, objectKey)));
    },
  };
}

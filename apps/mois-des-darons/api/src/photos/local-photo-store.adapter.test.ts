/**
 * @vitest-environment node
 */

import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openLocalPhotoStore } from './local-photo-store.adapter';
import type { LocalUpload } from './photo.types';

const OBJECT_KEY = 'proofs/member-1/0b9a3c52-6f0e-4d3e-9a57-0c1d2e3f4a5b.jpg';
const UPLOAD: LocalUpload = {
  objectKey: OBJECT_KEY,
  signedLength: 3,
  contentType: 'image/jpeg',
  bytes: new Uint8Array([1, 2, 3]),
};

const createdFolders = new Array<string>();

async function createFolder(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), 'mois-des-darons-photos-'));
  createdFolders.push(folder);
  return folder;
}

// @FollowsBlueprint test-node-adapter
describe('openLocalPhotoStore', () => {
  afterEach(async () => {
    for (const folder of createdFolders.splice(0)) await rm(folder, { recursive: true });
  });

  it('gives addresses on the API that serves the folder', async () => {
    const store = openLocalPhotoStore(await createFolder());
    const request = { objectKey: OBJECT_KEY, contentLength: 3, expiresInSeconds: 60 };
    expect(await store.presignUpload(request)).toBe(`/api/__local-photos/${OBJECT_KEY}?length=3`);
    expect(await store.presignRead(request)).toBe(`/api/__local-photos/${OBJECT_KEY}`);
  });

  it('keeps what was uploaded', async () => {
    const store = openLocalPhotoStore(await createFolder());
    expect(await store.isStored(OBJECT_KEY)).toBe(false);
    expect(await store.read(OBJECT_KEY)).toBeNull();
    expect(await store.write(UPLOAD)).toBe('stored');
    expect(await store.isStored(OBJECT_KEY)).toBe(true);
    expect(await store.read(OBJECT_KEY)).toEqual(new Uint8Array([1, 2, 3]));
  });

  it('saves a photo the API holds itself', async () => {
    const store = openLocalPhotoStore(await createFolder());
    await store.save(OBJECT_KEY, new Uint8Array([4, 5]));
    expect(await store.read(OBJECT_KEY)).toEqual(new Uint8Array([4, 5]));
  });

  it('refuses another size or another type than the signed ones, as S3 does', async () => {
    const store = openLocalPhotoStore(await createFolder());
    expect(await store.write({ ...UPLOAD, signedLength: 4 })).toBe('refused');
    expect(await store.write({ ...UPLOAD, contentType: 'image/png' })).toBe('refused');
    expect(await store.isStored(OBJECT_KEY)).toBe(false);
  });

  it('never leaves its folder', async () => {
    const folder = await createFolder();
    const outside = 'proofs/../secret.jpg';
    await writeFile(join(folder, 'secret.jpg'), 'secret');
    const store = openLocalPhotoStore(join(folder, 'photos'));
    expect(await store.write({ ...UPLOAD, objectKey: outside })).toBe('refused');
    expect(await openLocalPhotoStore(folder).read(outside)).toBeNull();
  });
});

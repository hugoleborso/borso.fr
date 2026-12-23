import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Hono } from 'hono';
import { z } from 'zod';
import { createApp } from '@api/app';
import { LOCAL_PHOTOS_PATH, openLocalPhotoStore } from '@api/photos/local-photo-store.adapter';
import { buildLocalPhotosRouter } from '@api/photos/local-photos.controller';
import type { PhotoPurpose } from '@api/photos/photo.types';
import { usePhotoStore } from '@api/photos/photo-store.setup';
import type { Browser } from './account-utils';

export const PHOTO_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xd9]);

const uploadSchema = z.strictObject({ uploadUrl: z.string(), objectKey: z.string() });

// @FollowsBlueprint test-fixtures-reading-through-a-schema
export function createAppWithLocalPhotos(): Hono {
  const store = openLocalPhotoStore(mkdtempSync(join(tmpdir(), 'mois-des-darons-photos-')));
  usePhotoStore(store);
  const app = createApp();
  app.route(LOCAL_PHOTOS_PATH, buildLocalPhotosRouter(store));
  return app;
}

export async function signPhoto(browser: Browser, purpose: PhotoPurpose) {
  const response = await browser.request('POST', '/api/photos/sign', {
    purpose,
    contentLength: PHOTO_BYTES.byteLength,
  });
  const body: unknown = await response.json();
  return uploadSchema.parse(body);
}

export async function uploadPhoto(
  app: Hono,
  browser: Browser,
  purpose: PhotoPurpose,
): Promise<string> {
  const { uploadUrl, objectKey } = await signPhoto(browser, purpose);
  const response = await app.request(uploadUrl, {
    method: 'PUT',
    headers: { 'content-type': 'image/jpeg' },
    body: PHOTO_BYTES,
  });
  if (!response.ok) throw new Error(`the photo store answered ${response.status}`);
  return objectKey;
}

/** @Feature photos */

import { useMutation } from '@borso/shared/query-cache/row-mutation';
import type { InferRequestType } from 'hono/client';
import { api, refuseUnlessAccepted } from '../api.client';
import { hasSentPhotoToSignedAddress } from '../object-upload.adapter';
import { encodePhoto } from '../photo-encoding.adapter';

const signRoute = api.api.photos.sign.$post;

interface PhotoUpload {
  readonly file: File;
  readonly purpose: InferRequestType<typeof signRoute>['json']['purpose'];
}

export async function uploadPhoto({
  file,
  purpose,
}: PhotoUpload): Promise<{ readonly objectKey: string }> {
  const photo = await encodePhoto(file);
  const response = await signRoute({ json: { purpose, contentLength: photo.size } });
  await refuseUnlessAccepted(response);
  const { uploadUrl, objectKey } = await response.json();
  const isSent = await hasSentPhotoToSignedAddress(uploadUrl, photo);
  if (!isSent) throw new Error('the photo store refused the upload');
  return { objectKey };
}

// @FollowsBlueprint query-uncached-mutation
export function useUploadPhoto() {
  return useMutation({ mutationFn: uploadPhoto });
}

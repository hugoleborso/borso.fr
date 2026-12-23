import { isPhotoKey } from './photo-key.core';
import { type LocalUpload, PHOTO_CONTENT_TYPE } from './photo.types';

// @FollowsBlueprint core-decision
export function isUploadAsSigned(upload: LocalUpload): boolean {
  return (
    isPhotoKey(upload.objectKey) &&
    upload.contentType === PHOTO_CONTENT_TYPE &&
    upload.bytes.byteLength === upload.signedLength
  );
}

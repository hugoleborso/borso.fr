/** @DependsOnExternal aws-s3 */

// @FollowsBlueprint adapter-direct-upload
export async function hasSentPhotoToSignedAddress(
  uploadAddress: string,
  photo: Blob,
): Promise<boolean> {
  const response = await fetch(uploadAddress, {
    method: 'PUT',
    body: photo,
    headers: { 'content-type': photo.type },
  });
  return response.ok;
}

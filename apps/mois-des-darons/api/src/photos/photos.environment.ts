// @FollowsBlueprint environment-reader
export function readPhotosBucket(): string | null {
  const bucket = process.env.PHOTOS_BUCKET;
  return bucket === undefined || bucket === '' ? null : bucket;
}

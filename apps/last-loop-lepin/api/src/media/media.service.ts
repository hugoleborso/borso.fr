import { createPresignedUpload, type PresignedUpload } from './media.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';

// @FollowsBlueprint service-facade-reexport
export { MediaConfigError, MediaContentTypeError } from './media.adapter';

export interface PresignAdminInput {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly contentType: string;
}

export async function presignRunnerPhotoUpload(
  input: PresignAdminInput,
  now: Date,
): Promise<PresignedUpload> {
  addWideEventFields({
    'edition.slug': input.editionSlug,
    'media.content_type': input.contentType,
  });
  return createPresignedUpload(input, now);
}

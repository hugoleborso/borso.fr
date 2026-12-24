import type { Declaration } from '../../lib/queries/successes.queries';

type DeclarationValues = Pick<Declaration, 'photo' | 'isProofAdminsOnly'>;

// @FollowsBlueprint core-form-schema
export const EMPTY_DECLARATION_VALUES: DeclarationValues = {
  photo: null,
  isProofAdminsOnly: false,
};

export function changePhoto(values: DeclarationValues, photo: File | null): DeclarationValues {
  return { photo, isProofAdminsOnly: photo !== null && values.isProofAdminsOnly };
}

type SubmitLook = 'ready' | 'sending' | 'failed';

export function selectSubmitLook(isPending: boolean, failure: unknown): SubmitLook {
  if (isPending) return 'sending';
  return failure === null ? 'ready' : 'failed';
}

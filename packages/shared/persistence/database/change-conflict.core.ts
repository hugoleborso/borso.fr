export const CHANGE_CONFLICT = 'change-conflict';

// @FollowsBlueprint named-domain-error
export class ChangeConflictError extends Error {
  override readonly name = 'ChangeConflictError';

  constructor(readonly fields: readonly string[]) {
    super(CHANGE_CONFLICT);
  }
}

export function readChangeConflict(
  error: unknown,
): { readonly error: typeof CHANGE_CONFLICT; readonly fields: readonly string[] } | null {
  return error instanceof ChangeConflictError
    ? { error: CHANGE_CONFLICT, fields: error.fields }
    : null;
}

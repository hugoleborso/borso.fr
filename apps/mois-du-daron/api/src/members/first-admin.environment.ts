export type FirstAdminSetting =
  | { readonly kind: 'pseudo'; readonly pseudo: string }
  | { readonly kind: 'parameter'; readonly parameterName: string }
  | { readonly kind: 'none' };

function readOptional(value: string | undefined): string | null {
  return value === undefined || value === '' ? null : value;
}

// @FollowsBlueprint environment-reader
export function readFirstAdminSetting(): FirstAdminSetting {
  const parameterName = readOptional(process.env.FIRST_ADMIN_PARAMETER);
  if (parameterName !== null) return { kind: 'parameter', parameterName };
  const pseudo = readOptional(process.env.FIRST_ADMIN_PSEUDO);
  return pseudo === null ? { kind: 'none' } : { kind: 'pseudo', pseudo };
}

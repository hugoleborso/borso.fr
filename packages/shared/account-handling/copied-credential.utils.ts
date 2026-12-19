export const COPIED_ID_PREFIX = 'copied:';

// @FollowsBlueprint utils-pure-module
export function isCopiedPasskey(passkey: { readonly aaguid: string | null | undefined }): boolean {
  return passkey.aaguid === null || passkey.aaguid === undefined;
}

export function isCopiedAccount(account: { readonly id: string }): boolean {
  return account.id.startsWith(COPIED_ID_PREFIX);
}

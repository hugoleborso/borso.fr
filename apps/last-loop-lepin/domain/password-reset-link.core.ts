const ACCOUNT_PAGE_PATH = '/compte';

const RESET_PARAMETER = 'reset';

// @FollowsBlueprint core-serializer
export function buildPasswordResetLink(token: string, siteOrigin: string): string {
  const link = new URL(ACCOUNT_PAGE_PATH, siteOrigin);
  link.searchParams.set(RESET_PARAMETER, token);
  return link.toString();
}

export function readPasswordResetToken(search: string): string | null {
  const token = new URLSearchParams(search).get(RESET_PARAMETER);
  return token === '' ? null : token;
}

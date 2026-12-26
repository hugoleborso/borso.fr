const AUTHORIZE_PATH = '/authorize';
const PLAYLIST_SCOPE = 'playlist-modify-public';
const BAND_PATH = '/band';
const RETURN_PARAMETER = 'spotify';
const ALWAYS_ASK_WHICH_ACCOUNT = { show_dialog: 'true' };
const DECLINED_ERROR = 'access_denied';

export interface AuthorizeAddressParts {
  readonly accountsOrigin: string;
  readonly clientId: string;
  readonly redirectUri: string;
  readonly state: string;
}

/**
 * @FollowsBlueprint core-decision
 * @DependsOnExternal spotify
 */
export function buildAuthorizeAddress(parts: AuthorizeAddressParts): string {
  const address = new URL(`${parts.accountsOrigin}${AUTHORIZE_PATH}`);
  address.search = new URLSearchParams({
    response_type: 'code',
    client_id: parts.clientId,
    scope: PLAYLIST_SCOPE,
    redirect_uri: parts.redirectUri,
    state: parts.state,
    ...ALWAYS_ASK_WHICH_ACCOUNT,
  }).toString();
  return address.toString();
}

export type AuthorizationOutcome = 'connected' | 'declined' | 'failed';

export function buildBandAddress(siteOrigin: string, outcome: AuthorizationOutcome): string {
  const address = new URL(BAND_PATH, siteOrigin);
  address.searchParams.set(RETURN_PARAMETER, outcome);
  return address.toString();
}

export type SpotifyReturn =
  | { readonly state: string; readonly code: string }
  | { readonly state: string; readonly error: string };

export type SpotifyReturnDecision =
  | { readonly kind: 'approved'; readonly code: string }
  | { readonly kind: 'declined' }
  | { readonly kind: 'failed' };

// @FollowsBlueprint core-decision
export function selectReturnDecision(spotifyReturn: SpotifyReturn): SpotifyReturnDecision {
  if ('code' in spotifyReturn) return { kind: 'approved', code: spotifyReturn.code };
  return { kind: spotifyReturn.error === DECLINED_ERROR ? 'declined' : 'failed' };
}

import { readRelyingParty } from '../auth/auth.environment';

const REDIRECT_URI_VARIABLE = 'SPOTIFY_REDIRECT_URI';
const ACCOUNTS_ORIGIN_VARIABLE = 'SPOTIFY_ACCOUNTS_ORIGIN';
const API_ORIGIN_VARIABLE = 'SPOTIFY_API_ORIGIN';
const SPOTIFY_ACCOUNTS_ORIGIN = 'https://accounts.spotify.com';
const SPOTIFY_API_ORIGIN = 'https://api.spotify.com';

function readPresent(variableName: string): string | null {
  const value = process.env[variableName];
  return value === undefined || value.length === 0 ? null : value;
}

// @FollowsBlueprint environment-reader
export function readSpotifyRedirectUri(): string | null {
  return readPresent(REDIRECT_URI_VARIABLE);
}

export function readSpotifyAccountsOrigin(): string {
  return readPresent(ACCOUNTS_ORIGIN_VARIABLE) ?? SPOTIFY_ACCOUNTS_ORIGIN;
}

export function readSpotifyApiOrigin(): string {
  return readPresent(API_ORIGIN_VARIABLE) ?? SPOTIFY_API_ORIGIN;
}

export function readSiteOrigin(): string {
  return readRelyingParty().origin;
}

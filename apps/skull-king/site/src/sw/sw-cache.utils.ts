import { CARD_IMAGES } from '../lib/card-faces.core';

const FINGERPRINTED_ASSET_PREFIXES = ['/assets/', '/icons/', '/fonts/'] as const;

export const SHELL_FONTS = [
  '/fonts/inter-latin-5.3.1.woff2',
  '/fonts/pirata-one-latin-5.3.1.woff2',
] as const;

export const SHELL_PATHS = ['/', '/index.html', '/manifest.webmanifest'] as const;

const LIVE_API_PREFIX = '/api/';

const NAVIGATION_MODE = 'navigate';
const READ_METHOD = 'GET';

// @FollowsBlueprint utils-what-a-live-game-may-never-serve-from-a-cache
function isShellPath(pathname: string): boolean {
  return SHELL_PATHS.some((shellPath) => shellPath === pathname);
}

function isFingerprintedAssetPath(pathname: string): boolean {
  return FINGERPRINTED_ASSET_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

function isCardImagePath(pathname: string): boolean {
  return CARD_IMAGES.includes(pathname);
}

function isLiveGamePath(pathname: string): boolean {
  return pathname.startsWith(LIVE_API_PREFIX);
}

function isShellRequest(requestMode: string, pathname: string): boolean {
  return requestMode === NAVIGATION_MODE || isShellPath(pathname);
}

export interface FetchFacts {
  readonly method: string;
  readonly mode: string;
  readonly url: string;
  readonly siteOrigin: string;
}

export type FetchStrategy = 'leave-to-browser' | 'network-first' | 'cache-first';

// @FollowsBlueprint utils-what-a-live-game-may-never-serve-from-a-cache
export function selectFetchStrategy(facts: FetchFacts): FetchStrategy {
  const { origin, pathname } = new URL(facts.url);
  if (facts.method !== READ_METHOD || origin !== facts.siteOrigin) return 'leave-to-browser';
  if (isLiveGamePath(pathname)) return 'leave-to-browser';
  if (isShellRequest(facts.mode, pathname)) return 'network-first';
  const isKeptAsset = isFingerprintedAssetPath(pathname) || isCardImagePath(pathname);
  return isKeptAsset ? 'cache-first' : 'leave-to-browser';
}

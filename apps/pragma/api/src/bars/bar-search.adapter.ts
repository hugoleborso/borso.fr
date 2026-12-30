/**
 * @DependsOnExternal openstreetmap-nominatim
 */

import {
  type BarSearchCacheEntry,
  type BarSearchHit,
  expiredBarSearchCacheKeys,
  mapNominatimToBarSearchHits,
} from './bar-search.core';
import { computeRateWaitMs } from '../helpers/rate-slot/rate-slot.utils';
import { addWideEventFields, measureOutboundCall } from '@borso/shared/observability/wide-event';

const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org/search';
const NOMINATIM_USER_AGENT = 'Pragma/1.0 (https://pragma-music.fr)';
const SEARCH_CACHE_TTL_MS = 3_600_000;
const SEARCH_MIN_INTERVAL_MS = 1_000;
const SEARCH_RESULT_LIMIT = 10;

export type PlacesFetcher = (url: string, init: RequestInit) => Promise<Response>;

export interface BarSearchState {
  readonly cache: Map<string, BarSearchCacheEntry>;
  lastCallAt: number;
}

const barSearchState: BarSearchState = { cache: new Map(), lastCallAt: 0 };

export type BarSearchOutcome =
  | { readonly kind: 'ok'; readonly hits: BarSearchHit[] }
  | { readonly kind: 'unavailable' };

export interface SearchPlacesOptions {
  readonly fetcher?: PlacesFetcher;
  readonly now?: () => number;
  readonly state?: BarSearchState;
}

function evictExpired(state: BarSearchState, nowMillis: number): void {
  for (const cacheKey of expiredBarSearchCacheKeys(state.cache, nowMillis)) {
    state.cache.delete(cacheKey);
  }
}

async function waitForRateSlot(state: BarSearchState, now: () => number): Promise<void> {
  const waitMs = computeRateWaitMs({
    lastCallAt: state.lastCallAt,
    nowMillis: now(),
    minimumIntervalMs: SEARCH_MIN_INTERVAL_MS,
  });
  if (waitMs === 0) return;
  await new Promise<void>((resolve) => {
    setTimeout(resolve, waitMs);
  });
}

function buildSearchUrl(query: string): string {
  const parameters = new URLSearchParams({
    q: query,
    format: 'jsonv2',
    addressdetails: '1',
    extratags: '1',
    namedetails: '0',
    limit: String(SEARCH_RESULT_LIMIT),
  });
  return `${NOMINATIM_BASE_URL}?${parameters.toString()}`;
}

// @FollowsBlueprint adapter-rate-limited-fetch
export async function searchPlacesForBars(
  query: string,
  options: SearchPlacesOptions = {},
): Promise<BarSearchOutcome> {
  const trimmed = query.trim();
  if (trimmed.length === 0) return { kind: 'ok', hits: [] };
  const state = options.state ?? barSearchState;
  const now = options.now ?? Date.now;
  const fetcher = options.fetcher ?? fetch;
  const cacheKey = trimmed.toLowerCase();
  evictExpired(state, now());
  const cached = state.cache.get(cacheKey);
  if (cached !== undefined) return { kind: 'ok', hits: [...cached.value] };
  await waitForRateSlot(state, now);
  state.lastCallAt = now();
  const response = await measureOutboundCall(
    'nominatim',
    async () =>
      await fetcher(buildSearchUrl(trimmed), {
        headers: { 'User-Agent': NOMINATIM_USER_AGENT, Accept: 'application/json' },
      }),
  );
  addWideEventFields({ 'nominatim.status_code': response.status });
  if (!response.ok) return { kind: 'unavailable' };
  const nominatimBody: unknown = await response.json();
  const hits = mapNominatimToBarSearchHits(nominatimBody);
  state.cache.set(cacheKey, { value: [...hits], expiresAt: now() + SEARCH_CACHE_TTL_MS });
  return { kind: 'ok', hits: [...hits] };
}

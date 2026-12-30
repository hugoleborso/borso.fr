/** @Feature auth */

export type SessionGateState = 'sign-in-required' | 'opening' | 'opening-failed' | 'granted';

export type OpeningWait = 'band-data' | 'reading' | 'failed' | 'not-started';

export type BandOpening = 'stopped' | 'starting' | 'started';

export type OpeningOverlay = 'restoring' | 'opening' | 'opening-failed' | 'leaving';

export type ConnectionNote = 'online' | 'offline';

export const AUTH_QUERY_ROOT = 'auth';

export const OPENING_EXIT_ANIMATION = 'downbeat-exit';

export interface CachedQuery {
  readonly queryKey: readonly unknown[];
  readonly state: {
    readonly status: 'pending' | 'error' | 'success';
    readonly fetchStatus: 'fetching' | 'paused' | 'idle';
    readonly data: unknown;
  };
}

export function isBandDataQuery(queryKey: readonly unknown[]): boolean {
  return queryKey[0] !== AUTH_QUERY_ROOT;
}

function hasBandData(query: CachedQuery): boolean {
  return isBandDataQuery(query.queryKey) && query.state.data !== undefined;
}

function isFetching(query: CachedQuery): boolean {
  return query.state.fetchStatus === 'fetching';
}

function hasGivenUp(query: CachedQuery): boolean {
  return query.state.status === 'error' || query.state.fetchStatus === 'paused';
}

// @FollowsBlueprint core-view-intent
export function selectOpeningWait(queries: readonly CachedQuery[]): OpeningWait {
  if (queries.some(hasBandData)) return 'band-data';
  if (queries.some(isFetching)) return 'reading';
  if (queries.some(hasGivenUp)) return 'failed';
  return 'not-started';
}

const GATE_STATE_BY_OPENING_WAIT = {
  'band-data': 'granted',
  reading: 'opening',
  'not-started': 'opening',
  failed: 'opening-failed',
} as const satisfies Readonly<Record<OpeningWait, SessionGateState>>;

// @FollowsBlueprint core-view-intent
export function selectSessionGateState(
  hasMarker: boolean,
  isProbeAuthenticated: boolean | undefined,
  openingWait: OpeningWait,
  bandOpening: BandOpening,
): SessionGateState {
  if (!hasMarker || isProbeAuthenticated === false) return 'sign-in-required';
  const gateState = GATE_STATE_BY_OPENING_WAIT[openingWait];
  return gateState === 'granted' && bandOpening !== 'started' ? 'opening' : gateState;
}

function isReopening(openingWait: OpeningWait, bandOpening: BandOpening): boolean {
  return openingWait === 'band-data' && bandOpening === 'starting';
}

export interface OpeningOverlayFacts {
  readonly gateState: SessionGateState;
  readonly isRestoring: boolean;
  readonly openingWait: OpeningWait;
  readonly bandOpening: BandOpening;
  readonly hasOpened: boolean;
  readonly hasLeft: boolean;
}

// @FollowsBlueprint core-view-intent
export function selectOpeningOverlay(facts: OpeningOverlayFacts): OpeningOverlay | null {
  const { gateState, openingWait, bandOpening } = facts;
  if (gateState === 'sign-in-required') return null;
  if (gateState === 'granted') return facts.hasOpened && !facts.hasLeft ? 'leaving' : null;
  const isWaitingForDisk = facts.isRestoring || isReopening(openingWait, bandOpening);
  return isWaitingForDisk ? 'restoring' : gateState;
}

export function isOpeningExit(animationName: string): boolean {
  return animationName === OPENING_EXIT_ANIMATION;
}

export function selectConnectionNote(isOnline: boolean): ConnectionNote {
  return isOnline ? 'online' : 'offline';
}

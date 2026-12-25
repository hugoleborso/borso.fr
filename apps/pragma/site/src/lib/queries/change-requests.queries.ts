import type { BandChangeRequests } from '../band/change-runner.setup';
import { CATALOG_CHANGE_REQUESTS } from './catalog-change-requests.queries';
import { SESSION_CHANGE_REQUESTS } from './session-change-requests.queries';
import { SETLIST_CHANGE_REQUESTS } from './setlist-change-requests.queries';

// @FollowsBlueprint query-band-change
export const BAND_CHANGE_REQUESTS = {
  ...CATALOG_CHANGE_REQUESTS,
  ...SESSION_CHANGE_REQUESTS,
  ...SETLIST_CHANGE_REQUESTS,
} as const satisfies BandChangeRequests;

export type BandChangeName = keyof typeof BAND_CHANGE_REQUESTS;

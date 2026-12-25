import { BAND_COLLECTION_NAMES, type BandCollectionName } from '@domain/read-group.core';
import type { QUERY_READ_ROOTS } from '../queries/query-read-roots.core';

export interface KeptList<Row> {
  readonly etag: string | null;
  readonly rows: Row[];
  readonly sessionId?: string | null;
}

export type BandListKey = readonly [root: string, name: BandCollectionName];

// @FollowsBlueprint core-lookup-table
const QUERY_ROOT_BY_COLLECTION = {
  sessions: 'sessions',
  setlists: 'setlists',
  setlistEntries: 'setlists',
  setlistBreaks: 'setlists',
  setlistVotes: 'setlists',
  songs: 'songs',
  transitionNotes: 'transition-comments',
  members: 'members',
  memberInstruments: 'members',
  instruments: 'instruments',
  masteryDefaults: 'mastery',
  masteryOverrides: 'mastery',
  masteryChanges: 'mastery',
  gearItems: 'gear-items',
  tasks: 'tasks',
  compositions: 'compositions',
  sketchLanes: 'sketches',
  sketchClips: 'sketches',
  inspirations: 'inspirations',
  improvements: 'improvements',
  bars: 'bars',
  bandLinks: 'band-links',
  takes: 'takes',
  takeComments: 'takes',
  announcements: 'concert-registrations',
  registrations: 'concert-registrations',
  fanWishes: 'concert-registrations',
  outreachTemplate: 'outreach',
  me: 'me',
  streaks: 'streaks',
  studies: 'studies',
  notificationPreferences: 'notifications',
  assistantGrants: 'assistant-grants',
} as const satisfies Readonly<Record<BandCollectionName, keyof typeof QUERY_READ_ROOTS>>;

export function bandListKey(name: BandCollectionName): BandListKey {
  return [QUERY_ROOT_BY_COLLECTION[name], name];
}

export function readBandListName(queryKey: readonly unknown[]): BandCollectionName | null {
  const [root, second] = queryKey;
  const name = BAND_COLLECTION_NAMES.find((known) => known === second);
  return name !== undefined && QUERY_ROOT_BY_COLLECTION[name] === root ? name : null;
}

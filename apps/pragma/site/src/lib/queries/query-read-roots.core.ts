import {
  type ApiRoot,
  EVERY_WRITTEN_ROOT,
  expandReadRoots,
  type WrittenApiRoot,
  type WrittenRoot,
} from '@domain/stale-scope.core';

export const QUERY_READ_ROOTS: Readonly<Record<string, readonly ApiRoot[]>> = {
  'assistant-grants': ['assistant-grants', 'oauth'],
  audience: ['audience'],
  auth: ['instruments'],
  'band-links': ['band-links'],
  bars: ['bars'],
  'free-slots': ['free-slots'],
  'gear-items': ['gear-items'],
  improvements: ['improvements'],
  compositions: ['compositions'],
  'concert-registrations': ['concert-registrations'],
  inspirations: ['inspirations'],
  instruments: ['instruments'],
  mastery: ['mastery'],
  me: ['me'],
  members: ['members', 'me'],
  notifications: ['notifications'],
  outreach: ['outreach'],
  sessions: ['sessions'],
  setlists: ['setlists'],
  sketches: ['sketches'],
  songs: ['songs', 'concert-registrations'],
  spotify: ['spotify'],
  streaks: ['streaks'],
  studies: ['studies', 'mastery'],
  takes: ['takes'],
  tasks: ['tasks'],
  'transition-comments': ['transition-comments'],
  uploads: [],
  voting: ['setlists'],
};

export type StaleQueryRoots = readonly string[] | typeof EVERY_WRITTEN_ROOT;

function isReadingAny(reads: readonly ApiRoot[], written: readonly WrittenRoot[]): boolean {
  const expanded: ReadonlySet<string> = expandReadRoots(reads);
  return written.some((root) => expanded.has(root));
}

// @FollowsBlueprint core-lookup-table
export function selectStaleQueryRoots(
  written: readonly WrittenRoot[],
  table: Readonly<Record<string, readonly ApiRoot[]>> = QUERY_READ_ROOTS,
): StaleQueryRoots {
  if (written.includes(EVERY_WRITTEN_ROOT)) return EVERY_WRITTEN_ROOT;
  return Object.entries(table)
    .filter(([, reads]) => isReadingAny(reads, written))
    .map(([queryRoot]) => queryRoot);
}

export function selectQueryRootsDerivedFrom(
  written: WrittenApiRoot,
  ownQueryRoot: string,
  table: Readonly<Record<string, readonly ApiRoot[]>> = QUERY_READ_ROOTS,
): readonly string[] {
  return Object.entries(table)
    .filter(([queryRoot, reads]) => queryRoot !== ownQueryRoot && isReadingAny(reads, [written]))
    .map(([queryRoot]) => queryRoot);
}

export function selectWrittenRootsBehind(
  queryRoot: unknown,
  table: Readonly<Record<string, readonly ApiRoot[]>> = QUERY_READ_ROOTS,
): readonly string[] {
  return [...expandReadRoots(table[String(queryRoot)] ?? [])];
}

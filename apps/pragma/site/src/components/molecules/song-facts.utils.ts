/** @Feature songs */

export interface SongFacts {
  readonly album: string;
  readonly durationSeconds: number | null;
  readonly deezerTrackId: string | null;
  readonly tags: readonly string[];
  readonly isrcs: readonly string[];
}

// @FollowsBlueprint utils-pure-module
export function hasSongFacts(facts: SongFacts): boolean {
  return (
    facts.album.length > 0 ||
    facts.durationSeconds !== null ||
    facts.deezerTrackId !== null ||
    facts.tags.length > 0 ||
    facts.isrcs.length > 0
  );
}

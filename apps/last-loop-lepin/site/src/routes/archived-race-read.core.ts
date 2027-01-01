import { isNotFoundError } from '../lib/api-error.utils';
import type { RaceEditionDto } from '../lib/race.types';

export type ArchivedRaceRead = 'outside-archives' | 'failed' | 'reading' | 'read';

interface RaceRead {
  readonly data: unknown;
  readonly isLoadingError: boolean;
}

export interface ArchivedEditionRead extends RaceRead {
  readonly data: { readonly edition: Pick<RaceEditionDto, 'status'> } | undefined;
  readonly error: unknown;
}

// @FollowsBlueprint core-view-intent
export function selectArchivedRaceRead(
  edition: ArchivedEditionRead,
  raceReads: readonly RaceRead[],
): ArchivedRaceRead {
  if (isNotFoundError(edition.error)) return 'outside-archives';
  if (edition.data !== undefined && edition.data.edition.status !== 'finished') {
    return 'outside-archives';
  }
  const reads = [edition, ...raceReads];
  if (reads.some(({ isLoadingError }) => isLoadingError)) return 'failed';
  return reads.some(({ data }) => data === undefined) ? 'reading' : 'read';
}

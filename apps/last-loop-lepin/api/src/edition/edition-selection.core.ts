import type { RaceEdition } from './edition.types';

export type SelectableEdition = Pick<RaceEdition, 'status' | 'startsAt' | 'endsAt'>;

// @FollowsBlueprint core-decision
export function selectCurrentEdition<TEdition extends SelectableEdition>(
  editions: readonly TEdition[],
): TEdition | null {
  const live = editions.find((edition) => edition.status === 'live');
  if (live !== undefined) return live;
  const soonestToStart = editions
    .filter((edition) => edition.status === 'setup')
    .toSorted((left, right) => left.startsAt.getTime() - right.startsAt.getTime())[0];
  if (soonestToStart !== undefined) return soonestToStart;
  const lastToEnd = editions.toSorted(
    (left, right) => right.endsAt.getTime() - left.endsAt.getTime(),
  )[0];
  return lastToEnd ?? null;
}

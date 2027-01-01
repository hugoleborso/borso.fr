import { HANDED_OVER } from './earlier-change.core';
import type { RowPresence } from './band-lists.core';
import { type ChangedThing, isSameThing, type RefusedChange } from './refused-changes.core';

const NOT_FOUND_STATUS = 404;

export type FindPresence = (thing: ChangedThing) => RowPresence;

function wasCreated(thing: ChangedThing, refusals: readonly RefusedChange[]): boolean {
  return !refusals.some(({ mutations }) =>
    mutations.some((mutation) => mutation.type === 'insert' && isSameThing(mutation, thing)),
  );
}

function requiresThing(
  { request, metadata, mutations }: RefusedChange,
  thing: ChangedThing,
): boolean {
  if (request === HANDED_OVER && mutations.length === 0) return true;
  const isItsRow = metadata.things[0] === thing;
  return isItsRow || Object.values(mutations[0]?.changes ?? {}).includes(thing.key);
}

// @FollowsBlueprint core-decision
export function selectDeletedThing(
  refused: RefusedChange,
  refusals: readonly RefusedChange[],
  findPresence: FindPresence,
): ChangedThing | null {
  const gone = refused.metadata.things.filter((thing) => {
    const presence = findPresence(thing);
    const isAnsweredGone = presence === 'out-of-view' && refused.status === NOT_FOUND_STATUS;
    return (presence === 'gone' || isAnsweredGone) && wasCreated(thing, refusals);
  });
  const isNeeded = gone.some((thing) => requiresThing(refused, thing));
  return [...gone].reverse().find(() => isNeeded) ?? null;
}

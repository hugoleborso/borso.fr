import type { DeviceNotes } from './device-notes.utils';
import { isExpired, type KeptChange, readStoredChanges } from './outbox.core';
import { isOvertakenBy, toDeparture, withDeparture } from './outbox-rows.core';

export interface DepartureLog {
  readonly listLeft: (root: string) => readonly KeptChange[];
  readonly noteLeft: (change: KeptChange) => void;
  readonly forgetNewerThan: (change: KeptChange) => void;
  readonly isGone: (change: KeptChange) => boolean;
  readonly noteGone: (change: KeptChange) => void;
}

const LEFT = 'pragma.outbox-left';
const GONE = 'pragma.outbox-gone';

// @FollowsBlueprint utils-pure-module
export function createDepartureLog(notes: DeviceNotes, now: () => number): DepartureLog {
  const list = (prefix: string, root: string): KeptChange[] =>
    readStoredChanges(notes.read(`${prefix}.${root}`)).filter((note) => !isExpired(note, now()));
  return {
    listLeft: (root) => list(LEFT, root),
    noteLeft: (change) =>
      notes.write(`${LEFT}.${change.root}`, withDeparture(list(LEFT, change.root), change)),
    forgetNewerThan: (change) =>
      notes.write(
        `${LEFT}.${change.root}`,
        list(LEFT, change.root).filter((departure) => !isOvertakenBy(change, departure)),
      ),
    isGone: (change) => list(GONE, change.root).some((gone) => gone.key === change.key),
    noteGone: (change) =>
      notes.write(`${GONE}.${change.root}`, [...list(GONE, change.root), toDeparture(change)]),
  };
}

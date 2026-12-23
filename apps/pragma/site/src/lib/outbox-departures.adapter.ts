/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { isExpired, type KeptChange, readStoredChanges } from './outbox.core';
import { isOvertakenBy, toDeparture } from './outbox-rows.core';

export interface DepartureLog {
  readonly list: () => readonly KeptChange[];
  readonly add: (change: KeptChange) => void;
  readonly forgetNewerThan: (change: KeptChange) => void;
}

const DEPARTURES_KEY = 'pragma.outbox-departures';
const NO_DEPARTURES = '[]';

function readDepartures(text: string): KeptChange[] {
  try {
    const records: unknown = JSON.parse(text);
    return readStoredChanges([records].flat());
  } catch {
    return [];
  }
}

// @FollowsBlueprint adapter-external-service
export function openDepartureLog(): DepartureLog {
  let unwritten: string | null = null;
  const list = (): KeptChange[] =>
    readDepartures(unwritten ?? deviceStorage.getItem(DEPARTURES_KEY) ?? NO_DEPARTURES);
  const write = (departures: readonly KeptChange[]): void => {
    const text = JSON.stringify(departures);
    unwritten = deviceStorage.setItem(DEPARTURES_KEY, text) ? null : text;
  };
  return {
    list,
    add: (change) => {
      const recent = list().filter(
        (departure) => departure.key !== change.key && !isExpired(departure, Date.now()),
      );
      write([...recent, toDeparture(change)]);
    },
    forgetNewerThan: (change) =>
      write(list().filter((departure) => !isOvertakenBy(change, departure))),
  };
}

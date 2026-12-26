import type { BandCollectionName } from '@domain/read-group.core';
import { keepRefusalQuiet } from '../kept-refusal.store';
import { RefusedChangeError } from './change-runner.setup';
import type { BandChange } from './change-waiter.utils';
import { describeNewChange, type RefusedChange } from './refused-changes.core';
import type { RefusedChanges } from './refused-changes.setup';

const NOT_FOUND_STATUS = 404;

export interface ChangeOfGoneRow {
  readonly request: string;
  readonly collection: BandCollectionName;
  readonly key: string;
  readonly name: string | null;
  readonly fields: Record<string, unknown>;
}

// @FollowsBlueprint machine-singleton
export function refuseChangeOfGoneRow(
  refusals: RefusedChanges,
  memberId: string,
  { request, collection, key, name, fields }: ChangeOfGoneRow,
): BandChange {
  const madeAt = Date.now();
  const refused: RefusedChange = {
    key: crypto.randomUUID(),
    memberId,
    request,
    metadata: {
      ...describeNewChange(memberId, madeAt),
      things: [{ collection, key, name }],
    },
    mutations: [
      { collection, type: 'update', key, original: {}, modified: fields, changes: fields },
    ],
    status: NOT_FOUND_STATUS,
    body: null,
    refusedAt: madeAt,
  };
  keepRefusalQuiet(refused.key);
  const answered = refusals.add(refused).then(() => {
    throw new RefusedChangeError(refused, false);
  });
  void answered.catch(() => undefined);
  return { kept: Promise.resolve(false), answered };
}

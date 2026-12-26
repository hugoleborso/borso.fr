import type { BandCollectionName } from '@domain/read-group.core';
import { CONCERT_KIND } from '@domain/upcoming-concerts.core';
import { z } from 'zod';
import type { BandRow } from '../band/band-lists.setup';
import type { ChangeToSend } from '../band/change-runner.setup';

const practiceInput = z.object({ origin: z.enum(['free_slot']).nullable() });
const friendsCounts = z.record(z.string(), z.number()).catch({});

interface SentRow<Name extends BandCollectionName> {
  readonly id: string;
  readonly row: BandRow<Name>;
  readonly changes: Record<string, unknown>;
}

function isRowOf<Name extends BandCollectionName>(
  collection: string,
  name: Name,
  row: object,
): row is BandRow<Name> {
  return collection === name && Object.keys(row).length > 0;
}

// @FollowsBlueprint core-projection
export function readSubject<Name extends BandCollectionName>(
  { mutations: [subject] }: ChangeToSend,
  name: Name,
): SentRow<Name> {
  if (subject === undefined) throw new Error(`a change of ${name} holds no row`);
  const { collection, type, key, original, modified, changes } = subject;
  const row = type === 'delete' ? original : modified;
  if (!isRowOf(collection, name, row)) throw new Error(`a change of ${name} holds no row`);
  return { id: key, row, changes };
}

// @FollowsBlueprint dto-mapper
export function describeSessionBody(row: BandRow<'sessions'>, input: unknown) {
  const { id, date, preparedConcertId } = row;
  if (row.kind === CONCERT_KIND) {
    return {
      id,
      kind: 'concert' as const,
      date,
      venue: row.venue ?? '',
      capacity: row.capacity ?? 0,
      friendsCountPerMember: friendsCounts.parse(row.friendsCountPerMember),
    };
  }
  const { origin } = practiceInput.parse(input);
  return { id, kind: 'practice' as const, date, preparedConcertId, origin };
}

// @FollowsBlueprint core-projection
export function selectHolding({ row, changes }: SentRow<'gearItems'>) {
  const isHoldingChanged = 'status' in changes || 'memberId' in changes;
  return isHoldingChanged ? { status: row.status, memberId: row.memberId } : {};
}

// @FollowsBlueprint core-projection
export function selectPassage({ row, changes }: SentRow<'inspirations'>) {
  const isPassageChanged = 'startSeconds' in changes || 'endSeconds' in changes;
  return isPassageChanged ? { startSeconds: row.startSeconds, endSeconds: row.endSeconds } : {};
}

/** @Feature sessions */

import { selectTypedFields } from '../../lib/form-values.utils';
import { parseFriendsCounts } from './friends-count.core';

export interface ConcertDetails {
  readonly venue: string | null;
  readonly capacity: number | null;
  readonly friendsCountPerMember?: unknown;
}

export interface ConcertFormValues {
  readonly venue: string;
  readonly capacity: string;
  readonly friends: Record<string, number>;
}

export interface ConcertChange {
  readonly venue?: string;
  readonly capacity?: number;
  readonly friendsCountPerMember?: Record<string, number>;
}

// @FollowsBlueprint core-form-schema
export function startConcertForm(concert: ConcertDetails): ConcertFormValues {
  return {
    venue: concert.venue ?? '',
    capacity: concert.capacity === null ? '' : String(concert.capacity),
    friends: parseFriendsCounts(concert.friendsCountPerMember),
  };
}

// @FollowsBlueprint core-form-schema
export function describeConcertChange(
  values: ConcertFormValues,
  opened: ConcertDetails,
): ConcertChange {
  const venue = values.venue.trim();
  const capacity = values.capacity.trim();
  const written: ConcertChange = {
    ...(venue === '' ? {} : { venue }),
    ...(capacity === '' ? {} : { capacity: Number(capacity) }),
    friendsCountPerMember: values.friends,
  };
  return selectTypedFields(written, {
    ...opened,
    friendsCountPerMember: startConcertForm(opened).friends,
  });
}

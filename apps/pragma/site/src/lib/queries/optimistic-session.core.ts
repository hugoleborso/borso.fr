/** @Feature sessions */

import type { InferResponseType } from 'hono/client';
import type { api } from '../api.client';

type SessionsListShape = InferResponseType<typeof api.api.sessions.$get>;
type SessionRow = SessionsListShape['sessions'][number];
type SessionCreateVariables = Parameters<typeof api.api.sessions.$post>[0]['json'];

const NO_FRIENDS_COUNTS = {};

// @FollowsBlueprint dto-mapper
export function buildOptimisticSession(id: string, variables: SessionCreateVariables): SessionRow {
  if (variables.kind === 'concert') {
    return {
      id,
      kind: variables.kind,
      date: variables.date,
      preparedConcertId: null,
      venue: variables.venue,
      capacity: variables.capacity,
      friendsCountPerMember: variables.friendsCountPerMember ?? NO_FRIENDS_COUNTS,
    };
  }
  return {
    id,
    kind: variables.kind,
    date: variables.date,
    preparedConcertId: variables.preparedConcertId ?? null,
    venue: null,
    capacity: null,
    friendsCountPerMember: null,
  };
}

// @FollowsBlueprint core-projection
export function selectAskedApart(variables: SessionCreateVariables): unknown {
  const isPractice = variables.kind === 'practice';
  return isPractice ? { origin: variables.origin ?? null } : undefined;
}

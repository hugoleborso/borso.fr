import { ApiError } from '@borso/shared/http/api-failure';
import type { QueryRead } from '@borso/shared/query-cache/query-read';
import type { GameCache } from '@site/lib/game-cache.core';
import { isInvitationShown } from '@site/lib/lobby-screen.core';

export interface GamePageFacts {
  readonly game: QueryRead<GameCache> & { readonly error: unknown };
  readonly token: string | null;
  readonly hasAnsweredInvitation: boolean;
}

export type GamePageStage =
  | { readonly kind: 'loading' }
  | { readonly kind: 'missing' }
  | { readonly kind: 'unread' }
  | { readonly kind: 'invitation' | 'lobby' | 'victory' | 'table'; readonly cache: GameCache };

const NOT_FOUND_STATUS = 404;

function isGameGone(failure: unknown): boolean {
  return failure instanceof ApiError && failure.status === NOT_FOUND_STATUS;
}

// @FollowsBlueprint core-view-projection
export function selectGamePageStage(facts: GamePageFacts): GamePageStage {
  const { data: cache, error } = facts.game;
  if (isGameGone(error)) return { kind: 'missing' };
  if (cache === undefined) return error === null ? { kind: 'loading' } : { kind: 'unread' };
  if (cache.status === 'finished') return { kind: 'victory', cache };
  if (cache.status !== 'lobby') return { kind: 'table', cache };
  const isInvited = isInvitationShown(facts.token, facts.hasAnsweredInvitation);
  return { kind: isInvited ? 'invitation' : 'lobby', cache };
}

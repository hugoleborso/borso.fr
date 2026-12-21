import type { Action } from '@domain/action.types';
import type { EdgeId, VertexId } from '@domain/board/board.types';

export type RefusedSpot =
  | { readonly kind: 'vertex'; readonly vertex: VertexId }
  | { readonly kind: 'edge'; readonly edge: EdgeId };

// @FollowsBlueprint core-view-projection
export function readActionSpot(action: Action): RefusedSpot | null {
  if ('vertex' in action) return { kind: 'vertex', vertex: action.vertex };
  if ('edge' in action) return { kind: 'edge', edge: action.edge };
  return null;
}
